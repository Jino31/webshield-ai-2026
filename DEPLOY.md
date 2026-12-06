# Deploy (one repository, one project)

## Vercel (website + API together)
1. Import the GitHub repo. Framework: **Vite** (detected). **Root Directory: `./`**. Leave build settings as detected.
2. Environment variables (Settings, Environment Variables):

| Name | Value |
|---|---|
| `MONGO_URI` | **Required.** Free MongoDB Atlas connection string (Vercel has no permanent disk) |
| `AUTH_SECRET` | long random text |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | login for `/admin` |
| `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` | optional, same Google OAuth client ID in both |
| `GEMINI_API_KEY` | optional, lets ShieldSense answer any question |
| `GOOGLE_SAFE_BROWSING_KEY`, `VIRUSTOTAL_API_KEY` | optional |

Do not set `VITE_API_URL` or `CORS_ORIGINS`: the API is on the same address.
3. Deploy. After changing variables, redeploy once.

## Any Node host (Render, Railway, a VPS)
Build `npm install && npm run build`, start `npm start`, health check `/healthz`. Same variables as above. One service serves everything.

## Notes
- Google sign-in: add your site address under Authorised JavaScript origins in Google Cloud.
- `extras/ml` (Python model service) is optional and not needed for the site to work.
