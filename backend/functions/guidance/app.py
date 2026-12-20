import base64
import json
import os
from datetime import datetime, timezone
import boto3

table = boto3.resource("dynamodb").Table(os.environ["GUIDANCE_TABLE"])
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")
VALID_CATEGORIES = {"Winter Travel", "Seasonal Safety", "Consumer Protection"}


def response(status, body):
    return {
        "statusCode": status,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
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


def parse_limit(params, default=50, maximum=100):
    try:
        val = int((params or {}).get("limit", default))
        return max(1, min(val, maximum))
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

    if method == "GET":
        params = event.get("queryStringParameters") or {}
        limit = parse_limit(params)
        scan_kwargs = {"Limit": limit}
        start_key = decode_token(params.get("nextToken"))
        if start_key:
            scan_kwargs["ExclusiveStartKey"] = start_key

        result = table.scan(**scan_kwargs)
        items = result.get("Items", [])

        category = (params.get("category") or "").strip()
        if category:
            items = [i for i in items if i.get("category") == category]

        search = (params.get("search") or "").strip().lower()
        if search:
            items = [
                i
                for i in items
                if search in f"{i.get('title','')} {i.get('summary','')} {i.get('content','')}".lower()
            ]

        return response(
            200,
            {
                "items": items,
                "nextToken": encode_token(result.get("LastEvaluatedKey")),
            },
        )

    # All write operations require verified admin privileges.
    claims = (
        (event.get("requestContext") or {})
        .get("authorizer", {})
        .get("claims")
        or {}
    )
    if not is_admin(claims):
        return response(403, {"error": "Admin access required."})

    if method == "DELETE":
        path_params = event.get("pathParameters") or {}
        guidance_id = str(path_params.get("guidanceId") or "").strip()[:100]
        if not guidance_id:
            return response(400, {"error": "guidanceId is required."})
        table.delete_item(Key={"guidanceId": guidance_id})
        return response(200, {"deleted": guidance_id})

    try:
        body = json.loads(event.get("body") or "{}")
    except json.JSONDecodeError:
        return response(400, {"error": "Invalid JSON body."})

    path_id = ((event.get("pathParameters") or {}).get("guidanceId") or "").strip()
    guidance_id = str(path_id or body.get("guidanceId") or "").strip()[:100]
    title = str(body.get("title") or "").strip()[:160]
    category = str(body.get("category") or "").strip()
    content = str(body.get("content") or body.get("summary") or "").strip()[:2000]
    source_url = str(body.get("sourceUrl") or body.get("source") or "").strip()[:300]

    if not all([guidance_id, title, category, content, source_url]):
        return response(400, {"error": "Missing required fields."})
    if category not in VALID_CATEGORIES:
        return response(400, {"error": "Invalid category."})
    if not source_url.lower().startswith("https://"):
        return response(400, {"error": "sourceUrl must start with https://."})

    details = body.get("details")
    if isinstance(details, list):
        details = [str(d).strip()[:500] for d in details if str(d).strip()][:20]
    else:
        details = []

    item = {
        "guidanceId": guidance_id,
        "title": title,
        "category": category,
        "icon": str(body.get("icon") or "Bookmark").strip()[:40],
        "summary": content[:500],
        "content": content,
        "details": details,
        "sourceUrl": source_url,
        "sourceLabel": str(body.get("sourceLabel") or "Official resource").strip()[:120],
        "disclaimer": str(
            body.get("disclaimer")
            or "General educational awareness only — verify current rules officially."
        ).strip()[:300],
        "updatedAt": datetime.now(timezone.utc).isoformat(),
    }
    table.put_item(Item=item)
    return response(201 if method == "POST" else 200, {"message": "Guidance saved.", "item": item})
