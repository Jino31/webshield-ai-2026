# WebShield AI

Detect fake and phishing websites. React + Vite frontend, Express backend, optional Python ML model.

```
backend/       Express API: scanner, ShieldSense AI, admin, auth  (+ ml/ optional model)
frontend/      React + Vite + Tailwind website
.gitignore
package.json   npm workspaces (one install for both)
package-lock.json
README.md
```

## Run locally
```
npm install
copy backend\.env.example backend\.env     (macOS/Linux: cp)
npm run dev        # API :5000 + website :5173
```
Production style: `npm run build` then `npm start` (one server on :5000 serves site and API).

## Deploy
**Backend on Render** (Web Service): Root Directory blank, Build `npm install`, Start `npm start`.
Env: `MONGO_URI`, `AUTH_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CORS_ORIGINS=https://<your-vercel-site>`; optional `GOOGLE_CLIENT_ID`, `GEMINI_API_KEY`.

**Frontend on Vercel**: Root Directory `frontend`, Framework Vite.
Env: `VITE_API_URL=https://<your-render-service>.onrender.com`, optional `VITE_GOOGLE_CLIENT_ID`.

Admin dashboard: `/admin` (ADMIN_EMAIL / ADMIN_PASSWORD).

## Optional ML model
`cd backend/ml`, `py -m pip install -r requirements-ml.txt`, `py train.py`, `py -m uvicorn app:app --port 8000`, then set `ML_API_URL=http://localhost:8000` in backend/.env.
