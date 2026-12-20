# GuideWise AI — AWS Deployment Guide

> **Safety notice:** No AWS resources have been created yet. Review the cost report below and approve charges explicitly before deploying. Set an **AWS Budgets** alert first (note: budget alerts notify you — they do **not** hard-cap spending).

## 1. Install Required Windows Tools

`winget` is already installed on Windows. Run in an **elevated PowerShell** window:

```powershell
winget install --id Amazon.AWSCLI -e
winget install --id Amazon.SAM-CLI -e
```

Restart PowerShell and verify:
```powershell
aws --version
sam --version
```

*(Note: Python 3.13.1 is installed locally; Lambda runs Python 3.12 in AWS. For exact local Lambda packaging if you add compiled wheels later, install Python 3.12 or pass `--use-container` to `sam build`.)*

## 2. Configure Secure AWS Authentication

Preferred: **AWS IAM Identity Center (SSO)** via `aws configure sso`, or a least-privilege IAM user via `aws configure`:

```powershell
aws configure
# Default region: ap-south-1 (Mumbai)
# Output format: json
aws sts get-caller-identity
```

Never paste access keys, secret keys, or passwords into chat, source code, or Git.

## 3. Enable Amazon Bedrock Model Access (`ap-south-1`)

1. Open **Amazon Bedrock** in AWS Console (**Asia Pacific — Mumbai / `ap-south-1`**).
2. Enable **Amazon Nova Micro** (`apac.amazon.nova-micro-v1:0` cross-region APAC inference profile) — ultra-low-cost and active in `ap-south-1` (preferred over legacy Claude 3 Haiku).
3. Verify model invocation access in the Bedrock Playground before deploying.

## 4. Estimated Monthly Costs (Small Demo Traffic)

| Service | Free Tier / Basis | Small Demo Estimate |
| --- | --- | --- |
| Amazon Cognito (Essentials) | **10,000 MAU always free** (direct sign-in; email verification, avoid SMS MFA) | **$0.00** |
| AWS Lambda (Python 3.12) | **1M requests + 400k GB-sec/mo always free** | **$0.00** |
| Amazon DynamoDB (`PAY_PER_REQUEST`) | **25 GB storage always free**; low demo reads/writes | **$0.00 – $0.25** |
| Amazon API Gateway (REST) | **1M calls/mo free (first 12 months)**; ~$3.50/M afterward | **$0.00** (yr 1) |
| Amazon S3 + CloudFront (`PriceClass_200`) | S3 5 GB (12 mo) + **CloudFront 1 TB/mo & 10M req always free** | **$0.00 – $0.05** |
| Amazon Bedrock (`apac.amazon.nova-micro-v1:0`) | **No always-free tier** — pay per token (~$0.035/1M input, ~$0.14/1M output; minor APAC routing variance) | **~$0.01 – $1.00** |
| **Total (low hackathon/demo traffic)** | | **~$0.01 – $2.00 / month** |

*Check live AWS Pricing Console filtered for `ap-south-1` before heavy traffic. Bedrock, API Gateway, DynamoDB, Lambda, and CloudFront data transfer scale with usage.*

## 5. Set Up an AWS Budget Alert (Recommended Before Deploying)

In **AWS Console → Billing and Cost Management → Budgets → Create budget**:
1. Choose **Monthly cost budget** (e.g., `$5.00`).
2. Add your email address for alerts at **50%**, **80%**, and **100%** actual + forecasted spend.
3. Remember: alerts notify you only; they do **not** automatically stop billable services.

## 6. Deploy Everything Safely (Automated Script)

Run after approving costs and completing Steps 1–3:

```powershell
.\scripts\deploy.ps1 -Region ap-south-1 -BedrockModelId apac.amazon.nova-micro-v1:0
```

What `scripts/deploy.ps1` does automatically:
1. Verifies AWS caller identity (`aws sts get-caller-identity`).
2. Deploys `backend/frontend-hosting.yaml` (private S3 + CloudFront OAC + HTTPS + security headers).
3. Refuses wildcard CORS (`*`) and locks `AllowedOrigin` to the exact CloudFront URL.
4. Runs `sam validate --lint`, `sam build`, and `sam deploy` for `backend/template.yaml`.
5. Seeds all 16 verified guides into `GuideWiseGuidance` using `backend/scripts/seed_guidance.py` (idempotent `put_item` — safe to rerun, no duplicates).
6. Writes gitignored `frontend/.env` with `VITE_DEMO_MODE=false` and live stack outputs, builds `frontend/dist`, syncs to S3, and invalidates CloudFront cache.

## 7. Create an Administrator Account (Securely)

1. Open your deployed CloudFront URL and **Register** your own email account.
2. Verify your email via Cognito's confirmation code.
3. In **AWS Console → Cognito → User Pools → `GuideWiseUserPool` → Groups → `admin`**, add your verified user.
4. Sign out and sign back in so the new JWT contains `cognito:groups: ["admin"]`.

## 8. Verify & Clean Up

- Public read: `GET <ApiUrl>/guidance` → `200`
- Private block: `GET <ApiUrl>/conversations` (no token) → `401`
- Admin block: `GET <ApiUrl>/admin` (non-admin token) → `403`
- AI test: `POST <ApiUrl>/assistant` with `{"question":"How to drive safely in dense fog?"}` → `200` (`mode: "bedrock"`)
- Cleanup (only if you want to tear everything down later):
  ```powershell
  aws s3 rm s3://YOUR_BUCKET_NAME --recursive
  aws cloudformation delete-stack --stack-name guidewise-frontend --region ap-south-1
  sam delete --stack-name guidewise-backend --region ap-south-1
  ```
