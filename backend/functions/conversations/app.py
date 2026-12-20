import base64
import json
import os
import uuid
from datetime import datetime, timezone
import boto3
from boto3.dynamodb.conditions import Key

table = boto3.resource("dynamodb").Table(os.environ["CONVERSATIONS_TABLE"])
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")
VALID_ROLES = {"user", "assistant"}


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


def parse_limit(params, default=30, maximum=50):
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

    # Always derive userId strictly from the verified Cognito JWT sub claim.
    user_id = get_authenticated_sub(event)
    if not user_id:
        return response(401, {"error": "Authentication required."})

    if method == "POST":
        try:
            body = json.loads(event.get("body") or "{}")
        except json.JSONDecodeError:
            return response(400, {"error": "Invalid JSON body."})

        conversation_id = str(body.get("conversationId") or uuid.uuid4())[:120]
        raw_messages = body.get("messages", [])
        if not isinstance(raw_messages, list):
            return response(400, {"error": "messages must be a list."})

        clean_messages = []
        for msg in raw_messages[:50]:
            if not isinstance(msg, dict):
                continue
            role = str(msg.get("role") or "").lower()
            if role not in VALID_ROLES:
                continue
            clean_messages.append(
                {
                    "role": role,
                    "text": str(msg.get("text") or "")[:4000],
                    "sources": msg.get("sources", [])[:5]
                    if isinstance(msg.get("sources"), list)
                    else [],
                }
            )

        now = datetime.now(timezone.utc).isoformat()
        item = {
            "userId": user_id,
            "conversationId": conversation_id,
            "title": str(body.get("title") or "New conversation").strip()[:120],
            "messages": clean_messages,
            "createdAt": str(body.get("createdAt") or now)[:64],
            "updatedAt": now,
        }
        table.put_item(Item=item)
        return response(201, {"conversationId": item["conversationId"], "updatedAt": now})

    if method == "DELETE":
        path_params = event.get("pathParameters") or {}
        conversation_id = (path_params.get("conversationId") or "").strip()[:120]
        if not conversation_id:
            return response(400, {"error": "conversationId is required."})
        table.delete_item(Key={"userId": user_id, "conversationId": conversation_id})
        return response(200, {"deleted": conversation_id})

    params = event.get("queryStringParameters") or {}
    query_kwargs = {
        "KeyConditionExpression": Key("userId").eq(user_id),
        "Limit": parse_limit(params),
        "ScanIndexForward": False,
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
