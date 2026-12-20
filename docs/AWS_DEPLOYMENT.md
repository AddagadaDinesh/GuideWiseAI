# GuideWise AI — AWS Deployment Guide

> **Important:** No AWS resources have been deployed automatically. Deploy only with explicit account-owner approval after reviewing pricing and IAM permissions.

## 1. Prerequisites

- AWS Account & chosen region (confirm Bedrock model availability in that region).
- AWS CLI v2 configured (`aws configure`).
- AWS SAM CLI installed (`sam --version`).
- Node.js 20+ and Python 3.12+.

## 2. Enable Amazon Bedrock Model Access

1. Open **Amazon Bedrock** in the AWS Console for your chosen region.
2. Enable access to a foundation model supporting the `converse` API (for example, `anthropic.claude-3-haiku-20240307-v1:0` or an available Amazon Nova / Claude model in your region).
3. Record the **Model ID** (and optionally its full **Model ARN** for least-privilege IAM).

## 3. Deploy Backend with AWS SAM

```powershell
cd backend
sam build
sam deploy --guided
```

Provide parameters during guided setup:
- `AllowedOrigin`: exact frontend origin (e.g., `https://d123456.cloudfront.net`, use `*` only for initial testing).
- `BedrockModelId`: your enabled Bedrock model ID (leave blank to deploy without live AI — `/assistant` will return `503` and frontend falls back to sample guides).
- `BedrockModelArn`: optional explicit ARN for strict least-privilege IAM.

Save the **Stack Outputs**:
- `ApiUrl`
- `CognitoUserPoolId`
- `CognitoClientId`
- `AwsRegion`

### Create an Admin User (Optional)
1. Register normally through the app (or create a user in Cognito Console).
2. Add that user to the Cognito User Pool group named **`admin`**.
3. Sign out and sign back in so the refreshed ID token includes `cognito:groups: ["admin"]`.

## 4. Configure Frontend Environment

Create `frontend/.env` (never commit `.env` to Git):

```env
VITE_API_BASE_URL=https://YOUR_API_ID.execute-api.YOUR_REGION.amazonaws.com/Prod
VITE_COGNITO_USER_POOL_ID=YOUR_USER_POOL_ID
VITE_COGNITO_CLIENT_ID=YOUR_APP_CLIENT_ID
VITE_AWS_REGION=YOUR_REGION
VITE_DEMO_MODE=false
```

Build the production bundle:

```powershell
cd frontend
npm ci
npm run build
```

## 5. Deploy Production Frontend Hosting

### Option A — Amazon S3 + CloudFront (OAC)
```powershell
aws cloudformation deploy `
  --template-file backend/frontend-hosting.yaml `
  --stack-name guidewise-frontend `
  --capabilities CAPABILITY_IAM

aws s3 sync frontend/dist s3://YOUR_BUCKET_NAME --delete
aws cloudfront create-invalidation --distribution-id YOUR_DISTRIBUTION_ID --paths "/*"
```
Then update the backend stack's `AllowedOrigin` parameter to the CloudFront `WebsiteUrl`.

### Option B — AWS Amplify
1. Push the repository to GitHub (verify `.env` is ignored by `.gitignore`).
2. Connect the repository in **AWS Amplify** with app root `frontend`, build command `npm ci && npm run build`, output directory `dist`.
3. Add the `VITE_*` variables in Amplify environment settings and deploy.

## 6. Verification Checklist

- `GET <ApiUrl>/guidance` returns `200` without auth.
- `GET <ApiUrl>/conversations` returns `401` without a Cognito JWT.
- `GET <ApiUrl>/admin` returns `403` for a non-admin Cognito user and `200` for an `admin` group member.
- `POST <ApiUrl>/assistant` returns `200` with `mode: "bedrock"` when `BedrockModelId` is enabled.
- Sign up, verify email, save a guide/chat, log out, log in as a second user, and confirm complete isolation.

## 7. Cost & Cleanup

- DynamoDB uses `PAY_PER_REQUEST`, Lambda and API Gateway scale to zero, and CloudFront uses `PriceClass_100`.
- Set an **AWS Budget** billing alert before testing.
- Bedrock incurs per-token usage charges.
- To delete deployed stacks:
  ```powershell
  aws s3 rm s3://YOUR_BUCKET_NAME --recursive
  aws cloudformation delete-stack --stack-name guidewise-frontend
  sam delete --stack-name YOUR_BACKEND_STACK_NAME
  ```
