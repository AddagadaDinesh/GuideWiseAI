import json
import os
import re
import boto3
from botocore.exceptions import ClientError

dynamodb = boto3.resource("dynamodb")
bedrock = boto3.client("bedrock-runtime")

GUIDANCE_TABLE = os.environ.get("GUIDANCE_TABLE", "")
METADATA_TABLE = os.environ.get("METADATA_TABLE", "")
MODEL_ID = os.environ.get("BEDROCK_MODEL_ID", "")
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")
MAX_QUESTION_LEN = 1000


def response(status, body):
    return {
        "statusCode": status,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            "Access-Control-Allow-Methods": "POST,OPTIONS",
        },
        "body": json.dumps(body, default=str),
    }


def find_grounded_sources(question):
    if not GUIDANCE_TABLE:
        return []
    try:
        table = dynamodb.Table(GUIDANCE_TABLE)
        items = table.scan(Limit=100).get("Items", [])
        tokens = {
            t for t in re.split(r"[^a-z0-9]+", question.lower()) if len(t) >= 4
        }
        if not tokens:
            return []
        scored = []
        for item in items:
            hay = " ".join(
                [
                    str(item.get("title", "")),
                    str(item.get("summary", "")),
                    str(item.get("category", "")),
                    str(item.get("content", "")),
                ]
            ).lower()
            score = sum(1 for tok in tokens if tok in hay)
            if score > 0:
                scored.append((score, item))
        scored.sort(key=lambda pair: pair[0], reverse=True)
        return [
            {
                "guidanceId": it.get("guidanceId", ""),
                "title": it.get("title", ""),
                "summary": it.get("summary", it.get("content", "")),
                "sourceUrl": it.get("sourceUrl", ""),
                "sourceLabel": it.get("sourceLabel", "Official resource"),
            }
            for _, it in scored[:3]
        ]
    except Exception as exc:
        print("guidance_lookup_warning", type(exc).__name__)
        return []


def increment_anonymous_usage():
    # Only increments an aggregate counter; never stores prompt text or user PII.
    if not METADATA_TABLE:
        return
    try:
        dynamodb.Table(METADATA_TABLE).update_item(
            Key={"metricKey": "ai_requests_total"},
            UpdateExpression="ADD #c :inc",
            ExpressionAttributeNames={"#c": "count"},
            ExpressionAttributeValues={":inc": 1},
        )
    except Exception as exc:
        print("metric_update_warning", type(exc).__name__)


def lambda_handler(event, context):
    if (event.get("httpMethod") or "POST").upper() == "OPTIONS":
        return response(200, {"ok": True})

    try:
        body = json.loads(event.get("body") or "{}")
    except json.JSONDecodeError:
        return response(400, {"error": "Invalid JSON request body."})

    question = str(body.get("question") or "").strip()
    if not question:
        return response(400, {"error": "Question is required."})
    if len(question) > MAX_QUESTION_LEN:
        return response(
            400, {"error": f"Question must be {MAX_QUESTION_LEN} characters or fewer."}
        )
    if not MODEL_ID:
        return response(
            503,
            {
                "error": "AI model is not configured. Set BEDROCK_MODEL_ID after enabling Amazon Bedrock model access."
            },
        )

    sources = find_grounded_sources(question)
    grounded_context = ""
    if sources:
        lines = [
            f"- {s['title']}: {s['summary']} (Source: {s['sourceUrl']})"
            for s in sources
        ]
        grounded_context = "Verified reference guides:\n" + "\n".join(lines) + "\n\n"

    system_prompt = (
        "You are GuideWise AI — Your AI Guide to Travel, Safety & Consumer Rights. "
        "Provide clear general awareness for travel guidance and travel-related rights, "
        "consumer protection and complaint procedures, seasonal safety, and everyday practical situations in India. "
        "Provide general educational information only — never legal or medical advice. "
        "Never invent laws, deadlines, helpline numbers, or emergency guarantees. "
        "If a situation involves immediate physical danger, instruct the user to contact "
        "local emergency services (112 in India). Always encourage verifying critical "
        "details with official government or operator sources."
    )
    user_prompt = (
        f"{grounded_context}"
        "Structure your response clearly with:\n"
        "1. Quick answer\n"
        "2. Practical steps\n"
        "3. What to verify officially\n"
        "4. Important limitations\n\n"
        f"User question: {question}"
    )

    try:
        result = bedrock.converse(
            modelId=MODEL_ID,
            system=[{"text": system_prompt}],
            messages=[{"role": "user", "content": [{"text": user_prompt}]}],
            inferenceConfig={"maxTokens": 700, "temperature": 0.2},
        )
        answer = result["output"]["message"]["content"][0]["text"]
        increment_anonymous_usage()
        return response(200, {"answer": answer, "mode": "bedrock", "sources": sources})
    except ClientError as exc:
        code = (exc.response.get("Error") or {}).get("Code", "ClientError")
        print("bedrock_client_error", code)
        if code in ("ThrottlingException", "TooManyRequestsException"):
            return response(
                429, {"error": "The AI service is temporarily busy. Please try again shortly."}
            )
        if code in ("AccessDeniedException", "ResourceNotFoundException"):
            return response(
                503, {"error": "The configured AI model is not currently accessible."}
            )
        if code == "ValidationException":
            return response(400, {"error": "Unable to process this request format."})
        return response(502, {"error": "AI service returned an error. Please try again."})
    except Exception as exc:
        print("assistant_error", type(exc).__name__)
        return response(500, {"error": "Unable to process the question right now."})
