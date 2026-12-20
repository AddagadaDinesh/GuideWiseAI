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
| Cloudflare Workers Static Assets build (`VITE_BASE_PATH=/`) | **PASS** | `dist/index.html` references `/assets/*`; `_headers` copied cleanly; `_redirects` removed (SPA handled by `wrangler.jsonc`) |
| Headless Chrome screenshots & visual check | **PASS** | `desktop-home.png` (`1440x900`), `desktop-full.png` (`1440x1800`), `mobile-home.png` (`500x880`) captured & visually verified |
| Git tracked-file & secret-pattern scan | **PASS** | Zero forbidden files, zero secret patterns |

## Intentionally Skipped (Zero-Cost Requirement)

| Check | Status | Reason |
| --- | --- | --- |
| Live AWS provisioning / `sam deploy` / CloudFormation deploy | **SKIPPED ($0)** | Zero-cost policy: no AWS resources created, no payment method added |
| Amazon Bedrock live inference | **SKIPPED ($0)** | Bedrock has no always-free tier; kept unconfigured |
| `sam validate --lint` | **BLOCKED** | `sam` CLI not installed on this PC yet (YAML parsed cleanly offline) |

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
