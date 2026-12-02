# Healvia — Rural Healthcare Platform

Healvia is a rural healthcare web app: patients can get limited,
keyword-based symptom urgency guidance, find nearby hospitals, clinics and
pharmacies on a live map, book appointments and order medicines. The symptom
checker uses limited local keyword rules; it is not a diagnosis and cannot rule
out serious conditions. Unmatched descriptions may return “Unable to Assess.”
Hospitals, pharmacies and admins each get their own role-based dashboard
backed by a real database.

## Run it
```bash
pip install -r requirements.txt
python app.py
```
Open http://127.0.0.1:5000 — the database (`ruralcare.db`) is created and
seeded automatically on first run. No setup needed.
On Windows, after dependencies are installed, you can instead double-click
`Start Healvia.bat`; it starts the local server if needed and opens Healvia in
your default browser.

Optional: copy `.env.example` to `.env`. Online browsers use browser speech
recognition for live dictation. The multilingual Whisper Base model is bundled
with the app (about 80 MB) and automatically cached from the app server on a
device's first visit. Offline transcription then runs on that device in short
audio segments, without sending voice recordings to a server. It uses
beam-search decoding for better recognition, which can take longer than online
speech recognition.
The app and non-voice features still need their usual network access.

The bundled ONNX model is
[onnx-community/whisper-base](https://huggingface.co/onnx-community/whisper-base/tree/27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c),
pinned to that revision. Its model card declares the Apache-2.0 license; see
the [license text](https://www.apache.org/licenses/LICENSE-2.0).

## Demo logins (one-click buttons are also on the Login page)
| Role | Email | Password | What they can do |
|---|---|---|---|
| Admin | admin@example.com | admin123 | Manage users, doctors, hospitals, medicines, schemes, notifications, view all appointments & platform stats |
| User / Patient | patient@example.com | patient123 | Book appointments, view health records, order medicines, check symptoms, find nearby care |
| Hospital | hospital@example.com | hospital123 | View and confirm/reject hospital appointments, view doctors |
| Pharmacy | pharmacy@example.com | pharmacy123 | Manage medicine inventory & stock, confirm/ship/deliver patient orders, sales & notifications |

New users can also register from the Login page:
- **Patients/Users** are activated immediately and can login straight away. They appear automatically in the Admin dashboard (Users Management).
- **Pharmacies & Hospitals** are registered as **Pending** and cannot login yet. The Admin sees them in the **Pending Approvals** card at the top of the Admin dashboard and can **Approve** (their pharmacy/hospital is created in Healvia and they can then login) or **Reject** them.

## Google sign-in (optional)
To enable **Continue with Google**, create a Google OAuth client with application
type **Web application** and add the callback URL as an authorized redirect URI.
For local development, the default is
`http://127.0.0.1:5000/auth/google/callback`; if you use `localhost`, add that
callback URL separately. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in
`.env`. For a deployed site, also set `GOOGLE_REDIRECT_URI` to its HTTPS callback
URL (for example, `https://your-site.example/auth/google/callback`) and add that
exact URL in Google Cloud Console. In the Google OAuth consent configuration,
add test users while the app is in testing mode.

Users choose their account type before choosing Google sign-in or email/password.
New Patient accounts are activated immediately; Hospital and Pharmacy accounts
remain pending Admin approval. Admin is never granted by selecting a role:
set `HEALVIA_ADMIN_EMAIL` to the exact verified Google email of the initial
administrator. That configured owner can use the Admin dashboard to authorize
additional email addresses. An authorized person must choose Admin and complete
Google sign-in with that exact verified email; authorization is applied after
Google verifies their identity. Admins can revoke additional authorizations
from the same dashboard. Revoking access returns an existing account to its
previous non-Admin role where available. Patients can register without approval;
new Pharmacy and Hospital accounts still require Admin approval. Never commit
OAuth secrets; set them in `.env` locally and in the hosting provider's
environment settings for deployment. Keep OAuth credentials blank in
`.env.example`.

## Features
- **Role-based login** (Flask sessions, hashed passwords) — each role lands on its own dashboard
- **Homepage** with role selection, language support (English, Hindi, Kannada, Marathi, Tamil, Telugu), voice symptom input
- **Nearby Healthcare** — live OpenStreetMap/Leaflet map with real hospitals, clinics & pharmacies (Overpass API), distance, directions & navigation
- **Local multilingual symptom NLP** that recognizes a limited phrase
  vocabulary in English, Hindi, Kannada, Marathi, Tamil, and Telugu; applies
  prototype low-urgency, consultation, and emergency rules; and returns
  localized guidance. Recognized symptoms such as nausea, headache, common
  cold, cough, fatigue, and sneezing can demonstrate “No Urgent Care Required.”
  Symptoms outside the recognized vocabulary return “Unable to Assess” and can
  be submitted to the Admin review queue with consent. This is demo behavior,
  not clinical advice.
  Typed symptom text is processed locally, without an AI provider. This is
  phrase matching, not a trained ML model or clinically validated triage;
  translations and coverage need review by fluent speakers and clinicians.
- **Isolated demo ML endpoint:** `POST /api/triage/demo-ml` runs a tiny
  multinomial Naive Bayes text classifier trained on nine synthetic examples.
  It returns arbitrary demo groups only and is not connected to the triage
  result; its labels and scores have no medical meaning.
- **Consent-based symptom review:** Unrecognized text is only stored after a
  user opts in. Admins can view the queue and save a category only after
  attesting that a qualified clinician reviewed it. These labels are for
  future offline evaluation/training and never trigger automatic retraining.
- **Medicine Availability** search across registered pharmacies with stock status
- **Appointments, Orders, Health Records, Schemes, Notifications** — all stored in SQLite and shared across roles (e.g. a patient order appears instantly in the pharmacy dashboard)

## Tech
Flask • SQLite • Leaflet/OpenStreetMap + Overpass API • Gemini (optional voice transcription)

## FastAPI and React migration preview
The existing Flask app remains the feature-complete version while the migration
is in progress. The React interface now follows the existing Healvia home-page
navigation and visual style, with separate symptom, nearby-care, and medicine
screens connected to FastAPI. Core role workflows are available in React,
including profile/password settings, account creation and deletion, notification
read status, and on-device voice transcription. Some presentation details remain
different: React uses a filtered facility list and map embed instead of Flask's
interactive Leaflet map and in-page turn-by-turn navigation. The React/FastAPI app includes account
registration and sign-in, conservative symptom guidance, nearby-care search,
pharmacy inventory and medicine availability, appointment requests, medicine
orders, private patient health records, health schemes, notifications,
provider approvals, care-directory management, support tickets and the
consent-gated support assistant. Admin tools include user approvals, facility
closure review, consented symptom-review queue, scheme and notification
management, SMS settings, and Google Admin authorization. Symptom-review labels
require an Admin attestation of qualified-clinician review; the app does not
verify credentials or automatically retrain a model. Google sign-in and SMS delivery require provider
configuration; automatic SMS remains disabled unless explicitly enabled.
Twilio inbound SMS replies are included. Legacy SQLite data migration is not
included. Both apps use separate databases: the new PostgreSQL schema is empty until data is
deliberately migrated. The triage implementation is a local multilingual NLP
prototype, not a trained or clinically validated ML model. Continue using the
Flask app for features not yet available in the new preview.

To try the new backend locally, install PostgreSQL and create an empty
`healvia_dev` database. Set `HEALVIA_DATABASE_URL` in `.env`, for example:

```text
HEALVIA_DATABASE_URL=postgresql+psycopg://postgres:YOUR_LOCAL_PASSWORD@localhost:5432/healvia_dev
```

Then apply the initial schema and start the API in one terminal:

```powershell
myvenv\Scripts\alembic.exe upgrade head
myvenv\Scripts\uvicorn.exe backend.healvia_api.main:app --reload --host 127.0.0.1 --port 8000
```

FastAPI's `http://127.0.0.1:8000/docs` is the API reference, not the Healvia
interface. In a second terminal, start the React frontend with the commands
below and open `http://127.0.0.1:5173`. The Vite development server proxies API
and static-image requests to FastAPI.

The isolated toy ML classifier is available separately from real triage at
`POST http://127.0.0.1:8000/api/triage/demo-ml` (FastAPI) or
`POST http://127.0.0.1:5000/api/triage/demo-ml` (Flask). For example:

```json
{"text": "fever cough runny nose"}
```

Its arbitrary `demo_group_*` result only demonstrates text-classification
plumbing. It must not be used or described as a medical urgency prediction.

Start the React development server:

```powershell
npm --prefix frontend install
npm --prefix frontend run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`).
The frontend proxies API requests to the local FastAPI server. The initial
migration creates an empty PostgreSQL schema; it does not copy or alter the
existing SQLite records. Back up the SQLite database before any future data
migration.

On the first FastAPI startup, a configured `ADMIN_EMAIL` and
`ADMIN_PASSWORD` create the initial Admin account if it does not already exist.
Set both values in `.env`; do not share or commit them.

Optional integrations:
- **Google sign-in:** keep `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in
  `.env`, add `http://127.0.0.1:8000/api/auth/google/callback` as an authorized
  redirect URI in Google Cloud, and set
  `HEALVIA_GOOGLE_REDIRECT_URI` to that exact URI. `GOOGLE_REDIRECT_URI` remains
  the callback setting for the existing Flask app. Set `HEALVIA_FRONTEND_URL`
  to the React app's origin (normally `http://localhost:5173`).
- **Voice transcription:** the React app can transcribe on-device with the
  bundled Whisper model after the browser caches it. Optional Google Gemini
  transcription requires `GEMINI_API_KEY` and explicit user consent; recordings
  are size limited and temporary uploaded files are deleted after transcription.
  Voice transcription is separate from local multilingual typed-symptom NLP.
- **AI support assistant:** disabled by default; set
  `HEALVIA_SUPPORT_AI_ENABLED=true` only after reviewing the provider's billing
  and privacy terms. Users must consent before an app-use question is sent to
  Google. Medical questions are redirected and are not sent to the model.
- **SMS:** configure `SMS_PROVIDER` and the matching Fast2SMS or Twilio
  credentials. The React Admin page sends a test only when an Admin clicks the
  button; test messages may use paid credits. Twilio inbound SMS replies support
  `HELP`, symptom urgency guidance, and `MED <medicine>` availability lookup at
  `/api/sms/incoming`. Automated notices are disabled by default; set
  `HEALVIA_AUTO_SMS_ENABLED=true` only after verifying delivery and costs.
  Fast2SMS supports outbound SMS only; inbound replies require Twilio webhook
  configuration.

## Run locally (any browser)
```
pip install -r requirements.txt
copy .env.example .env      (Windows)  /  cp .env.example .env
python app.py
```
Open http://127.0.0.1:5000 in Chrome, Edge or Firefox. Demo logins (only when `DEMO_MODE=true`):
admin@example.com / admin123, patient@example.com / patient123, hospital@example.com / hospital123, pharmacy@example.com / pharmacy123.

## Deploy (Render, about 10 minutes)
1. Push this folder to GitHub (`.env` and `*.db` are git-ignored).
2. On render.com choose **New + > Blueprint**, pick the repo (it reads `render.yaml`).
3. Fill in `ADMIN_EMAIL`, `ADMIN_PASSWORD` and (optional) `GEMINI_API_KEY` when asked. The key enables voice transcription. `SECRET_KEY` is generated for you.
4. Open the HTTPS link. Log in with the admin email/password you set. Demo accounts and sample data are **off** in production.
5. Free plan note: the SQLite database resets on restart. For permanent data, use a paid plan with a disk (see `render.yaml`).

## Maps
- Needs HTTPS (or localhost) for the "Find Near Me" GPS button. If GPS is blocked, type a town name and press **Search this place**.
- Tapping 🚫 reports a facility as closed. Reports from two distinct users notify Admin, but the facility remains visible until an Admin reviews it. Admins can dismiss the report, confirm closure and hide the facility for everyone, or restore a hidden facility.
- Places already tagged closed in OpenStreetMap are filtered from map results.

## Notifications, support and SMS
- When a patient books an appointment, the **hospital** gets an in-app notification (toast + Messages badge, refreshed every 12 s) and an SMS. The patient is notified when it is confirmed or cancelled. Medicine orders notify the **pharmacy**, and the patient when the order status changes.
- Appointments reach a hospital only when the doctor's *Hospital* field matches the hospital's name. Pick the hospital from the dropdown when adding doctors.
- **Support**: patients and hospitals send tickets from their Support page. The admin sees and resolves them (Admin > Support).
- **AI support assistant (optional)**: the Support page can answer app-use questions using Healvia's help information through Gemini 3.8 Flash, in English, Hindi, Kannada, Tamil, or Telugu. It is not a custom-trained model and must not be used for medical advice; symptom questions are kept away from Google and redirected to the existing Symptom Triage guidance. If the answer is uncertain, it creates an Admin ticket. The assistant is disabled by default; set `GEMINI_API_KEY` and `HEALVIA_SUPPORT_AI_ENABLED=true` only after checking the Google AI Studio project's billing tier. Google's free tier currently lists token input/output as free but has limited quotas; if a project has paid billing enabled, usage may be chargeable. Google says free-tier content may be used to improve its products. Users must consent before a question is sent, and should not include personal or medical details. The assistant needs an internet connection; it is not an offline service. If unavailable, use the existing FAQ and support-ticket flow.
- **SMS gateway**: choose `SMS_PROVIDER=fast2sms` or `SMS_PROVIDER=twilio` in `.env` (or use `auto` to select a configured provider). Fast2SMS Quick SMS is suitable for India and requires an API key and wallet credit. Twilio requires `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM`. Restart the server after changing environment variables, then open Admin > Settings and use *Send test SMS* with a phone that can receive messages; attempts and provider errors are logged there. The test form's number is only for a test; automatic SMS uses saved profile numbers. Automatic messages go to hospitals for appointment requests, patients for appointment/order status changes, and active Admins for new support tickets or when two distinct users trigger a facility closure review. For inbound SMS, use an inbound-capable provider; the existing endpoint accepts Twilio webhooks at `https://YOUR-SITE/api/sms/incoming` (public HTTPS required). People can text symptoms for basic urgency guidance, `MED <medicine>` to look up pharmacy-reported availability, or `HELP` for instructions. Fast2SMS supports outbound SMS and delivery reports, not the incoming-message webhook. In India, commercial SMS may require DLT registration; Twilio trial accounts restrict custom messages.

## Opening the page outside Flask ("external preview" / Live Server)
Use `Start Healvia.bat` on Windows, or run `python app.py`, then open
http://127.0.0.1:5000 in Chrome or Edge. This serves the complete app, including
login, maps and API routes, from one origin. VS Code Live Server on `localhost`
can also connect to the Flask API; do not open the HTML file directly with
`file://`. To use Healvia from another device or a public browser link, deploy
the Flask backend using the Render instructions above; a static HTML preview
cannot provide login or nearby-search API services by itself.

## Building the offline voice runtime
The browser-side speech runtime and WebAssembly engine are served from `static/vendor/`. After changing `src/offline-voice-engine.js`, rebuild them with:
```bash
npm install
npm run build:offline-voice
```
The speech model weights are bundled under `static/models/` and automatically
cached per browser/device on the first visit. Transformers.js is configured to
load only these local model files; the generated runtime does not include the
weights.
