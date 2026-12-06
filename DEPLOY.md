# Deploy WebShield AI (GitHub + Vercel + Render)

## 1. Push to GitHub
```bash
cd webshield-ai-1
git init
git add .
git commit -m "WebShield AI"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```
`.gitignore` already keeps `node_modules`, `.env` and local data out of the repo.

## 2. Backend on Render
1. Render dashboard, **New +**, **Blueprint** (uses `render.yaml`), or **New Web Service** with:
   - Root directory `backend`, Build `npm install`, Start `npm start`, Health check `/healthz`.
2. Environment variables:

| Name | Value |
|---|---|
| `AUTH_SECRET` | long random text (Blueprint generates it) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | your admin login for `/admin` (use a strong password) |
| `CORS_ORIGINS` | your Vercel address, e.g. `https://webshield-ai.vercel.app` (no trailing slash; separate several with commas) |
| `MONGO_URI` | MongoDB Atlas connection string (free tier). Strongly recommended: without it data lives in a file that resets on restart |
| `GOOGLE_CLIENT_ID` | optional, for Google sign-in |
| `GEMINI_API_KEY` | optional, lets ShieldSense answer any question |
| `GOOGLE_SAFE_BROWSING_KEY`, `VIRUSTOTAL_API_KEY` | optional threat feeds |
| `ML_API_URL` | optional, address of the `ml/` service |

3. After deploy, open `https://<your-service>.onrender.com/`. It should show `{"name":"WebShield AI API","status":"ok",...}`.

## 3. Frontend on Vercel
1. **Add New Project**, import the repo, set **Root Directory** to `frontend` (Vite is detected automatically).
2. Environment variables:

| Name | Value |
|---|---|
| `VITE_API_URL` | your Render address, e.g. `https://webshield-api.onrender.com` (no trailing slash) |
| `VITE_GOOGLE_CLIENT_ID` | optional, same client ID as the backend |

3. Deploy. `frontend/vercel.json` already makes page links like `/history` and `/admin` work after a refresh.
4. Go back to Render and set `CORS_ORIGINS` to the final Vercel address, then redeploy the backend.

## 4. Google sign-in (optional)
Google Cloud Console, APIs and Services, Credentials, **OAuth client ID** (Web application).
Add your Vercel address and `http://localhost:5173` under **Authorised JavaScript origins**.

## 5. After deploying
- Open `https://<your-site>/admin` and sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- Free Render services sleep after inactivity, so the first request can take up to a minute.
- Every change you push to GitHub redeploys both sites automatically.

## Local development
```powershell
cd backend ; npm install ; copy .env.example .env ; npm start      # http://localhost:5000
cd frontend ; npm install ; npm run dev                            # http://localhost:5173
```
The dev server proxies `/api` to port 5000, so `VITE_API_URL` is not needed locally.
