# GuideWise AI — System Architecture

> **Status note:** This document accurately describes the **implemented code and IaC templates** (`backend/template.yaml`, `backend/frontend-hosting.yaml`, `frontend/src/*`). Cloud resources are ready to deploy and have **not yet been provisioned** in AWS.

## Architecture Diagram

```mermaid
flowchart LR
    U["User (Desktop / Mobile)"] --> CF["Amazon CloudFront (HTTPS + OAC)"]
    CF --> S3["Amazon S3 (Private Frontend Bucket)"]
    U --> COG["Amazon Cognito User Pool"]
    U --> API["Amazon API Gateway REST API (Prod)"]
    API --> AUTH["Cognito JWT Authorizer"]
    AUTH --> LP["Lambda: profile"]
    AUTH --> LC["Lambda: conversations"]
    AUTH --> LF["Lambda: favorites"]
    AUTH --> LA["Lambda: admin (admin group)"]
    AUTH --> LGW["Lambda: guidance (write: admin)"]
    API -->|"Public (Authorizer: NONE)"| LGR["Lambda: guidance (GET)"]
    API -->|"Public (Authorizer: NONE)"| LAS["Lambda: assistant (POST)"]
    LP --> DDB_P[("DynamoDB: GuideWiseProfiles")]
    LC --> DDB_C[("DynamoDB: GuideWiseConversations")]
    LF --> DDB_F[("DynamoDB: GuideWiseFavorites")]
    LGW --> DDB_G[("DynamoDB: GuideWiseGuidance")]
    LGR --> DDB_G
    LAS --> DDB_G
    LAS --> DDB_M[("DynamoDB: GuideWiseMetadata")]
    LAS --> BR["Amazon Bedrock (converse API)"]
    LA --> DDB_G
    LA --> DDB_P
    LA --> DDB_M
```

### Linear Flow Summary
`User → CloudFront → S3 Frontend → API Gateway → Cognito Authorizer → Lambda → DynamoDB / Bedrock`

## Component Responsibilities

### Frontend (`frontend/`)
- **React + Vite 8** SPA compiled to static files (`dist/`).
- `config.js`: switches cleanly between live AWS mode (`VITE_DEMO_MODE=false` + env vars) and clearly labelled local development mode.
- `authService.js`: calls Cognito User Pools public HTTPS API directly (`SignUp`, `ConfirmSignUp`, `ResendConfirmationCode`, `InitiateAuth`, `UpdateUserAttributes`, `ChangePassword`, `ForgotPassword`, `ConfirmForgotPassword`, `GlobalSignOut`). Stores only tokens in `sessionStorage`.
- `storageService.js`: isolates account data strictly by authenticated `userId` (`sub` in AWS; hashed ID in local dev).

### Backend (`backend/functions/`)
| Function | Routes | Auth | Tables / Services |
| --- | --- | --- | --- |
| `assistant` | `POST /assistant` | Public (Guests + Users) | Reads `GuideWiseGuidance`, invokes Bedrock `converse`, increments `GuideWiseMetadata` anonymous counter |
| `guidance` | `GET /guidance` (public), `POST/PUT/DELETE /guidance[/{id}]` (admin) | Mixed | `GuideWiseGuidance` (pagination, category/search filter, HTTPS URL validation) |
| `profile` | `GET/PUT/DELETE /profile` | Cognito JWT (`sub`) | `GuideWiseProfiles` (allowlisted fields only) |
| `conversations` | `GET/POST /conversations`, `DELETE /conversations/{id}` | Cognito JWT (`sub`) | `GuideWiseConversations` (pagination, role validation, max 50 messages) |
| `favorites` | `GET/POST /favorites`, `DELETE /favorites/{id}` | Cognito JWT (`sub`) | `GuideWiseFavorites` (pagination) |
| `admin` | `GET /admin` | Cognito JWT + `admin` group | Read-only aggregate counts from `GuideWiseGuidance`, `GuideWiseProfiles`, `GuideWiseMetadata` |

### Infrastructure Templates
- `backend/template.yaml`: AWS SAM template (`15` resources: Cognito UserPool/Client/AdminGroup, API Gateway REST API with throttling `20 RPS / 40 burst`, 5 DynamoDB `PAY_PER_REQUEST` tables, 6 Python 3.12 Lambdas with least-privilege IAM).
- `backend/frontend-hosting.yaml`: Optional separate CloudFormation stack (`5` resources: private encrypted S3 bucket, CloudFront OAC, `PriceClass_200` distribution with HTTPS redirect and SPA 403/404 fallback, security response headers policy, bucket policy scoped strictly to CloudFront ARN).
