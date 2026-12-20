# GuideWise AI — Final Submission Checklist

## Submission Summary Card
- **Project Title**: GuideWise AI
- **Tagline**: *Your AI Guide to Travel, Safety & Consumer Rights.*
- **GitHub Repository**: https://github.com/AddagadaDinesh/GuideWiseAI (`main`)
- **Live Website URL**: _Pending AWS deployment (not fabricated)_
- **Tech Stack**: React, Vite 8, `lucide-react`, Python 3.12 AWS Lambda, API Gateway, DynamoDB, Cognito, Amazon Bedrock, S3 + CloudFront (OAC), AWS SAM

## Checklist

- [x] Full existing project inspected and preserved (no rewrite, no removed features)
- [x] Consistent rebrand to **GuideWise AI** (zero remaining `WinterWise` references)
- [x] Guest Mode & Registered User Mode with friendly **Sign In to Save** prompts
- [x] 16 curated Travel, Seasonal Safety & Consumer Protection guides with `https://` official sources
- [x] Backend-only Amazon Bedrock integration with DynamoDB grounding & error handling
- [x] Production mode does not silently return fake sample AI responses on failure
- [x] Strict per-user data isolation & admin RBAC verified in unit tests
- [x] Frontend build (`npm run build`), frontend tests (`4/4`), backend tests (`6/6`), `npm audit` (`0` vulnerabilities), seed dry-run (`16` guides), and YAML checks all passed
- [x] GitHub repository connected, clean history, zero secrets committed
- [x] `README.md` and all 6 `docs/` files created
- [ ] Install `AWS CLI` and `AWS SAM CLI` in elevated PowerShell
- [ ] Authenticate AWS account (`aws configure` or `aws configure sso`) and set up AWS Budget alert
- [ ] Enable Amazon Bedrock model access in `ap-south-1` (recommended: `apac.amazon.nova-micro-v1:0`)
- [ ] Approve AWS cost estimate and run `.\scripts\deploy.ps1 -Region ap-south-1 -BedrockModelId apac.amazon.nova-micro-v1:0`
- [ ] Run live smoke tests on CloudFront HTTPS URL + add real screenshots to `README.md`
- [ ] Add live CloudFront URL to `README.md` and push final update to GitHub
