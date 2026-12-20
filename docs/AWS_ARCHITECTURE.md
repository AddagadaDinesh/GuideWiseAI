# GuideWise AI — AWS Architecture

> **Your AI Guide to Travel, Safety & Consumer Rights.**

## High-Level Request Flow

```text
Browser (React + Vite SPA)
   │
   ├── Static Hosting: Amazon S3 (private) + CloudFront (OAC, HTTPS, security headers)
   │                   [or AWS Amplify Hosting]
   │
   ├── Authentication: Amazon Cognito User Pool (public app client, no client secret)
   │                   - Issues short-lived JWT tokens stored in sessionStorage only
   │                   - Guest Mode bypasses Cognito completely for public features
   │
   └── REST API: Amazon API Gateway (Prod stage, CORS + rate limiting 20 RPS / 40 burst)
         │
         ├── PUBLIC (Authorizer: NONE — accessible to Guests & Registered Users)
         │     ├── POST /assistant        ──► AssistantFunction ──► Amazon Bedrock (converse)
         │     │                                  ├── reads GuidanceTable (grounded context)
         │     │                                  └── updates MetadataTable (anonymous counter)
         │     └── GET  /guidance         ──► GuidanceFunction  ──► GuidanceTable (scan/filter/page)
         │
         ├── AUTHENTICATED (CognitoAuthorizer — scoped strictly to verified JWT `sub`)
         │     ├── GET/PUT/DELETE /profile              ──► ProfileFunction       ──► ProfilesTable
         │     ├── GET/POST/DELETE /conversations[/{id}]──► ConversationsFunction ──► ConversationsTable
         │     └── GET/POST/DELETE /favorites[/{id}]    ──► FavoritesFunction     ──► FavoritesTable
         │
         └── ADMIN ONLY (CognitoAuthorizer + `admin` group / `custom:role = admin`)
               ├── POST/PUT/DELETE /guidance[/{id}]     ──► GuidanceFunction      ──► GuidanceTable
               └── GET /admin                           ──► AdminFunction         ──► Aggregate counts only
```

## AWS Services & Responsibilities

| Service | Purpose |
| --- | --- |
| **Amazon Cognito** | User registration, email verification, sign-in, password reset/change, token issuance, and `admin` group RBAC. |
| **Amazon API Gateway** | Exposes REST endpoints, enforces Cognito JWT authorization on private routes, CORS headers, and request throttling. |
| **AWS Lambda (Python 3.12)** | Executes stateless backend handlers (`assistant`, `guidance`, `profile`, `conversations`, `favorites`, `admin`). |
| **Amazon DynamoDB** | On-demand (`PAY_PER_REQUEST`) NoSQL tables keyed by `userId` (`sub`) for strict account-level isolation. |
| **Amazon Bedrock** | Foundation model inference via `bedrock:converse` with grounded context and safety system prompt (backend-only). |
| **AWS SAM** | Infrastructure-as-code (`backend/template.yaml`) for repeatable backend deployments. |
| **Amazon S3 + CloudFront** | Optional production SPA hosting (`backend/frontend-hosting.yaml`) with private S3 OAC, HTTPS redirect, and security headers. |

## Security Design

1. **Zero frontend AWS credentials**: Bedrock and DynamoDB are called exclusively from IAM-scoped Lambda functions.
2. **Backend-derived identity**: `userId` is always read from `event.requestContext.authorizer.claims.sub`. Any `userId` or `role` sent in request bodies is ignored.
3. **Password hygiene**: Passwords are sent straight to Cognito over HTTPS and cleared from React state immediately. Nothing stores passwords in `localStorage` or `sessionStorage`.
4. **Least-privilege IAM**: Each Lambda has access only to its required table(s). `AssistantFunction` supports scoping `bedrock:InvokeModel` to an explicit `BedrockModelArn` parameter.
5. **Admin protection**: Write endpoints on `/guidance` and `/admin` verify membership in the Cognito `admin` group or `custom:role == "admin"`.
6. **Input validation & HTTPS enforcement**: Question length limit (`1000` chars), message role allowlisting, JSON error handling, and `https://` source URL validation for guides.
7. **Abuse protection & CORS**: API Gateway stage throttling (`20` req/s, burst `40`), configurable `AllowedOrigin` (replace `'*'` with your exact CloudFront/Amplify origin in production).
8. **Guest privacy**: Guest questions are never saved to `ConversationsTable`; only an anonymous aggregate request count is incremented.
