import base64
import json
import os
from datetime import datetime, timezone
import boto3
from boto3.dynamodb.conditions import Key

table = boto3.resource("dynamodb").Table(os.environ["FAVORITES_TABLE"])
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")


def response(status, body):
    return {
        "statusCode": status,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
        },
        "body": json.dumps(body, default=str),
    }


def get_authenticated_sub(event):
    claims = (
        (event.get("requestContext") or {})
        .get("authorizer", {})
        .get("claims")
        or {}
    )
    return claims.get("sub")


def parse_limit(params, default=50, maximum=100):
    try:
        return max(1, min(int((params or {}).get("limit", default)), maximum))
    except (TypeError, ValueError):
        return default


def decode_token(token):
    if not token:
        return None
    try:
        return json.loads(base64.urlsafe_b64decode(token.encode()).decode())
    except Exception:
        return None


def encode_token(key):
    if not key:
        return None
    return base64.urlsafe_b64encode(json.dumps(key).encode()).decode()


def lambda_handler(event, context):
    method = (event.get("httpMethod") or "GET").upper()
    if method == "OPTIONS":
        return response(200, {"ok": True})

    # Always derive userId strictly from verified Cognito JWT claims.
    user_id = get_authenticated_sub(event)
    if not user_id:
        return response(401, {"error": "Authentication required."})

    if method == "POST":
        try:
            body = json.loads(event.get("body") or "{}")
        except json.JSONDecodeError:
            return response(400, {"error": "Invalid JSON body."})

        guide_id = str(body.get("guideId") or "").strip()[:100]
        if not guide_id:
            return response(400, {"error": "guideId is required."})

        item = {
            "userId": user_id,
            "guideId": guide_id,
            "savedAt": datetime.now(timezone.utc).isoformat(),
        }
        table.put_item(Item=item)
        return response(201, {"guideId": guide_id, "savedAt": item["savedAt"]})

    if method == "DELETE":
        path_params = event.get("pathParameters") or {}
        guide_id = (path_params.get("guideId") or "").strip()[:100]
        if not guide_id:
            return response(400, {"error": "guideId is required."})
        table.delete_item(Key={"userId": user_id, "guideId": guide_id})
        return response(200, {"deleted": guide_id})

    params = event.get("queryStringParameters") or {}
    query_kwargs = {
        "KeyConditionExpression": Key("userId").eq(user_id),
        "Limit": parse_limit(params),
    }
    start_key = decode_token(params.get("nextToken"))
    if start_key:
        query_kwargs["ExclusiveStartKey"] = start_key

    result = table.query(**query_kwargs)
    return response(
        200,
        {
            "items": result.get("Items", []),
            "nextToken": encode_token(result.get("LastEvaluatedKey")),
        },
    )
