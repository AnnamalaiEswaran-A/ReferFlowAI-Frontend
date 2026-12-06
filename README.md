# ReferFlow Frontend

React 18 + TypeScript + Vite + Tailwind CSS frontend for **ReferFlow** (AI-Powered Job Referral & Email Outreach Platform).

## Setup & Local Development

```bash
npm install
npm run dev
```

Vite runs on `http://localhost:5173` and proxies `/api` and `/hubs` to `http://localhost:5080`.

## Production Deployment (Vercel)

1. Set environment variable `VITE_API_URL` to your deployed backend HTTPS URL (e.g. `https://api.yourdomain.com`).
2. Build command: `npm run build`
3. Output directory: `dist`
4. SPA routing is handled by `vercel.json`.
