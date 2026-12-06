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

## Project structure (one repository, one project)

```
webshield-ai-1/
├── package.json     one install for website + API
├── index.html, vite.config.js, public/
├── src/             React website (Vite + Tailwind)
├── server/          Express API (routes, scanner, store, FAQ data)
├── api/index.js     Vercel entry: runs the Express API as a function
├── vercel.json
└── extras/          optional: ml/ (Python model service) and dataset/
```

## Run it locally (Windows / PowerShell)
```powershell
cd webshield-ai-1
npm install
copy .env.example .env      # then edit .env (ADMIN_EMAIL, ADMIN_PASSWORD, AUTH_SECRET)
npm run dev                 # website http://localhost:5173 + API http://localhost:5000
```
Production on any Node host: `npm install && npm run build && npm start` (one server serves the website and the API on `PORT`).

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
Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in ``.env``, restart the backend, then open `/admin`.
Everything users do is synced to it: scans, sign-ups, feedback and scam reports (refreshes every 15 seconds).
Data is stored in MongoDB when `MONGO_URI` is set, otherwise in `server/data/store.json`.
On free hosting the file can be reset when the server restarts, so use MongoDB Atlas (free) for permanent data.

## Google sign-in
Create an OAuth client (Web) in Google Cloud Console and add your site address (for example `http://localhost:5173` and your Vercel URL) as an Authorised JavaScript origin.
Put the same client ID in `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` in `.env`.
Without it, a quick name + email sign-in is shown instead.

## Deploying
See **DEPLOY.md** (frontend on Vercel, backend on Render).
