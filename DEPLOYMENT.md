# Vercel deployment

Import the repository as one Vercel project from its root. The root
`vercel.json` builds four services:

- `frontend` is public for `/` and all non-API paths.
- `server` is public under `/api/*`.
- `ai-service` and `proc-api` stay internal; the backend reaches them through
  service bindings.

The `server` bindings inject `AI_SERVICE_URL` and `DEMO_PROCESSOR_URL` at
runtime. Do not define those two URL variables in Vercel project settings.
Frontend API calls use same-origin `/api` paths in production, so do not set
`VITE_API_URL` in Vercel.

Configure these Vercel environment variables:

- **server:** `MONGO_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`,
  `ANALYSIS_MODE=demo`, and `DEMO_PROCESSOR_API_KEY`.
- **proc-api:** `DEMO_PROCESSOR_API_KEY`, using the same secret as `server`.
- **server and ai-service (if using Groq mode):** `AI_SERVICE_API_KEY`, using
  the same secret in both services.
- **ai-service (if using Groq mode):** `GROQ_API_KEY` and optionally
  `GROQ_MODEL`.

The frontend and backend share one public Vercel origin. Set `CLIENT_URL` to
that origin if needed for CORS. In demo mode, the analyzer returns a random
educational topic and does not inspect the uploaded image. `ai-service` is not
called unless `ANALYSIS_MODE=groq`.

For plain local development, the frontend defaults to `http://localhost:5000`
for API requests, and the backend runs `proc-api/proc.py` directly. `vercel
dev` can run the complete services configuration and inject bindings locally.
