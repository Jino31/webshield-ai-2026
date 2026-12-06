# WebShield AI

WebShield AI checks whether a website is fake, unsafe or a scam. You paste a link, it runs 9 checks at the same time, and it gives back a 0–100 risk score with every reason explained in plain language.

| Check | How |
|---|---|
| AI model | TF-IDF + 23 URL features, Logistic Regression, trained on the PhiUSIIL dataset (235k URLs) |
| Threat databases | Google Safe Browsing + VirusTotal |
| SSL certificate | Live TLS handshake: valid / expired / self-signed |
| Domain age | RDAP (modern WHOIS) registration date |
| Brand impersonation | Lookalike domains (paypa1.com), brand names in the wrong domain (sbi-kyc-update.in), fake page titles |
| URL structure | IP addresses, `@` tricks, punycode, abused TLDs, link shorteners |
| Page content | Opens the page safely: password forms sending data to other sites, hidden JavaScript, urgency text, hidden iframes |
| Redirects | Follows the redirect chain and checks where the link really lands |
| Community reports | Verified scam reports from users |

## Project structure

```
webshield-ai/
├── frontend/   React + Vite + Tailwind      → deploy to Vercel
├── backend/    Node.js + Express + MongoDB  → deploy to Render / Railway
│   └── src/
│       ├── server.js
│       ├── routes/      public.js (scan, history, reports, feedback), assistant.js, admin.js
│       ├── services/    scanner.js runs everything → url, domain, page, threatFeeds, ml, risk, advice
│       └── middleware/  adminAuth.js (signed admin tokens)
├── ml/         Python + FastAPI + scikit-learn → deploy to Render
│   ├── features.py  shared feature extraction
│   ├── train.py     trains model.joblib
│   └── app.py       /predict API
└── dataset/    put PhiUSIIL_Phishing_URL_Dataset.csv here
```

## Run it locally (Windows / PowerShell)

You need **Node.js 18+**, **Python 3.10+**, and optionally **MongoDB** (local or a free Atlas cluster).

### 1. ML service (terminal 1)
```powershell
cd ml
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python train.py              # first time only, takes a few minutes; prints accuracy + creates model.joblib
uvicorn app:app --port 8000
```

### 2. Backend (terminal 2)
```powershell
cd backend
npm install
copy .env.example .env       # then open .env and set ADMIN_PASSWORD (and MONGO_URI / API keys if you have them)
npm run dev
```
Check it: open http://localhost:5000 and you should see `"status":"ok"`.

### 3. Frontend (terminal 3)
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:5173.

**What works without the optional parts:**
- No MongoDB: scanning still works, but history, reports and feedback aren't saved.
- No Safe Browsing / VirusTotal keys: those checks show "not configured".
- No Gemini key: the assistant gives a basic fallback reply.
- ML service down: the scan still runs on the other 8 checks.

## API keys (all free)
- **Google Safe Browsing**: Google Cloud Console → enable "Safe Browsing API" → create an API key
- **VirusTotal**: sign up at virustotal.com → profile → API key
- **Gemini**: aistudio.google.com → Get API key
- **MongoDB Atlas**: cloud.mongodb.com → free M0 cluster → copy the connection string

Put them in `backend/.env`. **Never commit `.env`** (it's in `.gitignore`).

## Deploy

1. **ML service → Render** (New Web Service, root `ml`)
   - Build: `pip install -r requirements.txt && python train.py`, or commit a trained `model.joblib` and use only `pip install -r requirements.txt`
   - Start: `uvicorn app:app --host 0.0.0.0 --port $PORT`
2. **Backend → Render** (New Web Service, root `backend`)
   - Build: `npm install` · Start: `npm start`
   - Environment: everything from `.env`, plus `ML_API_URL=https://<your-ml-service>.onrender.com` and `CORS_ORIGINS=https://webshield-ai-ten.vercel.app`
3. **Frontend → Vercel** (root directory `frontend`)
   - Environment variable: `VITE_API_URL=https://<your-backend>.onrender.com`

Render's free tier sleeps after 15 minutes of no traffic, so the first scan after a pause can take about 30 seconds.

## API

| Method | Path | Description |
|---|---|---|
| POST | `/api/scan` | `{ url }` → full report: score, level, verdict, factors, checks, advice, details |
| GET | `/api/history` | Latest 20 scans |
| POST | `/api/reports` | Submit a scam report |
| GET | `/api/reports/recent` | Latest verified reports (domains masked) + real counts |
| POST | `/api/feedback` | Send feedback |
| POST | `/api/assistant` | `{ message, history, scan }` → AI reply |
| POST | `/api/admin/login` | `{ password }` → token (8 h) |
| GET/PATCH/DELETE | `/api/admin/*` | Stats, health, reports, scans, feedback (needs `Authorization: Bearer <token>`) |

## Security built in
- **SSRF protection:** the scanner refuses private and internal addresses, including ones reached through redirects.
- **Admin access:** every admin route needs an HMAC-signed, expiring token. Logins are rate-limited to 5 tries per 15 minutes.
- **Rate limits** on scanning, the assistant and form submissions.
- **Safe search:** search input is escaped before it reaches MongoDB regex queries.
- **Prompt-injection guard:** the AI assistant only sees structured scan findings, never raw page HTML.
- **Real numbers only:** the public stats show actual counts, with no padding.

## Notes on the AI model
In PhiUSIIL, most legitimate URLs are bare homepages (`https://www.site.com`), while most phishing URLs have long paths. A model can learn "long path = phishing", which inflates test accuracy and can flag real login pages. That's why the final verdict never depends on the model alone: it adds at most 35 of the 100 points, and the other checks must agree before a site is rated Dangerous.

## Pages
| Page | What it does |
|---|---|
| Home `/` | Paste a link and scan it |
| Report a scam `/report` | Submit a scam website for admin review |
| ShieldSense `/assistant` | AI safety chatbot (also a floating chat button on every page) |
| Scan history `/history` | Your past scans (browser + your account when signed in) |
| Feedback `/feedback` | Ideas, bugs, wrong results, ratings. Goes to the admin inbox |
| Settings `/settings` | Theme, font, text size, motion, privacy |
| Profile `/profile` | After sign-in: your stats, recent scans, shortcuts |
| Admin `/admin` | Private dashboard: live KPIs, charts, scan log, feedback inbox, report moderation, users, system status, CSV export |

## Admin dashboard
Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env`, restart the backend, then open `/admin`.
Everything users do is synced to it: scans, sign-ups, feedback and scam reports (refreshes every 15 seconds).
Data is stored in MongoDB when `MONGO_URI` is set, otherwise in `backend/data/store.json`.
On free hosting the file can be reset when the server restarts, so use MongoDB Atlas (free) for permanent data.

## Google sign-in
Create an OAuth client (Web) in Google Cloud Console and add your site address (for example `http://localhost:5173` and your Vercel URL) as an Authorised JavaScript origin.
Put the same client ID in `GOOGLE_CLIENT_ID` (backend `.env`) and `VITE_GOOGLE_CLIENT_ID` (frontend `.env`).
Without it, a quick name + email sign-in is shown instead.

## Deploying
See **DEPLOY.md** (frontend on Vercel, backend on Render).
