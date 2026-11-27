# Smart Campus

College infrastructure management and complaint workflow application. This package is prepared for local testing. It preserves the source code supplied in the uploaded archive; it does not claim that every module has been independently tested.

## Project structure
- `frontend/` — React, TypeScript and Vite application
- `backend/` — Node.js, Express and TypeScript API
- `ai-service/` — AI service starter documentation (AI analysis is not implemented in this version)

## Prerequisites
- Node.js 20 or newer (LTS recommended)
- npm 10 or newer

## 1. Configure environment files

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.local`. Fill in your own project credentials locally. Do not commit or share these files.

The backend requires Firebase Admin credentials. Download a fresh service-account JSON from your Firebase project, save it locally as `backend/service-account.json`, and set `GOOGLE_APPLICATION_CREDENTIALS=./service-account.json` in `backend/.env`. Never put this file in GitHub or share it.

The backend also requires a Supabase project URL and server-side secret key. Use a newly rotated key; do not reuse any key previously exposed. The frontend requires the Supabase project URL and publishable/anon key.

## 2. Install dependencies

From this project root run:

```bash
npm install
```

## 3. Start frontend and backend

```bash
npm run dev
```

Frontend: http://localhost:5173  
Backend health check: http://localhost:5000/api/health

Alternatively, run `npm run dev:backend` and `npm run dev:frontend` in separate terminals.

## Important current limitations
- The AI service is a starter only; Gemini analysis is not yet implemented.
- Complaint photo upload is not yet implemented.
- The current source has not been fully validated end-to-end in this packaged copy. Test each workflow locally before deployment.
- Frontend Firebase web configuration is currently present in `frontend/src/lib/firebase.ts`; review Firebase authorized domains and security rules before using real users.

## Security
This archive intentionally excludes `.env` files, Firebase service-account credentials, Git history, `node_modules`, generated build output and TypeScript build caches. Use test data during development.
