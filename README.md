# JARVIS — AI Personal Assistant

JARVIS is a full-stack personal assistant built with React, Vite, Tailwind CSS, Framer Motion, Node.js, Express, Socket.IO, MongoDB, Mongoose, Mistral AI tool calling, and Exotel programmable voice.

It includes authenticated task management, natural-language agent actions, reminders with daily/weekly/monthly/custom cron recurrence, outbound phone reminders, browser voice conversation in English and Tamil, AI study lessons and quizzes, mock interviews, analytics, AI memory, and a futuristic dashboard.

## Current verification

- `npm run build` — production React build passes.
- `npm test` — 12 focused server tests pass.
- `npm audit --audit-level=high` — zero known dependency vulnerabilities at verification time.
- Server JavaScript syntax checks pass.
- A live MongoDB integration test was not run because the sandbox Docker daemon is unavailable. No real Exotel call or Mistral request was made during verification.

## Stack and structure

```text
jarvis-ai/
  client/                 React + Vite + Tailwind dashboard
    src/components/       Tasks, chat, voice, study, interviews, analytics, etc.
    src/pages/            Login and dashboard
    src/services/         Authenticated API client
  server/
    agents/               Mistral conversational tool loop
    config/               Environment and MongoDB connection
    middleware/           Auth, validation, errors, audit logging
    models/               Mongoose collections
    routes/               Authenticated REST APIs
    schedulers/           Reminder and call reconciliation jobs
    services/             Mistral, Exotel, tasks, reminders, reports
    tools/                15 validated agent tools
    webhooks/             Signed Exotel voice and status callbacks
  .env.example
  docker-compose.yml      Loopback-only MongoDB for local development
```

## 1. Prerequisites

- Node.js 22 or newer and npm.
- MongoDB Atlas, or the included local MongoDB container.
- A Mistral AI API key for AI features.
- An Exotel account with programmable voice enabled for real outbound calls.
- A publicly reachable HTTPS backend deployment if you want Exotel to call your voice and status webhooks. The sandbox server intentionally listens only on `127.0.0.1` and is not publicly exposed.

## 2. Local setup

```bash
cd jarvis-ai
npm install
cp .env.example .env
```

Start MongoDB locally with the included loopback-only configuration:

```bash
docker compose up -d mongodb
```

Alternatively, create a MongoDB Atlas cluster and use its connection string. Fill in `.env`; never commit it.

Run both applications:

```bash
npm run dev
```

- Dashboard: `http://127.0.0.1:5173`
- API: `http://127.0.0.1:5000/api`
- Health check: `http://127.0.0.1:5000/api/health`

Create an account from the dashboard. Registration requires a valid Indian mobile number, but phone calls remain disabled until you explicitly enable both calling notifications and call consent in Settings.

## 3. Environment variables and where to obtain them

| Variable | Purpose and source |
| --- | --- |
| `MISTRAL_API_KEY` | Create an API key in your Mistral AI console. See the [Mistral quickstart](https://docs.mistral.ai/getting-started/quickstart/) for the current console flow. Keep it server-side only. |
| `MISTRAL_MODEL` | Model ID available to your Mistral account, for example `mistral-small-latest`. The default is a model ID, not a credential. |
| `MISTRAL_BASE_URL` | Mistral OpenAI-compatible API base URL. The default is `https://api.mistral.ai/openai/v1`. |
| `MONGODB_URI` | MongoDB Atlas connection string, or `mongodb://127.0.0.1:27017/jarvis` for the local container. |
| `JWT_SECRET` | Generate a long random value, for example `openssl rand -hex 32`. It signs authentication tokens. |
| `JWT_EXPIRES_IN` | Token lifetime, default `7d`. |
| `PORT` | API port, default `5000`. |
| `CLIENT_URL` | Dashboard origin allowed by CORS, default `http://127.0.0.1:5173`. |
| `PUBLIC_BASE_URL` | Public HTTPS origin of the deployed API, used to give Exotel its voice and status callback URLs. Required for real phone calls. |
| `TIMEZONE` | Default user timezone, default `Asia/Kolkata`. Users can override it in Settings. |
| `EXOTEL_API_KEY` | API key from the Exotel dashboard API settings page. |
| `EXOTEL_API_TOKEN` | API token paired with that key in the Exotel dashboard. |
| `EXOTEL_SID` | Exotel account SID from the same API settings page. |
| `EXOTEL_CALLER_ID` | An Exotel company/voice number from the dashboard Company Numbers page. |
| `EXOTEL_BASE_URL` | Mumbai region v1 endpoint: `https://api.in.exotel.com`. Used only when `EXOTEL_VOICE_MODE=v1`. |
| `EXOTEL_LEGS_BASE_URL` | Mumbai region v2 Legs API endpoint: `https://cpaas-api.in.exotel.com`. Used by the default `legs` mode. |
| `EXOTEL_VOICE_MODE` | `legs` (default) uses direct server-driven ExoML through the v2 Legs API. `v1` uses the older Calls/connect API and requires a dashboard app flow URL. |
| `EXOTEL_WEBHOOK_SECRET` | Generate a long random value, for example `openssl rand -hex 32`. It is placed in the callback URL as a shared-secret check. |
| `TTS_API_KEY` | Optional external TTS credential. The current implementation uses browser speech synthesis and ExoML `Say`, so this is not required for those paths. |
| `MAX_CALL_RETRIES` | Maximum additional failed-call attempts per user, default `2`; users can configure `0–5`. |
| `REMINDER_POLL_INTERVAL_MS` | Scheduler configuration value, default `60000`. The cron scheduler runs every minute. |

Do not put these values in `client/` or `VITE_` variables. The React app receives only its own JWT after login.

## 4. Mistral agent tools

The agent exposes these controlled tools to the model:

```text
add_task, update_task, delete_task, complete_task,
get_today_tasks, get_pending_tasks, create_reminder, update_reminder,
schedule_phone_call, get_call_history, save_study_progress,
generate_study_plan, create_quiz, evaluate_answer, generate_daily_report
```

Every tool argument is validated with Zod. Every database query is scoped to the authenticated user; the model cannot supply a user ID or execute arbitrary server commands. Task and reminder creation use duplicate-prevention keys. Destructive agent deletion uses an expiring server-side confirmation record: the model requests deletion, and the user must explicitly reply `yes` or `confirm` before the server deletes anything.

AI endpoints return an explicit configuration/provider error when `MISTRAL_API_KEY` is missing or Mistral fails. They do not substitute canned AI responses.

## 5. Real phone reminders

Exotel's [outbound customer-call documentation](https://docs.exotel.com/voice-apis/outbound-call-to-connect-a-customer-to-an-app) documents outbound calls to customer mobile numbers, including Indian mobile number formatting. Account enablement, transactional-call eligibility, caller ID, DND/TRAI requirements, and destination-number support must still be confirmed with Exotel for your account. A `200` response from Exotel only means the call was accepted; JARVIS does not report it as answered or completed until a status callback or the Call Details API confirms it.

The implemented call flow is:

1. The user grants call consent and enables calls in Settings.
2. A reminder is scheduled for the registered number.
3. The scheduler atomically claims the reminder and checks quiet hours.
4. JARVIS generates contextual spoken content with Mistral unless a custom message was supplied.
5. By default, the backend creates a v2 Legs API call with a signed leg-event endpoint. Exotel returns a leg SID. JARVIS stores `initiated`, `ringing`, or `in-progress`, never assuming success.
6. On `leg_answered`, the event endpoint sends ExoML `StartSay` and `Gather` actions. The caller can press `1` for completed, `2` to postpone, `3` for a follow-up in one hour, or `9` to repeat.
7. Leg events and a five-minute reconciliation job retrieve final provider status, duration, and permitted recording URL. The older v1 mode remains available through `EXOTEL_VOICE_MODE=v1`; it requires an Exotel dashboard app flow.
9. Failed, busy, and no-answer outcomes use configurable exponential-backoff retries. Quiet hours and disabled consent prevent calls.

For natural speech recognition during a phone call, Exotel requires its Voice AI/AgentStream or an equivalent speech-capable flow. The included ExoML flow uses DTMF keypresses; it also accepts a provider-supplied `SpeechResult`/`Transcript` if a speech-capable flow provides one. Browser voice conversation supports natural speech input and output where the browser supports Web Speech APIs, with text chat as fallback.

## 6. Main API routes

```text
POST   /api/auth/register
POST   /api/auth/login
GET    /api/auth/me
PATCH  /api/users/me

GET    /api/tasks
POST   /api/tasks
PATCH  /api/tasks/:id
POST   /api/tasks/:id/complete
DELETE /api/tasks/:id?confirm=true

GET    /api/reminders
POST   /api/reminders
PATCH  /api/reminders/:id
POST   /api/reminders/:id/run

POST   /api/agent/chat
GET    /api/agent/conversations
GET    /api/agent/status

GET    /api/calls
POST   /api/calls/schedule
GET    /api/calls/:id
POST   /api/calls/:id/refresh

POST   /api/study/teach
POST   /api/study/quiz
POST   /api/study/evaluate
POST   /api/study/plan
GET    /api/study/progress

GET    /api/interviews
POST   /api/interviews
GET    /api/interviews/:id
POST   /api/interviews/:id/answer

GET    /api/analytics/overview?period=week|month
POST   /api/analytics/daily-report
GET    /api/memory
POST   /api/memory
DELETE /api/memory/:id?confirm=true
```

Exotel callbacks are under `/api/webhooks/exotel/` (including `/events` for v2 legs) and require the shared-secret query parameter. They are not user-authenticated endpoints.

## 7. Scheduling and recurrence

The scheduler runs every minute and reconciles stale calls every five minutes. Daily, weekly, and monthly recurrence are supported. Custom recurrence accepts a standard five-part cron expression such as `0 9 * * *` for 09:00 daily. Recurrence uses the server's date calculations; set the server timezone consistently for production deployments.

## 8. Security and operations

- Passwords are hashed with bcrypt; JWTs are required for account APIs and Socket.IO.
- Helmet, CORS, JSON body limits, rate limits, ownership checks, and audit logs are enabled.
- Webhook secrets are compared with a timing-safe check. Production callback URLs must use HTTPS.
- Call recording URLs are stored only when recording consent is enabled.
- The development server binds to loopback. Do not expose this sandbox or its database publicly.
- For production, use a managed MongoDB deployment with backups and recovery procedures, HTTPS, a secret manager, and a continuously running scheduler. The included Docker volume is not a backup strategy by itself.

## 9. Tests and production build

```bash
npm test
npm run build
npm audit --audit-level=high
```

To run only the API against an existing MongoDB instance:

```bash
npm run start -w server
```

To create the production React bundle:

```bash
npm run build -w client
```

Real Mistral and Exotel calls require their respective paid/account credentials and network access. No fake provider responses are used as production functionality.

## 10. Install on a phone (PWA)

Deploy the client to an HTTPS URL, then open that URL in Chrome on Android or Safari on iOS. Use the browser menu’s **Install app** or **Add to Home Screen** option. No Java, Android SDK, Gradle, or APK build is required.

The PWA includes an install manifest, app icons, and an offline static app shell. API responses and authenticated data are not cached; account, AI, and provider features require an internet connection. On a new deployment, complete **API Setup** with the backend HTTPS URL, including `/api`; it is stored only in that browser.

## 11. Android APK

The repository includes a Capacitor Android project. To build it, use a development machine with JDK 17, Android SDK, and Gradle available. The sandbox used for source delivery does not include Java or the Android SDK, so an APK is not built there.

Set `VITE_API_URL` to the public HTTPS API origin, including `/api`. Do not use a loopback address in the Android app:

```bash
npm install
export VITE_API_URL=https://api.example.com/api
npm run android:debug
```

The debug APK is written to `android/app/build/outputs/apk/debug/`. For a release build, configure a release keystore and run `npm run android:release`, or use Android Studio. Keep signing credentials out of source control.

The API server allows the Capacitor `https://localhost` origin in addition to the configured dashboard origin. Browser speech features depend on Android WebView support; text chat remains the fallback when speech recognition or synthesis is unavailable.

## 12. Hosting configuration

`vercel.json` builds the PWA in `client/dist` for static hosting. `render.yaml` defines the persistent Node API service for Render. Configure `CLIENT_URL`, `PUBLIC_BASE_URL`, MongoDB, Mistral, and Exotel values in the provider dashboards; secret values must not be committed to the repository.
