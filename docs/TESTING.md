# WinterWise AI — Testing Report

All tests listed below were actually executed in this environment (`Node.js v20.19.6`, `npm 11.7.0`, `Python 3.13.1`).

## 1. Automated Test Summary

| Check | Command | Result |
| --- | --- | --- |
| Frontend production build | `cd frontend && npm run build` | **PASS** — built cleanly in 988ms (`dist/assets/index-nrdHLn4W.js`, 313.89 kB / 96.09 kB gzip; CSS 23.09 kB / 5.67 kB gzip) |
| Frontend service & dataset tests | `cd frontend && node --test tests/services.test.mjs` | **PASS** — 4 / 4 passed |
| Frontend dependency audit | `cd frontend && npm audit --omit=dev` | **PASS** — 0 vulnerabilities |
| Backend Lambda unit tests | `python -m unittest discover -s backend/tests -v` | **PASS** — 6 / 6 passed (0.166s) |
| Infrastructure YAML validation | Python `yaml.SafeLoader` with CFN tags | **PASS** — `backend/template.yaml` (15 resources) and `backend/frontend-hosting.yaml` (5 resources) parsed cleanly |
| Secret pattern scan | Regex scan excluding `node_modules`, `dist`, `.git` | **PASS** — no hardcoded AWS access keys or private keys detected |

### Detailed Frontend Tests (`frontend/tests/services.test.mjs`)
1. `Guest mode never persists guides or conversations` — **PASS**
2. `Auth never stores passwords and isolates User A from User B` — **PASS**
3. `Admin guide management validates HTTPS source URLs` — **PASS**
4. `Expanded guide dataset covers all requested travel and consumer topics` — **PASS** (16/16 required guides, all `https://` official sources, accurate dynamic category counts)

### Detailed Backend Tests (`backend/tests/test_lambdas.py`)
1. `test_cors_preflight_and_headers` — **PASS** (`OPTIONS` returns `200` with configured origin across all 6 Lambdas)
2. `test_guest_access_public_and_private_blocked` — **PASS** (`GET /guidance` 200, `POST /assistant` public 503 unconfigured rather than 401, private routes 401, admin routes 403)
3. `test_assistant_validation_grounding_and_errors` — **PASS** (400 on bad JSON/empty/>1000 chars, DynamoDB guide grounding, anonymous `ai_requests_total` increment, `429` on `ThrottlingException`, `503` on `AccessDeniedException`)
4. `test_user_data_isolation_and_spoof_protection` — **PASS** (spoofed `userId`/`role` ignored; User B cannot view or delete User A's profile, chats, or favourites; invalid message roles filtered)
5. `test_pagination_on_favorites` — **PASS** (`limit` & `nextToken` cursor pagination verified)
6. `test_admin_rbac_guidance_crud_and_analytics` — **PASS** (non-admin 403, `http://` source URL rejected with 400, create/filter/delete cycle works, aggregate metrics accurate)

## 2. Not Executed Automatically (External Dependencies)

- **Interactive Chrome browser QA / responsive visual check**: Automated Chrome DevTools testing could not attach because Chrome remote debugging was not enabled on this machine (`DevToolsActivePort` not found).
- **Live AWS integration tests** (Cognito real signup/JWT, API Gateway live calls, DynamoDB live tables, Bedrock live inference, `sam validate` / `sam deploy`): AWS CLI, SAM CLI, AWS credentials, and account-owner approval are not available in this environment.

## 3. Manual Verification Steps

1. Run `cd frontend && npm run dev` and open the printed URL (`http://localhost:5173`).
2. **Guest Mode**: verify `GUEST MODE` strip, Login/Register nav links, **Continue as Guest** on Login, all 16 guides across Travel / Seasonal Safety / Consumer Protection, AI Assistant replies + temporary notice, and **Sign In to Save** modal on Dashboard/Save/Bookmark clicks. Refresh to confirm nothing persisted.
3. **Registered Mode & Isolation**: register User A (`alice@example.com`), save a guide, save a chat, update profile (home region/notes), verify **Saved & History** counts and DevTools storage (confirm zero passwords stored). Sign out, register/sign in as User B (`bob@example.com`), confirm Bob sees 0 saved guides/chats and cannot access Alice's data.
4. **Responsive Layout**: resize browser to desktop (1440px), tablet (768px), and mobile (390px) and verify nav menu toggle, guide filters, chat header, modal, and dashboard cards stack cleanly without overflow.
5. **After AWS Deployment**: verify live endpoints with the checklist in [AWS_DEPLOYMENT.md](AWS_DEPLOYMENT.md#6-verification-checklist).
