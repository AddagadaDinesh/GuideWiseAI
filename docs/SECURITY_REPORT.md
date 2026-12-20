# GuideWise AI — Security Report

## Controls Implemented & Verified Locally

| Area | Control | Status |
| --- | --- | --- |
| **Secrets & Git hygiene** | `.gitignore` blocks `.env*` (except `.env.example`), `.aws/`, `credentials`, `*.pem`, `*.key`, `samconfig.toml`, `dist/`, `node_modules/`. Regex scan confirmed zero AWS keys, PATs, or private keys across all tracked files. | **PASS** |
| **Password handling** | Passwords are sent directly to AWS Cognito over HTTPS and cleared from React state immediately. Never written to `localStorage`, `sessionStorage`, or logs. | **PASS** |
| **Token storage & lifetimes** | Cognito JWT tokens stored only in `sessionStorage` (cleared on tab close / logout); `AccessTokenValidity: 1 hr`, `IdTokenValidity: 1 hr`, `RefreshTokenValidity: 7 days`. | **PASS** |
| **Account-level data isolation** | All private Lambdas (`profile`, `conversations`, `favorites`) derive `userId` strictly from verified Cognito JWT `claims.sub`. Any `userId` or `role` sent by the client is ignored (verified by unit tests). | **PASS** |
| **Admin RBAC** | `/admin` and write endpoints on `/guidance` verify membership in the Cognito `admin` group or `custom:role == "admin"` on the backend. Ordinary users receive `403`. | **PASS** |
| **Guest privacy** | Guests never write to `localStorage`, `ConversationsTable`, or `FavoritesTable`. AI requests only increment an anonymous aggregate counter (`ai_requests_total`). | **PASS** |
| **AI safety & validation** | Bedrock is invoked backend-only with `1000`-char limit, JSON validation, safety system prompt (`112` for emergencies, no fabricated legal advice), and explicit `429`/`503`/`400` mapping. Production mode never fakes Bedrock responses. | **PASS** |
| **CORS & HTTPS** | `scripts/deploy.ps1` locks `AllowedOrigin` to the exact CloudFront URL and refuses wildcard `*`. All guidance `sourceUrl` entries are validated to start with `https://`. | **PASS** |
| **S3 & CloudFront hardening** | `frontend-hosting.yaml` enables `PublicAccessBlockConfiguration` (all 4 true), AES-256 SSE, Origin Access Control (`sigv4`), `redirect-to-https`, `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy`. | **PASS** |
| **Abuse protection** | API Gateway stage throttling configured (`ThrottlingRateLimit: 20`, `ThrottlingBurstLimit: 40`). | **PASS** |
| **Dependencies** | `npm audit --omit=dev` reported **0 vulnerabilities**. | **PASS** |

## Production Items Still Pending Deployment
- Verify live Cognito user pool settings, email verification delivery, and `admin` group assignment.
- Optionally pass explicit `BedrockModelArn` to tighten `AssistantFunction` IAM policy even further.
- Enable **AWS Budgets** billing alerts and optionally add AWS WAF if public traffic scales significantly.
- Ensure no test/demo admin accounts remain after evaluation.
