# GuideWise AI

**Your AI Guide to Travel, Safety & Consumer Rights.**

A responsive awareness website for travel guidance and travel-related rights, consumer protection and complaint procedures, seasonal safety, and practical everyday guidance — built with React, Vite, Python AWS Lambda, Amazon API Gateway, Amazon DynamoDB, Amazon Cognito, and Amazon Bedrock.

> **Status:** Complete local application + AWS serverless infrastructure-as-code (`backend/template.yaml` and optional `backend/frontend-hosting.yaml`). AWS services are **not connected or deployed** until you deploy them with your own AWS account credentials and configure `frontend/.env`.

General awareness only — not legal or medical advice. Verify rules, weather advisories, deadlines, and helplines with official government authorities. In urgent danger in India, call **112**.

## Features

- **Guest Mode & Registered User Mode**
  - **Guests**: browse the homepage, all Winter Travel, Seasonal Safety, and Consumer Protection guides, and use the AI Assistant without registering. Restricted actions show a friendly **Sign In to Save** modal. Guest chats and saves are never persisted permanently.
  - **Registered Users**: sign up / sign in via AWS Cognito (with email verification & password reset), save favourite guides, save/resume/delete chat history, manage profile details (display name, home region, travel notes), change password, clear their own data, and log out securely. Strict account-level data isolation ensures no user can view another user's saved data.
- **16 Curated Awareness Guides**
  - **Winter Travel**: clothing preparation, travel packing checklist, road travel precautions, travel planning, train delays/cancellations, lost belongings.
  - **Seasonal Safety**: cold-weather health & safety, snow and icy-road precautions, emergency preparation, fog & low-visibility safety.
  - **Consumer Protection**: core consumer rights, online shopping disputes, refunds & cancellations, damaged/defective products, complaint filing process, official grievance resources.
- **GuideWise AI Assistant**
  - Calls Amazon Bedrock securely through API Gateway + Lambda with grounded DynamoDB guidance context, input validation, error/throttling handling, and official-source reminders.
  - Falls back cleanly to local sample-guide matching when Bedrock isn't configured or available.
- **Admin Dashboard (RBAC Protected)**
  - Aggregate non-PII analytics (guide count, profile count, anonymous AI requests) and full guide management (create/edit/delete guides with HTTPS source validation). Backend strictly enforces Cognito `admin` group or `custom:role = admin`.

## Technology Stack

- **Frontend**: React, Vite, `lucide-react`, modern responsive CSS (custom design tokens, desktop/tablet/mobile breakpoints).
- **Backend**: AWS Lambda (Python 3.12), `boto3`, Amazon API Gateway (REST + Cognito Authorizer + throttling).
- **Database**: Amazon DynamoDB (`PAY_PER_REQUEST` tables for guidance, profiles, conversations, favourites, and anonymous metadata).
- **AI & Auth**: Amazon Bedrock (`converse` API), Amazon Cognito User Pools (public SPA client, no client secret).
- **Infrastructure & Hosting**: AWS SAM (`backend/template.yaml`) and optional S3 + CloudFront OAC hosting (`backend/frontend-hosting.yaml`).

## Local Setup & Execution

Requirements: **Node.js 20+**, **npm**, **Python 3.12+** (for backend tests/packaging).

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). No AWS account is needed for local development mode.

> **Security note on Local Development Mode**: When Cognito env vars are unset (or `VITE_DEMO_MODE=true`), the app runs in a clearly labelled **Local Preview Mode** (not production authentication). Passwords are **never** stored in `localStorage`, `sessionStorage`, or plain text.

## Connect AWS

Copy `frontend/.env.example` to `frontend/.env` and populate values from your deployed SAM stack:

```env
VITE_API_BASE_URL=https://YOUR_API_ID.execute-api.YOUR_REGION.amazonaws.com/Prod
VITE_COGNITO_USER_POOL_ID=YOUR_USER_POOL_ID
VITE_COGNITO_CLIENT_ID=YOUR_APP_CLIENT_ID
VITE_AWS_REGION=YOUR_REGION
VITE_DEMO_MODE=false
```

See:
- [docs/AWS_ARCHITECTURE.md](docs/AWS_ARCHITECTURE.md)
- [docs/AWS_DEPLOYMENT.md](docs/AWS_DEPLOYMENT.md)
- [docs/TESTING.md](docs/TESTING.md)

## Running Tests & Production Build

```powershell
# Frontend tests & production build
cd frontend
node --test tests/services.test.mjs
npm run build

# Backend Lambda unit tests
cd ..
python -m unittest discover -s backend/tests -v
```

## Project Structure

```text
GuideWiseAI/
├── frontend/
│   ├── src/
│   │   ├── components/       # Header, Footer, GuidanceCard, SignInPromptModal
│   │   ├── pages/            # Home, Auth, Assistant, Guides, Dashboard (User + Admin)
│   │   ├── services/         # authService.js (Cognito), storageService.js (API/isolation)
│   │   ├── config.js         # Runtime AWS/demo flags
│   │   ├── data.js           # 16 curated travel, safety & consumer guides
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── tests/services.test.mjs
│   ├── .env.example
│   ├── index.html
│   └── package.json
├── backend/
│   ├── functions/
│   │   ├── admin/app.py          # Admin-only aggregate metrics
│   │   ├── assistant/app.py      # Public Bedrock AI + DynamoDB grounding
│   │   ├── conversations/app.py  # Cognito-scoped chat CRUD + pagination
│   │   ├── favorites/app.py      # Cognito-scoped favourite guides + pagination
│   │   ├── guidance/app.py       # Public guide reads + admin guide CRUD
│   │   └── profile/app.py        # Cognito-scoped profile CRUD
│   ├── tests/test_lambdas.py
│   ├── requirements.txt
│   ├── template.yaml             # Backend SAM infrastructure
│   └── frontend-hosting.yaml     # Optional S3 + CloudFront OAC template
└── docs/
    ├── AWS_ARCHITECTURE.md
    ├── AWS_DEPLOYMENT.md
    ├── ARCHITECTURE.md
    └── TESTING.md
```

## Screenshots

_Add screenshots after running locally or deploying to AWS:_
- Homepage (Guest Mode & Registered Mode)
- Winter Travel / Seasonal Safety / Consumer Protection Guides
- AI Assistant (sample-guide preview & Bedrock mode)
- Personal User Dashboard & Profile Management
- Admin Content & Analytics Dashboard
- Mobile responsive view (~390px)
