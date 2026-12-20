import importlib.util
import json
import os
import sys
import types
import unittest


class FakeClientError(Exception):
    def __init__(self, code):
        super().__init__(code)
        self.response = {"Error": {"Code": code}}


class FakeKey:
    def __init__(self, name):
        self.name = name

    def eq(self, val):
        return (self.name, val)


class FakeTable:
    def __init__(self, pk="id", sk=None):
        self.pk = pk
        self.sk = sk
        self.items = []

    def _matches(self, item, key):
        return all(item.get(k) == v for k, v in key.items())

    def put_item(self, Item):
        key = {self.pk: Item.get(self.pk)}
        if self.sk:
            key[self.sk] = Item.get(self.sk)
        self.items = [i for i in self.items if not self._matches(i, key)]
        self.items.append(dict(Item))

    def get_item(self, Key):
        for i in self.items:
            if self._matches(i, Key):
                return {"Item": dict(i)}
        return {}

    def delete_item(self, Key):
        self.items = [i for i in self.items if not self._matches(i, Key)]

    def update_item(self, Key, UpdateExpression, ExpressionAttributeNames, ExpressionAttributeValues):
        existing = self.get_item(Key).get("Item") or dict(Key)
        existing["count"] = int(existing.get("count", 0)) + int(
            ExpressionAttributeValues.get(":inc", 0)
        )
        self.put_item(existing)

    def query(self, KeyConditionExpression, Limit=30, ScanIndexForward=False, ExclusiveStartKey=None):
        k, v = KeyConditionExpression
        matched = [i for i in self.items if i.get(k) == v]
        start = 0
        if ExclusiveStartKey:
            start = int(ExclusiveStartKey.get("offset", 0))
        page = matched[start : start + Limit]
        last = {"offset": start + Limit} if start + Limit < len(matched) else None
        res = {"Items": page}
        if last:
            res["LastEvaluatedKey"] = last
        return res

    def scan(self, Limit=100, Select=None, ExclusiveStartKey=None):
        if Select == "COUNT":
            return {"Count": len(self.items)}
        start = int(ExclusiveStartKey.get("offset", 0)) if ExclusiveStartKey else 0
        page = self.items[start : start + Limit]
        res = {"Items": page}
        if start + Limit < len(self.items):
            res["LastEvaluatedKey"] = {"offset": start + Limit}
        return res


def install_fakes():
    tables = {
        "WinterWiseGuidance": FakeTable("guidanceId"),
        "WinterWiseProfiles": FakeTable("userId"),
        "WinterWiseConversations": FakeTable("userId", "conversationId"),
        "WinterWiseFavorites": FakeTable("userId", "guideId"),
        "WinterWiseMetadata": FakeTable("metricKey"),
    }

    class FakeResource:
        def Table(self, name):
            return tables[name]

    class FakeBedrock:
        def __init__(self):
            self.fail_code = None

        def converse(self, **kwargs):
            if self.fail_code:
                raise FakeClientError(self.fail_code)
            return {
                "output": {
                    "message": {
                        "content": [{"text": "Structured grounded response from Bedrock mock."}]
                    }
                }
            }

    bedrock_client = FakeBedrock()

    boto3_mod = types.ModuleType("boto3")
    boto3_mod.resource = lambda svc: FakeResource()
    boto3_mod.client = lambda svc: bedrock_client

    cond_mod = types.ModuleType("boto3.dynamodb.conditions")
    cond_mod.Key = FakeKey
    dynamo_mod = types.ModuleType("boto3.dynamodb")
    dynamo_mod.conditions = cond_mod

    exc_mod = types.ModuleType("botocore.exceptions")
    exc_mod.ClientError = FakeClientError
    botocore_mod = types.ModuleType("botocore")
    botocore_mod.exceptions = exc_mod

    sys.modules["boto3"] = boto3_mod
    sys.modules["boto3.dynamodb"] = dynamo_mod
    sys.modules["boto3.dynamodb.conditions"] = cond_mod
    sys.modules["botocore"] = botocore_mod
    sys.modules["botocore.exceptions"] = exc_mod

    os.environ["GUIDANCE_TABLE"] = "WinterWiseGuidance"
    os.environ["PROFILES_TABLE"] = "WinterWiseProfiles"
    os.environ["CONVERSATIONS_TABLE"] = "WinterWiseConversations"
    os.environ["FAVORITES_TABLE"] = "WinterWiseFavorites"
    os.environ["METADATA_TABLE"] = "WinterWiseMetadata"
    os.environ["BEDROCK_MODEL_ID"] = ""
    os.environ["ALLOWED_ORIGIN"] = "https://example.cloudfront.net"

    return tables, bedrock_client


def load_fn(rel_path, mod_name):
    base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    full = os.path.join(base, rel_path)
    spec = importlib.util.spec_from_file_location(mod_name, full)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class TestWinterWiseLambdas(unittest.TestCase):
    def setUp(self):
        self.tables, self.bedrock = install_fakes()
        self.assistant = load_fn("functions/assistant/app.py", "ww_assistant")
        self.guidance = load_fn("functions/guidance/app.py", "ww_guidance")
        self.profile = load_fn("functions/profile/app.py", "ww_profile")
        self.conversations = load_fn("functions/conversations/app.py", "ww_conversations")
        self.favorites = load_fn("functions/favorites/app.py", "ww_favorites")
        self.admin = load_fn("functions/admin/app.py", "ww_admin")

        self.user_a = {"requestContext": {"authorizer": {"claims": {"sub": "sub-a", "email": "a@example.com", "name": "Alice"}}}}
        self.user_b = {"requestContext": {"authorizer": {"claims": {"sub": "sub-b", "email": "b@example.com", "name": "Bob"}}}}
        self.admin_ev = {"requestContext": {"authorizer": {"claims": {"sub": "sub-admin", "cognito:groups": ["admin"]}}}}

    def test_cors_preflight_and_headers(self):
        for mod in (self.assistant, self.guidance, self.profile, self.conversations, self.favorites, self.admin):
            res = mod.lambda_handler({"httpMethod": "OPTIONS"}, None)
            self.assertEqual(res["statusCode"], 200)
            self.assertEqual(
                res["headers"]["Access-Control-Allow-Origin"],
                "https://example.cloudfront.net",
            )

    def test_guest_access_public_and_private_blocked(self):
        self.assertEqual(self.guidance.lambda_handler({"httpMethod": "GET"}, None)["statusCode"], 200)
        # Assistant is public (503 unconfigured model, NOT 401 unauthorized)
        self.assertEqual(
            self.assistant.lambda_handler(
                {"httpMethod": "POST", "body": json.dumps({"question": "How to pack for winter?"})},
                None,
            )["statusCode"],
            503,
        )
        # Private routes strictly return 401
        self.assertEqual(self.profile.lambda_handler({"httpMethod": "GET"}, None)["statusCode"], 401)
        self.assertEqual(self.conversations.lambda_handler({"httpMethod": "GET"}, None)["statusCode"], 401)
        self.assertEqual(self.favorites.lambda_handler({"httpMethod": "GET"}, None)["statusCode"], 401)
        # Admin/write routes return 403
        self.assertEqual(self.admin.lambda_handler({"httpMethod": "GET"}, None)["statusCode"], 403)
        self.assertEqual(self.guidance.lambda_handler({"httpMethod": "POST", "body": "{}"}, None)["statusCode"], 403)

    def test_assistant_validation_grounding_and_errors(self):
        # Empty / oversized / invalid JSON
        self.assertEqual(self.assistant.lambda_handler({"httpMethod": "POST", "body": "{bad"}, None)["statusCode"], 400)
        self.assertEqual(self.assistant.lambda_handler({"httpMethod": "POST", "body": json.dumps({"question": "   "})}, None)["statusCode"], 400)
        self.assertEqual(self.assistant.lambda_handler({"httpMethod": "POST", "body": json.dumps({"question": "x" * 1001})}, None)["statusCode"], 400)

        # Seed a guide for grounding
        self.tables["WinterWiseGuidance"].put_item(
            Item={
                "guidanceId": "snow-ice-roads",
                "title": "Snow and icy-road precautions",
                "category": "Seasonal Safety",
                "summary": "Handle black ice safely on winter roads.",
                "content": "Handle black ice safely.",
                "sourceUrl": "https://mausam.imd.gov.in/",
            }
        )
        self.assistant.MODEL_ID = "anthropic.claude-3-haiku-20240307-v1:0"
        res = self.assistant.lambda_handler(
            {"httpMethod": "POST", "body": json.dumps({"question": "How to drive on icy snow roads?"})},
            None,
        )
        self.assertEqual(res["statusCode"], 200)
        payload = json.loads(res["body"])
        self.assertEqual(payload["mode"], "bedrock")
        self.assertEqual(len(payload["sources"]), 1)
        self.assertEqual(self.tables["WinterWiseMetadata"].get_item({"metricKey": "ai_requests_total"})["Item"]["count"], 1)

        # Bedrock error mapping
        self.bedrock.fail_code = "ThrottlingException"
        self.assertEqual(
            self.assistant.lambda_handler({"httpMethod": "POST", "body": json.dumps({"question": "fog?"})}, None)["statusCode"],
            429,
        )
        self.bedrock.fail_code = "AccessDeniedException"
        self.assertEqual(
            self.assistant.lambda_handler({"httpMethod": "POST", "body": json.dumps({"question": "fog?"})}, None)["statusCode"],
            503,
        )

    def test_user_data_isolation_and_spoof_protection(self):
        # Alice saves profile, conversation, and favorite (attempting spoof of userId/role)
        p_res = self.profile.lambda_handler(
            {**self.user_a, "httpMethod": "PUT", "body": json.dumps({"userId": "sub-b", "role": "admin", "name": "Alice W", "homeRegion": "Shimla"})},
            None,
        )
        self.assertEqual(p_res["statusCode"], 200)
        p_body = json.loads(p_res["body"])
        self.assertEqual(p_body["userId"], "sub-a")
        self.assertNotIn("role", p_body)

        c_res = self.conversations.lambda_handler(
            {
                **self.user_a,
                "httpMethod": "POST",
                "body": json.dumps({
                    "userId": "sub-b",
                    "conversationId": "c1",
                    "title": "Alice chat",
                    "messages": [{"role": "user", "text": "train delay"}, {"role": "system", "text": "dropped"}],
                }),
            },
            None,
        )
        self.assertEqual(c_res["statusCode"], 201)

        f_res = self.favorites.lambda_handler(
            {**self.user_a, "httpMethod": "POST", "body": json.dumps({"userId": "sub-b", "guideId": "rail-delay"})},
            None,
        )
        self.assertEqual(f_res["statusCode"], 201)

        # Bob sees none of Alice's data and cannot delete Alice's records
        b_chats = json.loads(self.conversations.lambda_handler({**self.user_b, "httpMethod": "GET"}, None)["body"])
        b_favs = json.loads(self.favorites.lambda_handler({**self.user_b, "httpMethod": "GET"}, None)["body"])
        b_prof = json.loads(self.profile.lambda_handler({**self.user_b, "httpMethod": "GET"}, None)["body"])
        self.assertEqual(b_chats["items"], [])
        self.assertEqual(b_favs["items"], [])
        self.assertEqual(b_prof["homeRegion"], "")

        self.conversations.lambda_handler({**self.user_b, "httpMethod": "DELETE", "pathParameters": {"conversationId": "c1"}}, None)
        self.favorites.lambda_handler({**self.user_b, "httpMethod": "DELETE", "pathParameters": {"guideId": "rail-delay"}}, None)

        a_chats = json.loads(self.conversations.lambda_handler({**self.user_a, "httpMethod": "GET"}, None)["body"])
        a_favs = json.loads(self.favorites.lambda_handler({**self.user_a, "httpMethod": "GET"}, None)["body"])
        self.assertEqual(len(a_chats["items"]), 1)
        self.assertEqual(len(a_chats["items"][0]["messages"]), 1)  # invalid 'system' role filtered out
        self.assertEqual(len(a_favs["items"]), 1)

    def test_pagination_on_favorites(self):
        for i in range(3):
            self.favorites.lambda_handler(
                {**self.user_a, "httpMethod": "POST", "body": json.dumps({"guideId": f"g-{i}"})},
                None,
            )
        page1 = json.loads(
            self.favorites.lambda_handler(
                {**self.user_a, "httpMethod": "GET", "queryStringParameters": {"limit": "2"}},
                None,
            )["body"]
        )
        self.assertEqual(len(page1["items"]), 2)
        self.assertIsNotNone(page1["nextToken"])
        page2 = json.loads(
            self.favorites.lambda_handler(
                {**self.user_a, "httpMethod": "GET", "queryStringParameters": {"limit": "2", "nextToken": page1["nextToken"]}},
                None,
            )["body"]
        )
        self.assertEqual(len(page2["items"]), 1)
        self.assertIsNone(page2["nextToken"])

    def test_admin_rbac_guidance_crud_and_analytics(self):
        # Regular user denied
        self.assertEqual(self.admin.lambda_handler({**self.user_a, "httpMethod": "GET"}, None)["statusCode"], 403)
        self.assertEqual(self.guidance.lambda_handler({**self.user_a, "httpMethod": "POST", "body": "{}"}, None)["statusCode"], 403)
        self.assertEqual(self.guidance.lambda_handler({**self.user_a, "httpMethod": "DELETE", "pathParameters": {"guidanceId": "x"}}, None)["statusCode"], 403)

        # Reject non-HTTPS sourceUrl
        bad = self.guidance.lambda_handler(
            {
                **self.admin_ev,
                "httpMethod": "POST",
                "body": json.dumps({
                    "guidanceId": "bad-url",
                    "title": "Test",
                    "category": "Winter Travel",
                    "content": "Body",
                    "sourceUrl": "http://insecure.example.com",
                }),
            },
            None,
        )
        self.assertEqual(bad["statusCode"], 400)

        # Valid create -> filter GET -> update -> delete
        created = self.guidance.lambda_handler(
            {
                **self.admin_ev,
                "httpMethod": "POST",
                "body": json.dumps({
                    "guidanceId": "test-guide",
                    "title": "Mountain Pass Safety",
                    "category": "Seasonal Safety",
                    "content": "Check official pass closures.",
                    "details": ["Step 1", "Step 2"],
                    "sourceUrl": "https://ndma.gov.in/",
                }),
            },
            None,
        )
        self.assertEqual(created["statusCode"], 201)

        listed = json.loads(
            self.guidance.lambda_handler(
                {"httpMethod": "GET", "queryStringParameters": {"category": "Seasonal Safety", "search": "mountain"}},
                None,
            )["body"]
        )
        self.assertEqual(len(listed["items"]), 1)

        self.profile.lambda_handler({**self.user_a, "httpMethod": "PUT", "body": json.dumps({"name": "Alice"})}, None)
        analytics = json.loads(self.admin.lambda_handler({**self.admin_ev, "httpMethod": "GET"}, None)["body"])
        self.assertEqual(analytics["guidanceCount"], 1)
        self.assertEqual(analytics["profileCount"], 1)

        deleted = self.guidance.lambda_handler(
            {**self.admin_ev, "httpMethod": "DELETE", "pathParameters": {"guidanceId": "test-guide"}},
            None,
        )
        self.assertEqual(deleted["statusCode"], 200)


if __name__ == "__main__":
    unittest.main()
