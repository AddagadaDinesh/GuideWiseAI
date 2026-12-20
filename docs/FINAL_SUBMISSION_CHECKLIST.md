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
- [x] `README.md` and all 6 `docs/` files + `docs/ZERO_COST_GUIDE.md` created
- [x] Zero-cost GitHub Pages deployment workflow added (`.github/workflows/deploy-pages.yml`) with verified `/GuideWiseAI/` subpath build
- [x] Honest zero-cost AI labelling (built-in guide search clearly states no live AI model is configured)
- [x] Real screenshots captured from local build (`docs/screenshots/desktop-home.png`, `desktop-full.png`, `mobile-home.png`)
- [x] Mobile & desktop responsive layout visually verified (responsive CSS containment hardened)
- [ ] Optional ($0.00): Enable **Settings → Pages → Source: GitHub Actions** on GitHub to publish `https://addagadadinesh.github.io/GuideWiseAI/`
- [ ] Optional (future paid/card-backed): Deploy AWS backend via `scripts/deploy.ps1` only if you later choose to spend on AWS/Bedrock
