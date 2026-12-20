"""Seed WinterWiseGuidance DynamoDB table from frontend/src/data.js.

Uses Node.js to read frontend/src/data.js as the single source of truth so
guides never drift between frontend and backend.

Usage:
    python backend/scripts/seed_guidance.py --dry-run
    python backend/scripts/seed_guidance.py --table WinterWiseGuidance --region ap-south-1
"""

import argparse
import json
import os
import subprocess
import sys


def load_guides_from_frontend():
    repo_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    data_js = os.path.join(repo_root, "frontend", "src", "data.js")
    url = "file:///" + data_js.replace("\\", "/")
    script = (
        f"import('{url}').then(m => console.log(JSON.stringify(m.guidance)))"
    )
    proc = subprocess.run(
        ["node", "--input-type=module", "-e", script],
        check=True,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    guides = json.loads(proc.stdout)
    items = []
    for g in guides:
        if not g.get("source", "").startswith("https://"):
            raise ValueError(f"Non-HTTPS source URL in guide {g.get('id')}")
        items.append(
            {
                "guidanceId": g["id"],
                "title": g["title"],
                "category": g["category"],
                "icon": g.get("icon", "Bookmark"),
                "summary": g["summary"],
                "content": g["summary"],
                "details": g.get("details", []),
                "sourceUrl": g["source"],
                "sourceLabel": g.get("sourceLabel", "Official resource"),
                "disclaimer": g.get(
                    "disclaimer",
                    "General educational awareness only — verify current rules officially.",
                ),
            }
        )
    return items


def main():
    parser = argparse.ArgumentParser(description="Seed WinterWiseGuidance table")
    parser.add_argument("--table", default="WinterWiseGuidance")
    parser.add_argument("--region", default="ap-south-1")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    items = load_guides_from_frontend()
    if args.dry_run:
        print(f"Dry run OK: {len(items)} guides ready for table '{args.table}' ({args.region}).")
        for it in items:
            print(f"  - {it['guidanceId']} ({it['category']})")
        return

    try:
        import boto3
    except ImportError:
        print("ERROR: boto3 is required to seed DynamoDB. Run: pip install boto3", file=sys.stderr)
        sys.exit(1)

    table = boto3.resource("dynamodb", region_name=args.region).Table(args.table)
    with table.batch_writer() as batch:
        for item in items:
            batch.put_item(Item=item)
    print(f"Successfully seeded {len(items)} guides into {args.table} ({args.region}).")


if __name__ == "__main__":
    main()
