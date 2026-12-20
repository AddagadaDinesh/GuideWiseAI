import json
import os
from datetime import datetime, timezone
import boto3

table = boto3.resource("dynamodb").Table(os.environ["PROFILES_TABLE"])
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")


def response(status, body):
    return {
        "statusCode": status,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            "Access-Control-Allow-Methods": "GET,PUT,DELETE,OPTIONS",
        },
        "body": json.dumps(body, default=str),
    }


def get_claims(event):
    return (
        (event.get("requestContext") or {})
        .get("authorizer", {})
        .get("claims")
        or {}
    )


def lambda_handler(event, context):
    method = (event.get("httpMethod") or "GET").upper()
    if method == "OPTIONS":
        return response(200, {"ok": True})

    claims = get_claims(event)
    user_id = claims.get("sub")
    if not user_id:
        return response(401, {"error": "Authentication required."})

    if method == "DELETE":
        table.delete_item(Key={"userId": user_id})
        return response(200, {"deleted": True})

    if method == "PUT":
        try:
            body = json.loads(event.get("body") or "{}")
        except json.JSONDecodeError:
            return response(400, {"error": "Invalid JSON body."})

        # Strictly allowlist safe profile fields; never accept client-supplied userId or role.
        item = {
            "userId": user_id,
            "email": claims.get("email", ""),
            "name": str(body.get("name") or claims.get("name") or "").strip()[:100],
            "homeRegion": str(body.get("homeRegion") or "").strip()[:80],
            "travelNotes": str(body.get("travelNotes") or "").strip()[:300],
            "updatedAt": datetime.now(timezone.utc).isoformat(),
        }
        table.put_item(Item=item)
        return response(200, item)

    res = table.get_item(Key={"userId": user_id})
    item = res.get("Item") or {
        "userId": user_id,
        "email": claims.get("email", ""),
        "name": claims.get("name", ""),
        "homeRegion": "",
        "travelNotes": "",
    }
    return response(200, item)
