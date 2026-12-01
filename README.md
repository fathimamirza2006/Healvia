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
| Hospital | hospital@example.com | hospital123 | View & confirm/cancel hospital appointments, view doctors |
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
- **AI Symptom Triage** with urgency levels and emergency (108) guidance
- **Medicine Availability** search across registered pharmacies with stock status
- **Appointments, Orders, Health Records, Schemes, Notifications** — all stored in SQLite and shared across roles (e.g. a patient order appears instantly in the pharmacy dashboard)

## Tech
Flask • SQLite • Leaflet/OpenStreetMap + Overpass API • Gemini (optional voice transcription)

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
- **SMS gateway (outgoing)**: set `FAST2SMS_API_KEY` (India, Quick SMS route, needs wallet credit) and open Admin > Settings > *Send test SMS* to check it; every attempt is logged there with its result. Hospitals and patients must save their real phone number in Profile to receive SMS. Alternatively set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` to send real SMS. For inbound SMS, set your Twilio number's webhook to `https://YOUR-SITE/api/sms/incoming`. People can then text symptoms for urgency guidance, or `MED paracetamol` to find a pharmacy. In India, commercial SMS needs DLT registration; a Twilio trial account can only message verified numbers.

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
