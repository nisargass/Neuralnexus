# EcoTrack AI — Environmental Incident Intelligence & Action Platform

Full-stack environmental incident reporting, AI triage, duplicate detection, volunteering, relief coordination, and verified municipal resolution platform.

## Architecture

```text
React + Vite + Tailwind Frontend  --->  Node.js + Express Backend  --->  Python FastAPI AI Service  --->  Google Gemini API
                                                |
                                                +---> MongoDB Atlas (Mongoose ODM, 2dsphere indexes)
                                                +---> Cloudinary Image Storage (local /uploads dev fallback)
```

- The React frontend **never** connects directly to MongoDB or the Gemini API.
- Strictly focused on environmental issues: Garbage Dumping & Overflowing Bins, Plastic Pollution, Sewage Discharge & Water Pollution, Water Leakage & Wastage, Air Pollution/Smoke & Open Burning, Lake & Waterbody Pollution, Soil Contamination, and Illegal Tree Cutting & Green-Space Damage.

## Project Folder Structure

```text
ecotrack-ai/
├── index.html                  # HTML entry point & typography
├── package.json                # Full-stack scripts & dependencies
├── server.ts                   # Combined dev/preview server (Express API + Vite SPA on port 3000)
├── vercel.json                 # Vercel deployment config (Frontend)
├── render.yaml                 # Render Blueprint (Express Backend + FastAPI AI Service)
├── .env.example                # Root environment variable template
├── src/                        # React Frontend (Vite + Tailwind CSS + Leaflet)
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   ├── types/index.ts
│   ├── context/AuthContext.tsx
│   ├── services/api.ts
│   ├── components/
│   │   ├── ActionModals.tsx    # View Location, Request Relief, Volunteer modals
│   │   ├── AuthModal.tsx       # Citizen & First-Run Authority setup/login
│   │   ├── LeafletMap.tsx      # Interactive OpenStreetMap picker & hotspot map
│   │   ├── NotificationDrawer.tsx
│   │   └── SafeImage.tsx
│   └── pages/
│       ├── HomeDashboard.tsx
│       ├── LiveAlertsPage.tsx
│       ├── ReportIssuePage.tsx
│       ├── IncidentDetailPage.tsx
│       ├── HotspotsMapPage.tsx
│       └── AdminDashboardPage.tsx
├── backend/                    # Express + Mongoose Backend
│   ├── app.ts                  # Express routes, CORS, upload static route, /api/health
│   ├── server.ts               # Standalone Express entrypoint for Render
│   ├── seed.ts                 # Clearly tagged demo data seed script (isDemo: true)
│   ├── constants.ts
│   ├── .env.example
│   ├── config/db.ts            # Mongoose connection (auto local-dev-store if MONGODB_URI unset in dev)
│   ├── models/                 # 9 Mongoose schemas with geospatial 2dsphere & unique indexes
│   │   ├── User.ts
│   │   ├── Report.ts
│   │   ├── Incident.ts
│   │   ├── StatusHistory.ts
│   │   ├── Volunteer.ts
│   │   ├── ReliefRequest.ts
│   │   ├── Notification.ts
│   │   ├── IncidentUpdate.ts
│   │   └── ResolutionEvidence.ts
│   ├── middleware/
│   │   ├── auth.ts             # JWT + bcrypt + RBAC
│   │   └── upload.ts           # Multer MIME & size validation
│   ├── services/
│   │   ├── aiClient.ts         # FastAPI AI Service client (+ server-side Gemini fallback)
│   │   ├── cloudinary.ts       # Cloudinary integration (+ documented local-dev upload fallback)
│   │   ├── duplicateDetector.ts
│   │   ├── priorityEngine.ts
│   │   └── store.ts
│   ├── controllers/
│   │   ├── authController.ts
│   │   ├── reportController.ts
│   │   ├── incidentController.ts
│   │   ├── adminController.ts
│   │   └── dashboardController.ts
│   └── routes/
│       ├── authRoutes.ts
│       ├── reportRoutes.ts
│       ├── incidentRoutes.ts
│       ├── adminRoutes.ts
│       └── dashboardRoutes.ts
└── ai-service/                 # Python FastAPI AI Microservice
    ├── main.py                 # /health, /ai/classify, /ai/duplicates, /ai/priority
    ├── classifier.py           # Google Gemini multimodal structured classification
    ├── duplicate_detector.py   # Haversine proximity + category + text similarity
    ├── priority_engine.py      # Deterministic severity-tier priority engine
    ├── schemas.py              # Pydantic v2 models
    ├── requirements.txt
    └── .env.example
```

## Running All Three Services Locally

### 1. Python FastAPI AI Microservice (Port 8000)

```bash
cd ai-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Add your GEMINI_API_KEY to ai-service/.env
uvicorn main:app --reload --port 8000
```

### 2. Node.js Express Backend (Port 5000 standalone)

```bash
npm install
cp backend/.env.example .env
# Fill in MONGODB_URI, JWT_SECRET, AI_SERVICE_URL=http://localhost:8000, CLOUDINARY_*
npm run seed          # Optional: seeds clearly tagged sample environmental incidents
npm run backend:dev
```

### 3. React Frontend (Port 3000)

For combined full-stack local development (Express API + Vite Frontend together on port 3000):

```bash
npm run dev
```

Or to run Vite frontend separately pointed at the standalone Express backend:

```bash
VITE_API_URL=http://localhost:5000 npx vite --port 3000
```

## Environment Variables to Fill In

### FastAPI AI Service (`ai-service/.env`)
- `GEMINI_API_KEY` — Google Gemini API key (required for multimodal image/text triage)
- `GEMINI_MODEL` — Defaults to `gemini-4-hydrogen`
- `ALLOWED_ORIGINS` — Comma-separated backend origins

### Express Backend (`.env` / Render)
- `PORT` — Server port (`5000` on Render, `3000` in combined mode)
- `MONGODB_URI` — MongoDB Atlas connection string
- `JWT_SECRET` — Strong 32+ character signing secret
- `FRONTEND_URL` — Deployed Vercel frontend URL for CORS
- `AI_SERVICE_URL` — Deployed Render FastAPI AI service URL
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` — Persistent cloud image storage (local `/uploads` fallback is ephemeral in production)
- `ADMIN_BOOTSTRAP_PASSCODE` — Optional passcode for registering additional Authority officers after the first admin is claimed

### React Frontend (Vercel)
- `VITE_API_URL` — Deployed Render Express backend URL (e.g., `https://ecotrack-backend.onrender.com`)

## Production Deployment Steps (MongoDB Atlas + Render + Vercel)

1. **MongoDB Atlas**: Create a free M0 cluster, whitelist `0.0.0.0/0` (or Render egress IPs), create a DB user, and copy the SRV connection string (`MONGODB_URI`).
2. **Deploy FastAPI AI Service on Render**:
   - New Web Service → connect GitHub repo → Root Directory: `ai-service`
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - Add `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-4-hydrogen`. Verify `GET /health`.
3. **Deploy Express Backend on Render**:
   - New Web Service → connect GitHub repo → Root Directory: `.`
   - Build Command: `npm install`
   - Start Command: `npx tsx backend/server.ts`
   - Add `MONGODB_URI`, `JWT_SECRET`, `AI_SERVICE_URL` (from Step 2), `FRONTEND_URL`, and `CLOUDINARY_*`. Verify `GET /api/health`.
4. **Deploy React Frontend on Vercel**:
   - Import GitHub repo → Framework Preset: Vite → Build Command: `npm run build` → Output Directory: `dist`
   - Set environment variable `VITE_API_URL` to your Render Express backend URL.
5. **Claim First Authority Account**:
   - Visit your deployed app, click **Sign In → Authority**, and complete the one-time **First-Run Authority Setup** to create your administrator credentials.
