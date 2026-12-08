# Vercel deployment

Deploy these folders as three Vercel projects:

1. **Frontend** — set the project root to `frontend`. Set `VITE_API_URL` to the
   deployed backend origin.
2. **Backend** — set the project root to `backend/server`. Configure
   `MONGO_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, and `CLIENT_URL` (the exact
   frontend origin). Set `ANALYSIS_MODE=demo`,
   `DEMO_PROCESSOR_URL` to the demo analyzer project origin, and
   `DEMO_PROCESSOR_API_KEY` to a new random secret.
3. **Demo analyzer** — set the project root to `proc-api`. Vercel detects the
   FastAPI app from `app.py` and installs `requirements.txt`. Set
   `DEMO_PROCESSOR_API_KEY` to the same secret used by the backend.

The demo analyzer returns a random educational topic and does not inspect the
uploaded image. The backend does not send the image to the demo analyzer.
`ai-service` is not required for demo mode and is not changed by this setup.

For local development, leave `DEMO_PROCESSOR_URL` unset in the backend
environment. The backend runs `proc-api/proc.py` with Python; set
`PYTHON_EXECUTABLE` if the interpreter is not available as `python`.
