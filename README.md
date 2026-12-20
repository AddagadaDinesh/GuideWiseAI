# GuideWise AI

**Your AI Guide to Travel, Safety & Consumer Rights.**

- **GitHub Repository (Source Control & Backup Only)**: https://github.com/AddagadaDinesh/GuideWiseAI
- **Branch**: `main`
- **Zero-Cost Hosting (Configured)**: **Cloudflare Pages** (Free plan, ₹0 / no credit card required) — project `guidewise-ai`, root directory `frontend`, build command `npm run build`, output directory `dist`, env vars `VITE_BASE_PATH=/` & `VITE_DEMO_MODE=true`. Expected URL: `https://guidewise-ai.pages.dev` (see [docs/CLOUDFLARE_PAGES_GUIDE.md](docs/CLOUDFLARE_PAGES_GUIDE.md)). GitHub Pages hosting has been removed.
- **AWS Cloud Deployment**: Preserved in `backend/` for future use; **not deployed** under the zero-cost requirement.

---

## Project Overview

**GuideWise AI** is a responsive full-stack awareness website built with React, Vite, and a serverless Python AWS backend. It helps everyday users navigate **travel guidance and travel-related rights**, **seasonal and cold-weather safety**, **consumer protection and complaint procedures**, and **practical everyday questions** through curated guides linked to official government portals and an AI-powered assistant backed by Amazon Bedrock.

> **Disclaimer:** GuideWise AI provides general educational awareness only — not legal or medical advice. Always verify current rules, deadlines, advisories, and contact details on official government portals. In urgent danger in India, call **112**.

## Problem Statement

Travellers and everyday consumers often struggle to find concise, trustworthy, action-oriented guidance when dealing with train delays, lost belongings, harsh weather/fog/snow risks, online shopping disputes, overdue refunds, or defective products. Information is scattered across portals, jargon-heavy, and difficult to organise quickly under stress.

## Objectives

1. Provide structured, plain-language guides backed by official `https://` portals across travel, safety, and consumer rights.
2. Offer immediate **Guest Mode** access with zero forced registration while strictly protecting private user data.
3. Enable **Registered Users** to authenticate securely with Amazon Cognito, save favourite guides, manage profiles, and persist isolated chat history.
4. Provide a grounded, guardrailed **Amazon Bedrock AI Assistant** strictly invoked from the backend.
5. Protect administrative analytics and guide management with Cognito role-based access control (RBAC).
6. Deliver reproducible AWS infrastructure-as-code (`backend/template.yaml` and `backend/frontend-hosting.yaml`).

## Main Features

- **Guest Mode & Registered User Mode** with friendly **Sign In to Save** modal for restricted actions.
- **16 Curated Awareness Guides** (searchable, filterable by topic, linked to official Indian portals):
  - *Winter Travel*: clothing preparation, packing checklist, road travel precautions, travel planning, train delays/cancellations, lost belongings.
  - *Seasonal Safety*: cold-weather health & safety, snow & icy-road precautions, emergency preparation, fog & low-visibility safety.
  - *Consumer Protection*: core consumer rights, online shopping disputes, refunds & cancellations, damaged/defective products, complaint filing process, official grievance resources.
- **GuideWise AI Assistant** grounded on DynamoDB guidance records with input validation, safety guardrails, anonymous aggregate usage counters, and clear error states (never silently faking Bedrock output in production).
- **Personal User Dashboard**: profile editing (display name, home region, travel notes), saved favourites, saved/resumable/deletable chat history, password change (Cognito), clear-own-data, and secure logout.
- **Admin Dashboard (RBAC Protected)**: non-PII aggregate metrics (`guidanceCount`, `profileCount`, `aiRequests`) plus full create/edit/delete guide management with HTTPS URL validation.
- **Responsive Design**: desktop, laptop, tablet, and mobile (`950px`, `850px`, `620px` breakpoints).

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite 8, `lucide-react`, ES modules, CSS custom properties, native `fetch` |
| Testing | Node built-in test runner (`node --test`), Python `unittest` |
| Auth | Amazon Cognito User Pools (public SPA client, no secret, JWT tokens in `sessionStorage`) |
| Backend | AWS Lambda (Python 3.12), `boto3`, Amazon API Gateway (REST + Cognito Authorizer + throttling) |
| Database | Amazon DynamoDB (`PAY_PER_REQUEST`, 5 tables) |
| AI | Amazon Bedrock (`converse` API; recommended `apac.amazon.nova-micro-v1:0` in `ap-south-1`) |
| Hosting & IaC | AWS SAM (`backend/template.yaml`), optional S3 + CloudFront OAC (`backend/frontend-hosting.yaml`) |

## System Architecture

```text
User (Desktop / Mobile Browser)
  │
  ▼
Amazon CloudFront (HTTPS, OAC, Security Headers, SPA Routing)
  │
  ├──► Amazon S3 (Private Static Frontend Bucket — React + Vite dist/)
  │
  ├──► Amazon Cognito User Pool (Sign up, verify email, sign in, reset password, admin group)
  │
  └──► Amazon API Gateway REST API (Prod stage, exact CORS origin, 20 RPS / 40 burst throttling)
         │
         ├── PUBLIC (Authorizer: NONE)
         │     ├── POST /assistant     ──► Lambda (assistant)     ──► Amazon Bedrock (converse)
         │     │                                                    ├── reads DynamoDB (GuideWiseGuidance)
         │     │                                                    └── updates DynamoDB (GuideWiseMetadata)
         │     └── GET  /guidance      ──► Lambda (guidance)      ──► DynamoDB (GuideWiseGuidance)
         │
         ├── AUTHENTICATED (CognitoAuthorizer — scoped to verified JWT `sub`)
         │     ├── GET/PUT/DELETE /profile              ──► Lambda (profile)       ──► GuideWiseProfiles
         │     ├── GET/POST/DELETE /conversations[/{id}]──► Lambda (conversations) ──► GuideWiseConversations
         │     └── GET/POST/DELETE /favorites[/{id}]    ──► Lambda (favorites)     ──► GuideWiseFavorites
         │
         └── ADMIN ONLY (CognitoAuthorizer + `admin` group / `custom:role = admin`)
               ├── POST/PUT/DELETE /guidance[/{id}]     ──► Lambda (guidance)      ──► GuideWiseGuidance
               └── GET /admin                           ──► Lambda (admin)         ──► Aggregate Counts Only
```

## How Key Components Work

- **AI Assistant**: Frontend sends questions to `POST /assistant` (no AWS credentials in browser). Lambda validates input (max `1000` chars), retrieves matching verified guides from `GuideWiseGuidance`, passes them as grounded context to Amazon Bedrock `converse`, maps `ThrottlingException` (`429`) and `AccessDeniedException` (`503`), and increments only an anonymous aggregate counter (`ai_requests_total`). Guest prompts are never saved.
- **Authentication**: Uses Cognito User Pools public API directly via `fetch` (`USER_PASSWORD_AUTH` / `REFRESH_TOKEN_AUTH`). Tokens live only in `sessionStorage` (`1 hour` ID/access tokens, `7 days` refresh token). Passwords are **never** written to `localStorage`, `sessionStorage`, or logs. When `VITE_DEMO_MODE=true` or env vars are empty, a clearly labelled local development mode runs without pretending to be production authentication.
- **Database**: Five `PAY_PER_REQUEST` DynamoDB tables: `GuideWiseGuidance` (`guidanceId`), `GuideWiseProfiles` (`userId`), `GuideWiseConversations` (`userId` + `conversationId`), `GuideWiseFavorites` (`userId` + `guideId`), and `GuideWiseMetadata` (`metricKey`). Every private read/write derives `userId` strictly from verified Cognito JWT `claims.sub`.

## Local Setup & Testing

Requirements: **Node.js 20+**, **npm**, **Python 3.12+** (local tests verified on Python 3.13.1).

```powershell
# Run locally (Local Development Mode — no AWS account required)
cd frontend
npm install
npm run dev

# Frontend production build & automated tests
npm run build
node --test tests/services.test.mjs
npm audit --omit=dev

# Backend unit tests & seed dry-run
cd ..
python -m unittest discover -s backend/tests -v
python backend/scripts/seed_guidance.py --dry-run
```

## Environment Configuration

Copy `frontend/.env.example` to `frontend/.env` (never commit `.env`):

```env
VITE_API_BASE_URL=https://YOUR_API_ID.execute-api.ap-south-1.amazonaws.com/Prod
VITE_COGNITO_USER_POOL_ID=YOUR_USER_POOL_ID
VITE_COGNITO_CLIENT_ID=YOUR_APP_CLIENT_ID
VITE_AWS_REGION=ap-south-1
VITE_DEMO_MODE=false
```

## Cloudflare Pages Hosting (₹0 / No Credit Card)

GitHub is used solely for source-code storage and version control. Production static hosting is configured for **Cloudflare Pages**:

| Setting | Value |
| --- | --- |
| Project name | `guidewise-ai` |
| Production branch | `main` |
| Framework preset | `Vite` |
| Root directory | `frontend` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Environment variables | `VITE_BASE_PATH=/`, `VITE_DEMO_MODE=true` |

- **Automatic deploys**: Every push to `main` triggers a Cloudflare Pages rebuild & deploy.
- **Rollback**: Cloudflare Dashboard → `guidewise-ai` → **Deployments** → `⋮` → **Rollback to this deployment**.
- **Disable hosting**: Pause auto-deploys or delete the `guidewise-ai` Pages project in Cloudflare without affecting your GitHub repository.
- Full walkthrough: [docs/CLOUDFLARE_PAGES_GUIDE.md](docs/CLOUDFLARE_PAGES_GUIDE.md).

## AWS Deployment (Preserved for Future Use — Not Deployed)

Requires AWS CLI, AWS SAM CLI, AWS authentication (`aws configure` or SSO), Bedrock model access, and explicit approval for potential charges.

```powershell
.\scripts\deploy.ps1 -Region ap-south-1 -BedrockModelId apac.amazon.nova-micro-v1:0
```

See [docs/AWS_DEPLOYMENT_GUIDE.md](docs/AWS_DEPLOYMENT_GUIDE.md) for full step-by-step commands, cost breakdown, and cleanup instructions.

## Security Considerations

- Zero AWS credentials or secrets in frontend code or Git history.
- Private S3 bucket behind CloudFront OAC + HTTPS redirect + HSTS / `X-Frame-Options: DENY` / `nosniff`.
- Exact production CORS origin (deployment script rejects wildcard `*`).
- Backend derives `userId` strictly from Cognito JWT `sub` and ignores spoofed `userId`/`role`.
- API Gateway stage throttling (`20` req/s, burst `40`).

## Limitations & Future Enhancements

- **Current limitations**: AWS resources are not yet deployed; live Bedrock inference, Cognito email delivery, and CloudFront URL await AWS setup. Local development mode does not verify passwords server-side.
- **Future enhancements**: Retrieval-Augmented Generation (RAG) with vector embeddings over verified government circulars, multilingual Indian language support, real-time IMD/IRCTC API integrations, automated CI/CD (GitHub Actions), and private S3 document uploads via presigned URLs.

## Screenshots (Captured From Local Build)

![GuideWise AI Desktop Homepage](docs/screenshots/desktop-home.png)

![GuideWise AI Mobile View](docs/screenshots/mobile-home.png)

![GuideWise AI Full Homepage](docs/screenshots/desktop-full.png)

## Documentation Index

- [docs/CLOUDFLARE_PAGES_GUIDE.md](docs/CLOUDFLARE_PAGES_GUIDE.md) *(₹0 Cloudflare Pages hosting setup, rollback & disable)*
- [docs/ZERO_COST_GUIDE.md](docs/ZERO_COST_GUIDE.md) *(Free hosting & no-card AI options)*
- [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md)
- [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md)
- [docs/AWS_DEPLOYMENT_GUIDE.md](docs/AWS_DEPLOYMENT_GUIDE.md)
- [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md)
- [docs/SECURITY_REPORT.md](docs/SECURITY_REPORT.md)
- [docs/FINAL_SUBMISSION_CHECKLIST.md](docs/FINAL_SUBMISSION_CHECKLIST.md)
