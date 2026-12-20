# GuideWise AI — Zero-Cost Hosting & Free AI Options Guide

This guide documents genuinely **$0.00 / no-credit-card-required** options for hosting **GuideWise AI** and adding optional AI inference without incurring AWS charges.

> **Important:** Zero paid resources have been created. AWS templates (`backend/template.yaml`, `backend/frontend-hosting.yaml`) remain validated and preserved in the repo for future use only.

---

## 1. Free Static Frontend Hosting (No Credit Card Required)

| Provider | Card Required? | Commercial Use? | Verified Free-Plan Limits / Restrictions |
| --- | --- | --- | --- |
| **Cloudflare Pages** *(recommended & configured)* | **No** | **Yes** | Unlimited static requests; 500 builds/month; optional Functions draw from Workers free tier (100k req/day, 10 ms CPU cap). |
| **GitHub Pages** *(not used)* | **No** | No (personal, educational, open-source only) | Public repo only; 1 GB site size; 100 GB/month soft bandwidth limit; static files only. |
| **Vercel Hobby** | **No** | No (non-commercial personal only) | 100 GB data transfer/mo; 1M CDN req/mo; exceeding limits pauses features (never auto-bills). |
| **Netlify Free** | **No** | **Yes** | 300 credits/month pool (15/deploy, 20/GB bandwidth ≈ ~15 GB max); **hard pause** when credits run out. |

### Recommended Zero-Cost Option: **Cloudflare Pages** (Configured!)
GitHub Pages deployment has been removed; GitHub is used **only** for source-code storage and version control. The project is configured for **Cloudflare Pages** at root path `/` (`frontend/public/_redirects`, `frontend/public/_headers`, `frontend/vite.config.js`).

See **[docs/CLOUDFLARE_PAGES_GUIDE.md](CLOUDFLARE_PAGES_GUIDE.md)** for exact dashboard settings (`guidewise-ai`, branch `main`, root `frontend`, build `npm run build`, output `dist`, env `VITE_BASE_PATH=/` & `VITE_DEMO_MODE=true`), automatic deploys, rollbacks, and disabling hosting.

*(Note: Because Cloudflare Pages hosts static files only in this zero-cost setup, the site runs in honest Guest Mode + browser-local account preview with ₹0 cost.)*

---

## 2. Free AI Options (No Credit Card Required)

| Option | Card Required? | Limits & Catch | Safe Architecture |
| --- | --- | --- | --- |
| **Built-in Guide Search** *(active default)* | **No** | Keyword matching against 16 verified guides — **not** an LLM. Transparently labelled `"Guide search · AI model not configured"`. | Runs 100% in browser, $0.00, zero privacy risk. |
| **Google AI Studio (Gemini API free tier)** | **No** | Strict RPM/RPD rate limits; free-tier prompts may be used by Google to improve models (**do not send private user data**). | Call **only** from a backend proxy (e.g., Cloudflare Workers free tier) — never put API key in `VITE_*`! |
| **Groq Cloud API (free tier)** | **No** | Strict RPM/token-per-day limits for open-weight models; meant for prototyping. | Call **only** from a backend proxy — never expose key in frontend code! |
| **Ollama (Local Offline LLM)** | **No** | 100% free & offline on your own PC (requires sufficient RAM/GPU, e.g. 8–16 GB RAM for small models). | Local dev backend only; does not serve public visitors over the internet. |

**Why Amazon Bedrock is NOT enabled:** Bedrock has no always-free tier and bills per token against an AWS payment method. Keeping it unconfigured guarantees **$0.00** spending.

---

## 3. What Cannot Be Done at Strict Zero Cost

- **Custom domain** (`.com` / `.in` registration costs money; use the free `*.pages.dev` URL instead).
- **Paid LLM APIs / Amazon Bedrock** without a payment method or strict billing exposure.
- **AWS S3 + CloudFront + Cognito + DynamoDB live deployment** (AWS requires a payment method on account setup, and Free Tier does not guarantee zero cost if usage exceeds limits).
- **SLA-guaranteed uptime or high-volume multi-user cloud backend** without paid tiers or third-party account signup.
