# GuideWise AI — Cloudflare Hosting Guide (₹0)

> **Cloudflare Workers Static Assets (`wrangler.jsonc`):** Your connected Cloudflare deployment (`https://guidewiseai.dineshaddagada.workers.dev/`) runs as a **Worker with Static Assets** (`guidewiseai`). Root [wrangler.jsonc](../wrangler.jsonc) ensures Cloudflare builds `frontend/` first (`npm ci --prefix frontend && npm run build --prefix frontend`) and uploads **only** `./frontend/dist` with `not_found_handling: "single-page-application"`, keeping `frontend/public/_redirects` and `frontend/public/_headers` intact.

This project is hosted on **Cloudflare** (Free plan — **no credit card required**, HTTPS included). **GitHub** (`https://github.com/AddagadaDinesh/GuideWiseAI`) is used solely for source-code storage, version control, and backup.

---

## 1. Exact Cloudflare Pages Configuration

| Setting | Value |
| --- | --- |
| **GitHub Repository** | `AddagadaDinesh/GuideWiseAI` |
| **Project name** | `guidewise-ai` |
| **Production branch** | `main` |
| **Framework preset** | `Vite` |
| **Root directory** | `frontend` |
| **Build command** | `npm run build` |
| **Build output directory** | `dist` |

### Environment Variables (Production & Preview)
| Name | Value |
| --- | --- |
| `VITE_BASE_PATH` | `/` |
| `VITE_DEMO_MODE` | `true` |

> **Important:** Do **not** add any AWS keys, secret tokens, or paid API keys to Cloudflare Pages environment variables. Zero-cost mode runs entirely with static guides + guest/browser-local account preview.

**Expected public URL:** `https://guidewise-ai.pages.dev` *(if that subdomain is already taken globally, Cloudflare will assign a unique `*.pages.dev` subdomain such as `guidewise-ai-xxx.pages.dev`)*

---

## 2. Connect via the Official Cloudflare Dashboard

1. Go to https://dash.cloudflare.com/ and sign in (or create a free account — **no credit card is required** for Pages Free).
2. In the left sidebar, select **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Authorize **GitHub** via the official OAuth prompt and grant access only to `AddagadaDinesh/GuideWiseAI`.
4. Select repository **`AddagadaDinesh/GuideWiseAI`**.
5. Enter the exact build settings from Section 1 (`guidewise-ai`, branch `main`, preset `Vite`, root directory `frontend`, build command `npm run build`, output directory `dist`).
6. Expand **Environment variables (advanced)** and add:
   - `VITE_BASE_PATH` = `/`
   - `VITE_DEMO_MODE` = `true`
7. Click **Save and Deploy**. Do **not** enable any paid add-ons or buy a custom domain.

---

## 3. Built-In Files Added for Cloudflare Pages

- `wrangler.jsonc`: configures Worker `guidewiseai` to build `./frontend` and serve `./frontend/dist` with `"not_found_handling": "single-page-application"` (no `_redirects` rule needed — avoids error `100324`).
- `frontend/public/_headers`: security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) plus immutable caching for `/assets/*` and `no-cache` for `/index.html`.
- `frontend/vite.config.js`: builds cleanly at root path `/`.

---

## 4. Automatic Deployments

Once connected to `main`:
- Every normal `git push origin main` automatically triggers a fresh Cloudflare Pages build and deployment to `https://guidewise-ai.pages.dev`.
- Pull requests or secondary branches generate separate preview URLs automatically (still free).

---

## 5. How to Roll Back a Deployment

1. Open **Cloudflare Dashboard → Workers & Pages → `guidewise-ai` → Deployments**.
2. Find the previous working deployment in the list.
3. Click the **three-dot menu (`⋮`)** → **Rollback to this deployment**.
4. Traffic switches back instantly without deleting any GitHub commits.

---

## 6. How to Disable Hosting (If Needed)

- **Pause automatic deploys:** `guidewise-ai` → **Settings → Builds & deployments → Pause automatic deployments**.
- **Remove hosted site completely:** `guidewise-ai` → **Settings → General → Delete project**.
- Your GitHub repository, commit history, and source code remain completely safe and untouched.

---

## 7. Free-Plan Limits & Restrictions

- **Cost:** ₹0 / $0 (no credit card required).
- **Static requests & bandwidth:** Unlimited for static assets.
- **Builds:** 500 builds/month.
- **No backend execution:** No Cloudflare Workers/Functions, AWS Lambda, DynamoDB, Cognito, or Bedrock are enabled.
- **AI status:** Runs honestly as **Guide search · AI model not configured** over the 16 verified guides — not a live generative AI model.
