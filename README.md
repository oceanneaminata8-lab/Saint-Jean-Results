# Saint Jean Results

React Native / Expo results portal with an Express API and persistent local database. The connected app is the default entry point. It uses the supplied Saint Jean logo and the study-office photograph for the landing page.

## Run locally

Requires Node.js **24.14 or later**. On Windows PowerShell, use `npm.cmd` if execution policy blocks `npm.ps1`.

```powershell
cd saint-jean-results
npm.cmd install
npm.cmd --prefix server install
npm.cmd run dev
```

Open **http://localhost:8082**. The API runs at **http://127.0.0.1:4000**. The development command seeds fictional records only when the database has no user accounts, then starts the API and Expo. Existing running services are reused. It does not reset saved records.

To start the services separately:

```powershell
npm.cmd run api:seed
npm.cmd run api
# In a second terminal:
npm.cmd run web -- --port 8082
```

On Sign in, expand **Local test accounts** to fill the form. This helper is present only in development; choosing it does not bypass authentication.

| Role | Email | Fictional password |
| --- | --- | --- |
| Student | amina.ndi@institutsaintjean.org | Student123! |
| Second student | daniel.foba@institutsaintjean.org | Student123! |
| Teacher | paul.meka@institutsaintjean.org | Teacher123! |
| Results Officer | results@institutsaintjean.org | Officer123! |
| Administrator | admin@institutsaintjean.org | Admin123! |

Try student registration with **ISJ26-SE-0144** and **sarah.etame@institutsaintjean.org**. The student exists in the fictional institutional register but initially has no user account. Kevin Abena, ISJ26-SE-0145 / kevin.abena@institutsaintjean.org, is another registration record. Each successful registration can be completed only once.

## What is connected

- Passwords are salted and hashed with scrypt. Web sessions use HttpOnly, SameSite cookies; native session tokens use Expo SecureStore. Sessions expire and are revoked when an account is disabled or a password is reset.
- Registration checks the official matricule/email pair. Verification and recovery codes expire, have attempt limits and can be consumed only once. Staff invitations are issued by an administrator and require email verification before the owner chooses a password.
- Server-side roles and course assignments protect all operations. Students receive only their own published marks, final results and positions. Changing the client interface cannot grant API access.
- Teachers can enter partial drafts, resume saved work and submit a complete assessment list. Empty, out-of-range and conflicting updates are rejected.
- Results officers review submissions, return them with a reason, validate and publish marks. Publication creates private in-app notifications and queues an email notice.
- Submitted marks require a single-use, mark-specific, teacher-specific administrator grant before a teacher can correct them. Grants expire after 24 hours. Officers can correct directly; all changes preserve the previous value and invalidate affected final results and rankings.
- Final calculations use configurable assessment weights, course credits and the complete enrolled batch. Missing required marks block calculation. Finals require validation before publication. Competition ranking gives tied averages shared positions, for example 1, 1, 3. Students see only their own published position.
- Administrators import real student records from CSV, manage account access, edit enrolment and course assignments, and consult read-only audit records. Accounts are never deleted. Changes and their audit entries are committed atomically.
- Students download a private PDF statement containing only their published results and can report suspected mark errors. Officers respond to those enquiries; the student receives the response in notifications.
- Records persist in SQLite on this computer. The MongoDB adapter uses transactions and requires a replica set or Atlas.

## Try the complete workflow

1. Sign in as Teacher. Open Software engineering → CA 2. Enter marks for the four enrolled students, save drafts and submit the list.
2. Sign out. Sign in as Results Officer, open the submitted assessment, review it, validate it, then confirm publication.
3. Sign in as Amina. The published CA 2 and its notification are now visible. Daniel can see only his own mark.
4. As Teacher, select a submitted or published mark, give a reason and request correction permission.
5. As Administrator, open Correction authorisations and grant the request. As Teacher, use the grant to correct that mark; it must be reviewed and published again.
6. As Officer, calculate final marks using weights totalling 100%, validate and publish the finals, calculate batch positions and publish them. The seed batch contains four enrolled students; the live app uses that actual count, not the reference screenshot’s 84.

The initial example weights are CA 1 **30%**, CA 2 **0%**, normal session **70%**. The institution must confirm its official formula, ranking precision and academic rules before real publication. Zero-weight assessments are not required by the formula. Enrolment status and account access are independent.

## Local email inbox

Local mode does **not send real email**. Verification responses show a clearly labelled development code on the verification page. Administrators can also open the Development email inbox. Messages persist in the local database. Production configuration never returns development codes.

For real email, copy `server/.env.example` to `server/.env` and configure `EMAIL_MODE=smtp`, SMTP host/port/credentials and `EMAIL_FROM`. SMTP and cloud services have not been connected or tested against an institutional account.

## CSV student import

Administrator → Student accounts → Import official student CSV. A web file picker and a paste field are provided. Required headers are `matricule,name,email`; optional headers are `programme,level,batch,courseIds`. Separate multiple course codes with semicolons. Quoted commas, escaped quotes, BOM and CRLF are supported. A failed record rolls back the entire import.

```csv
matricule,name,email,programme,level,batch,courseIds
ISJ26-SE-0190,Example Student,example.student@institutsaintjean.org,Software engineering,3,SE-L3,INP3286;INP3224
```

Adding an institutional record does not create a shared password. The student completes registration and email verification. For staff, use the Staff tab → Add and choose the assigned role. Invited staff select Activate staff invitation on the sign-in page.

## Storage and backups

Local records live in `server/data/results.sqlite`. The local authentication secret is generated in `server/data/auth-secret`. These directories, environment files and backups are excluded from Git. Do not delete them to restart the app; doing so discards records or verification state.

The API writes a backup at startup and once per UTC day while it remains running. Backups are private JSON snapshots in `server/backups`; expired sessions and verification grants are omitted. Backups are not automatically deleted.

```powershell
npm.cmd run backup
```

Restore into an **empty database only**, from the server directory:

```powershell
cd server
node --env-file-if-exists=.env src/restore.mjs backups/your-backup.json
```

Restore refuses to overwrite existing records. Users sign in again after restoration. Backups contain confidential institutional records and password hashes and must remain in protected storage.

## Android and other devices

For an Android emulator, the API defaults to `http://10.0.2.2:4000/api`. For a physical phone on the same network, set `EXPO_PUBLIC_API_URL` in the app environment to your computer’s LAN address and set `HOST=0.0.0.0` in `server/.env`, then restart both services. Use a compatible Expo Go version. PDF download/sharing and SecureStore are wired for native platforms but have not been tested on a physical device.

`eas.json` includes an internal APK profile and a production Android app-bundle profile. Building with EAS requires your Expo account and a reachable API URL. No APK has been built or store submission performed.

## MongoDB and hosting

Local SQLite is the selected working mode. To use MongoDB, set `DATABASE=mongodb` and `MONGODB_URI` in `server/.env`. The adapter needs multi-document transactions, so use a replica set or Atlas. MongoDB connectivity has not been exercised against a running instance here.

Docker files are provided:

```powershell
docker compose up --build -d
docker compose exec api node src/seed-cli.mjs
# Optional local MongoDB replica set:
docker compose -f compose.yaml -f compose.mongo.yaml up --build -d
```

The Docker deployment configuration has not been run here. The API is bound to localhost on the host by default. For real hosting, configure HTTPS, the allowed frontend origin, production SMTP, MongoDB, a 32+ character `AUTH_SECRET`, protected backups and the official academic rules. Production startup refuses the development database or test-email mode. Use `server/src/bootstrap-admin.mjs` with `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_NAME` and `BOOTSTRAP_ADMIN_PASSWORD` to create the first administrator in an empty production database; remove the bootstrap password afterwards. Fictional seeding is disabled in production. Nothing has been published to a public server.

## Checks and project structure

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:api
npx.cmd expo export --platform web
```

Tests cover privacy, ownership, role and assignment checks, batch publication, score validation, atomic rollback, conflicting writes, correction authorisations, expiry and reuse, verification/recovery, disabled sessions, staff invitations, ranking ties, SQLite persistence, immutable audit history, HTTP cookies/CORS/CSRF, PDF responses and CSV parsing.

- `App.tsx`: defaults to the connected application.
- `src/ConnectedApp.tsx`: session lifecycle, authentication and app shell.
- `src/LiveWorkspace.tsx`: connected student, teacher, officer and administrator screens.
- `src/LandingPage.tsx`: the supplied photographic landing-page design.
- `src/api.ts`: typed API client, SecureStore sessions and PDF download/sharing.
- `server/src/`: API routes, business rules, persistent adapters, email and backup services.
- `DemoApp.tsx`, `src/ReferenceScreens.tsx`, `src/StaffScreens.tsx`: original design-comparison fixtures. Development URLs `?screen=1` through `?screen=24` open these fixtures; they do not operate on the database. The default URL uses the real API.

TypeScript, frontend/domain tests, backend integration tests and the production web export have been exercised. Browser pixel-level inspection was unavailable because computer-use approval timed out. The photo and logo were inspected directly. The app is ready for local testing with fictional data; institutional records, production infrastructure and final academic approval remain separate setup steps.
