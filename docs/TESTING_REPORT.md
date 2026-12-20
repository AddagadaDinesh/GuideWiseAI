# GuideWise AI — Testing Report

All automated results below were actually executed in this environment (`Node.js v20.19.6`, `npm 11.7.0`, `Python 3.13.1`, `Git 2.47.1`).

## Executed Automated Tests

| Check | Status | Actual Output |
| --- | --- | --- |
| Frontend production build (`npm run build`) | **PASS** | `dist/index.html` 0.60 kB, CSS 23.09 kB, JS 314.41 kB (96.27 kB gzip), 1.50s |
| Frontend unit tests (`node --test tests/services.test.mjs`) | **PASS** | `4 / 4 passed` (0 failed) |
| Frontend dependency audit (`npm audit --omit=dev`) | **PASS** | `found 0 vulnerabilities` |
| Backend Lambda unit tests (`python -m unittest discover -s backend/tests -v`) | **PASS** | `6 / 6 passed` (0.069s) |
| DynamoDB seed dry-run (`python backend/scripts/seed_guidance.py --dry-run`) | **PASS** | `16 guides ready for table 'GuideWiseGuidance' (ap-south-1)` |
| SAM / CloudFormation YAML syntax check | **PASS** | `template.yaml` (15 resources), `frontend-hosting.yaml` (5 resources) |
| PowerShell deploy script parser (`scripts/deploy.ps1`) | **PASS** | `0 syntax errors` |
| Leftover brand scan (`WinterWise`) | **PASS** | `ZERO remaining WinterWise references found!` |
| Git tracked-file & secret-pattern scan | **PASS** | `39 tracked files`, zero forbidden files, zero secret patterns |

## Tests Blocked by External Dependencies

| Check | Status | Exact Reason |
| --- | --- | --- |
| `sam validate --lint` / `sam build` | **BLOCKED** | `sam` CLI is not installed on this PC yet (requires elevated `winget install --id Amazon.SAM-CLI -e`) |
| Live AWS API / Cognito / DynamoDB / Bedrock tests | **BLOCKED** | `aws` CLI and AWS credentials are not configured, and billing approval is pending |
| Automated interactive Chrome browser QA | **BLOCKED** | Chrome remote debugging (`DevToolsActivePort`) is not enabled on this PC |
| Production CloudFront HTTPS & live website checks | **BLOCKED** | Pending AWS deployment |

## Post-Deployment Verification Checklist
Once deployed, test on the live CloudFront `https://` URL:
- Homepage, all 16 guides, search, and topic filter chips.
- Guest Mode banner, Sign In to Save modal, and zero persisted guest data.
- Registration, email verification code, login, logout, and forgot-password flow.
- AI Assistant response via live Amazon Bedrock (`mode: "bedrock"`) and graceful error message if Bedrock is throttled/unavailable.
- Save/remove favourites, save/resume/delete conversations, update profile (`homeRegion`, `travelNotes`).
- Account isolation between User A and User B.
- Admin dashboard returns `403` for non-admin users and works for Cognito `admin` group members.
- Desktop (~1440px), tablet (~768px), and mobile (~390px) layout checks with zero console errors.
