import json
import os
import boto3

dynamodb = boto3.resource("dynamodb")
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")
GUIDANCE_TABLE = os.environ.get("GUIDANCE_TABLE", "")
PROFILES_TABLE = os.environ.get("PROFILES_TABLE", "")
METADATA_TABLE = os.environ.get("METADATA_TABLE", "")


def response(status, body):
    return {
        "statusCode": status,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            "Access-Control-Allow-Methods": "GET,OPTIONS",
        },
        "body": json.dumps(body, default=str),
    }


def is_admin(claims):
    if claims.get("custom:role") == "admin":
        return True
    groups = claims.get("cognito:groups") or ""
    if isinstance(groups, list):
        return "admin" in groups
    return "admin" in [g.strip() for g in str(groups).split(",")]


def safe_count(table_name):
    if not table_name:
        return None
    try:
        res = dynamodb.Table(table_name).scan(Select="COUNT")
        return int(res.get("Count", 0))
    except Exception as exc:
        print("admin_count_error", type(exc).__name__)
        return None


def safe_metric(key):
    if not METADATA_TABLE:
        return None
    try:
        res = dynamodb.Table(METADATA_TABLE).get_item(Key={"metricKey": key})
        item = res.get("Item") or {}
        return int(item.get("count", 0))
    except Exception as exc:
        print("admin_metric_error", type(exc).__name__)
        return None


def lambda_handler(event, context):
    if (event.get("httpMethod") or "GET").upper() == "OPTIONS":
        return response(200, {"ok": True})

    claims = (
        (event.get("requestContext") or {})
        .get("authorizer", {})
        .get("claims")
        or {}
    )
    if not is_admin(claims):
        return response(403, {"error": "Admin access required."})

    # Returns strictly aggregate non-PII metrics; never exposes private user chats or credentials.
    return response(
        200,
        {
            "guidanceCount": safe_count(GUIDANCE_TABLE),
            "profileCount": safe_count(PROFILES_TABLE),
            "aiRequests": safe_metric("ai_requests_total"),
            "status": "active",
        },
    )
