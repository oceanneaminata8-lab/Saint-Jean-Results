# Saint Jean Results

Results publishing system for Institut Universitaire Saint Jean, built from the
Technical Requirements Specification (TRS) of the INP3286 project:

| Tier (TRS Table 6) | Folder | Technology |
| --- | --- | --- |
| Presentation | [`frontend/`](frontend/) | React Native (Expo), TypeScript, React Navigation |
| Application | [`backend/`](backend/) | Node.js REST API (Express), JWT, RBAC |
| Data | MongoDB | Replica set (transactions), `$jsonSchema` validators, indexes |

```
Saint-Jean-Results/
├── backend/                 Node.js REST API — Domain-Driven Design
├── frontend/                React Native mobile app (Android first)
├── compose.yaml             MongoDB replica set (+ optional API container)
├── scripts/dev.mjs          one command: MongoDB → seed → API → Expo
└── package.json             orchestration scripts
```

## Run locally

Requires **Node.js 24.14+** and **Docker Desktop**. On Windows PowerShell use `npm.cmd`.

```powershell
npm.cmd run install:all     # installs backend and frontend
npm.cmd run dev             # MongoDB (Docker) → seed if empty → API → Expo
```

Expo shows a QR code: scan it with **Expo Go** on an Android phone on the same Wi-Fi.
The dev script detects your PC's LAN address and passes it to the app
(`EXPO_PUBLIC_API_URL`). Press `a` for an Android emulator or `w` for a web preview.
If the phone cannot connect, allow Node.js through the Windows firewall on port 4000.

MongoDB runs in Docker on **127.0.0.1:27018** (27018 avoids clashing with a locally
installed MongoDB service on 27017). Separate commands:

```powershell
npm.cmd run db:up           # start MongoDB only
npm.cmd run seed            # fictional data, only into an empty database
npm.cmd run backend         # API on http://127.0.0.1:4000
npm.cmd run frontend        # Expo
npm.cmd test                # backend + frontend
```

The first backend test run downloads a MongoDB test server (about 880 MB on Windows). To use the installed one instead:

```powershell
$env:MONGOMS_SYSTEM_BINARY = "C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe"
$env:MONGOMS_SYSTEM_BINARY_VERSION_CHECK = "false"
```

### A resilient database connection

- The API retries the first connection with exponential backoff, keeps heartbeats every 5 s,
  retries reads and writes, and answers **503 `DATABASE_UNAVAILABLE`** (with `Retry-After`)
  instead of crashing while MongoDB is unreachable. The app retries GET requests on 503.
- `GET /api/health` reports the connection state (`database.connected`, last heartbeat).
- `npm.cmd run dev` supervises the API and restarts it if it exits; the Docker database has `restart: always`.
- To use the **MongoDB service installed on Windows** (port 27017) instead of Docker, run once in an
  administrator PowerShell: `powershell -ExecutionPolicy Bypass -File "<project folder>\scripts\setup-local-mongodb.ps1"` (use the full path)
  (add `-MigrateFromDocker` to copy the Docker data). It turns the service into a single-node replica set
  (transactions require one), sets it to start automatically and restart on failure, and writes
  `MONGODB_URI` into `backend/.env`.

### Fictional test accounts

| Role | Email | Password |
| --- | --- | --- |
| Student — cohort 2024, now L3 | amina.ndi@saintjeaningenieur.org | Student123! |
| Second student — cohort 2024, L3 | daniel.foba@saintjeaningenieur.org | Student123! |
| Student — cohort 2025, now L2 | brice.nkoulou@saintjeaningenieur.org | Student123! |
| Teacher (INP3286, INP3205, INP2133) | paul.meka@saintjeaningenieur.org | Teacher123! |
| Results Officer | results@saintjeaningenieur.org | Officer123! |
| Course Administrator | courses@saintjeaningenieur.org | Course123! |
| Administrator | admin@saintjeaningenieur.org | Admin123! |

Registration test: matricule **ISJ24-LP-0144**, email **sarah.etame@saintjeaningenieur.org**.
In development the verification code is shown in the app (no real email is sent). For real OTP delivery,
configure Gmail SMTP in `backend/.env`:

1. Use a Gmail or Google Workspace mailbox that is authorized to send from the address you choose.
   Enable 2-Step Verification and create an App Password; do not use your normal Google password.
2. Copy `backend/.env.example` to `backend/.env`, then set `EMAIL_MODE=smtp`,
   `EMAIL_FROM`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER` to the mailbox address,
   and `SMTP_PASSWORD` to the App Password. Keep `SMTP_SECURE=false` (STARTTLS on port 587).
3. From `backend`, run `npm run mail:test -- recipient@example.com` and confirm the message arrives.
   Then restart the backend and test account registration or password reset from the app.

The backend sends OTPs through SMTP and stops exposing development codes when SMTP mode is selected.
Provider sending limits and Gmail account eligibility apply; SMTP credentials must stay local and must
never be committed or shared in chat.

### Institutional emails and student records

- **Students**: the record holds no email. The student gives a working email when creating the account and
  proves it with a one-time code; the verified email is then saved on the record and the account.
- New student matricules follow the admission academic year: `YYYYLNNN` (for example
  `2425L001` for a student admitted in 2024–2025). The year portion must match the selected intake.
  Administrators can create an admission batch first, then add student records as students arrive; imports
  also create a missing cohort automatically.
- **Staff**: any `@saintjeaningenieur.org` address.
- The Administrator adds a student (first name, last name, matricule, year of admission) under
  *Accounts → Students → ＋ Add*, or imports a CSV (`matricule,firstName,lastName[,intake,…]`).
  The record is visible immediately, assigned to its batch, and enrolled in the courses offered to that batch.
  The student creates the account with *Create account* by entering batch year, section (Anglophone or
  Francophone), name, matricule and email. The API matches the active record by matricule and name (case, accents
  and name order ignored), checks the batch year and, once the programme has a language section, that section,
  then sends the code.
- Staff invited as **Administrators** must be assigned one or more programmes. Their student lists, student edits,
  account access changes, batches, course rosters and programme documents are restricted to those programmes.
  The original bootstrap administrator remains unrestricted until an administrator assigns it a programme scope.

- An administrator can also be limited to study levels and to batches inside their programmes (*Accounts → Staff*).
  No selection means everything. The limits apply to students, accounts, courses, mark-correction requests, student
  reports, transcripts and attestations. A limited administrator cannot change the curriculum or publish the
  programme, and can only pass their own limits on to another administrator. They see the audit entries of what they
  manage, and their own actions.

### Transcripts, discipline penalties and resits

- **Transcripts**: *Accounts → Students → Transcripts* lists the published semesters of a student and downloads the
  transcript in English or French. The signature area stays blank.
- **Discipline penalty**: recorded there per semester (0 to 20 points, with a reason). The points are printed on the
  transcript and do not change the average. The student sees the points, not the reason.
- **Resit session**: once the final results of a class are published, the Results Officer opens it in *Final marks*.
  Students resit the courses below 10/20 of the teaching units they did not validate. The teacher sees a *Resit
  session* tab with these students only. After publication of these marks, calculate, validate and publish the final
  results again, then the positions. The resit mark always replaces the Normal Session mark, higher or lower. A student marked *Absent*
  at the resit keeps the Normal Session mark.
- Who resits (courses below 10/20) and the penalty rule must still be confirmed by the institution.

- **Grade scale**: the points follow the legend printed on the transcript (D = 1.3, E = 1). The institution must confirm
  the mark bounds; E from 7/20 to below 8/20 continues the issued scale.

### Phone notifications

Students get in-app updates everywhere. Phone notifications go through the Expo push service, which receives the title
only (never a mark or a rank). They need an installed build, not Expo Go: run `eas init` in `frontend` (adds the
project id), add the Firebase (FCM) credentials with `eas credentials`, then build. Until then they stay off.

### Roles added for course management and attestations

| Action | Who |
| --- | --- |
| Create / edit / delete teaching units and courses of the programme; open, edit, delete course offerings; assign batches and teachers; weights | **Course Administrator**, Administrator (programme-scoped) |
| Make the programme available to students; publish an immutable programme snapshot for an academic year; download that year's PDF | Administrator (programme-scoped; students see published programmes) |
| Issue attestations of rank for a class after a complete semester | Results Officer, Administrator |
| Sign attestations of rank | Administrator (administrative body) |
| Download own signed attestation | Student (*Academic status*) |

A course offering with marks cannot be deleted (409). Programme changes apply to the current and
future years only. Each attestation has a reference `SJI-RA-…` and an HMAC seal; anyone can check it at
`GET /api/attestations/verify/:reference`. A later correction of the semester supersedes it until reissued.
Teachers can request permission for an individual submitted mark only in courses assigned to them. The
request is emailed to active administrators responsible for that programme; an administrator must enter
an explanation when granting or denying it. The teacher receives the decision by email. A grant permits
one correction for that mark within 24 hours.

## The programme

The official **Professional Bachelor's Degree (Licence Professionnelle)** of Saint Jean Ingénieur —
Computer Engineering · Computer Systems and Networks · option *Application Designer-Developer for
the Digital Economy*, version of 02/07/2019 — is stored as the curriculum
([`curriculum/lp-adde-2019.mjs`](backend/src/infrastructure/database/curriculum/lp-adde-2019.mjs)):
6 semesters, 25 teaching units (TU/UE, with credits), 56 courses (with coefficient and hours
CM/TD/TP/TI, and the keywords of the course descriptions). Every semester totals 30 credits.

The cohorts admitted in **2024–2025** and **2025–2026** follow it. A cohort's level follows its year
of admission, and each year it takes the two curriculum semesters of that level:

| Cohort (promotion) | 2024–2025 | 2025–2026 | 2026–2027 | 2027–2028 |
| --- | --- | --- | --- | --- |
| LP-ADDE-2024 | L1 · S1, S2 | L2 · S3, S4 | L3 · S5, S6 | graduated |
| LP-ADDE-2025 | — | L1 · S1, S2 | L2 · S3, S4 | L3 · S5, S6 |

In **Courses**, administrators choose the admission batch year, programme/class (field and language),
study level, then semester 1 or 2. The academic year follows the cohort's progression: for example,
the 2024–2025 intake is Level 1 in 2024–2025 and Level 2 in 2025–2026. The screen lists offerings
only after that class path is selected; an offering can be opened from its official curriculum,
teachers can be assigned, and students are enrolled automatically. Teachers submit evaluation
methods, procedures and weights for administrator approval. Level 1 and 2 use CA 1, CA 2 and
Normal Session; new Level 3 offerings use one Medians and one Normal Session assessment, with no
preset weights until approval. Existing Level 3 offerings with CA records retain their original
labels and marks; they are not automatically migrated.
Final calculation is blocked until each offering has a complete, approved plan. Students see
published results across their enrolled levels, grouped by batch and academic level; profile photos
are available on the administrator's scoped student and staff lists.
The optional whole-year initializer is clearly marked because it creates offerings for every level,
semester and batch in the programme, not only the selected class. Administrators
open student rosters by admission batch, then narrow by the programme's Anglophone or Francophone
class, academic year and field.
Set a programme's language class in *Academic setup*; unassigned programmes remain clearly marked until
configured. Student matricules can be edited with intake-year validation. A registered student's email
remains tied to its verified login identity; unregistered student records can have their email updated.
Changing an offering's batch roster synchronizes enrolment, and a batch with recorded marks cannot be
removed from that course.

In *Academic setup*, publish a programme snapshot for the selected academic year. Each publication
captures programme metadata and curriculum as an immutable revision; later edits do not change older
snapshots. Students and staff can select and download available year-specific programme PDFs in the
**Programme** tab. The visual programme-PDF and transcript layouts will be updated to match the
institutional reference documents when supplied.

To apply the official 02/07/2019 curriculum to an existing database, run
`npm run sync:curriculum` from `backend`. The command creates a backup first, updates the programme
and its teaching-unit/course catalogue, then aligns matching offerings in the current and future
academic years. Offerings whose level, semester or teaching unit differ from the official
curriculum are not moved; they are listed under `needsReview` for an administrator to reopen. It is safe to rerun: teacher assignments, batches, assessments, marks, enrolments,
custom curriculum entries, publication settings and past-year offerings are preserved.

Final results follow LMD rules: a course mark combines its assessments with the approved weights;
a **TU average** weights its courses by **coefficient**; the **semester average** weights the TUs by
**credits**; a TU is validated, and its credits earned, at **10/20**. The pass mark and the
absence of compensation between TUs must be confirmed by the institution.

Points to check in the source document (the teaching grid was used as the reference):
INP1052 and INP1062 printed row totals (180 h, 150 h) differ from the sum of their hours (150 h,
135 h); INP1092 is "Logic for Computer Science" in the grid but "Boolean Algebra" in the descriptions;
STP2033/STP2031 and INP3235/INP3236 have different codes in the grid and the descriptions; STP2025
(120 h TI) is not counted in the S5 total; LP321 "Java EE and .NET Technology" has no .NET course
(INP3256 .NET is in S5); TU titles of LP213–LP214 and LP315 differ between the grid and the descriptions.

## Backend — Domain-Driven Design

```
backend/src/
├── domain/                 Pure business rules (no database, no HTTP)
│   ├── identity/           roles + RBAC matrix (Table 5), account, verification codes
│   ├── academic/           academic year → semesters, programme curriculum & cohorts, course → assessments
│   ├── students/           student record, enrolment & status visibility (FR12)
│   ├── marks/              Mark aggregate and state machine (Fig. 8, Appendix A2)
│   ├── authorisations/     mark-modification authorisation (FR17)
│   ├── results/            final mark calculation, TU averages and credits (FR11)
│   └── ranking/            competition ranking 1, 1, 3 (FR13)
├── application/            Use cases per bounded context (orchestrate domain + repositories)
│   ├── identity/           auth.service (UC1, UC2, FR3), users.service (FR4)
│   ├── academic/           academic.service (FR5), courses.service (FR6)
│   ├── students/           records, CSV import, the student's own results
│   ├── marks/              marks.service (UC7, UC10, FR14), authorisations.service
│   ├── results/            results.service (FR11), ranking.service (FR13)
│   └── communication/      enquiries
├── infrastructure/
│   ├── database/
│   │   ├── schema/         one file per bounded context: validators + indexes
│   │   ├── repositories/   one repository per collection
│   │   ├── connection.mjs  MongoClient + withTransaction (NFR5)
│   │   └── curriculum/         the official programme data (lp-adde-2019.mjs)
│   ├── security/           scrypt hashing, tokens, JWT
│   ├── mail/               SMTP / development outbox worker
│   ├── pdf/                student statement
│   └── backup/             JSON backup / restore
├── interfaces/
│   ├── http/               Express app, middleware (authenticate, authorize, validate), routes
│   └── cli/                development seed, backup, restore, bootstrap-admin, wait-db
├── config/env.mjs
├── container.mjs           composition root (context + repositories)
└── main.mjs                server entry point
```

The dependency rule points inwards: `interfaces → application → domain`, and
`application → infrastructure` only through repositories. Domain rules have their
own unit tests (`backend/tests/domain.test.mjs`) that run without a database.

### Security model

- **JWT** access tokens (15 min) + rotating refresh tokens (30 days, stored hashed).
  Each request reloads the account, so disabling it, resetting or changing the
  password revokes access immediately (`tokenVersion`, FR4).
- **RBAC** in one table ([`domain/identity/roles.mjs`](backend/src/domain/identity/roles.mjs)) enforced by `authorize()` (Table 5).
- Students' identity always comes from the token, never from the request (Fig. 7).
- Input validation everywhere; request bodies/queries with `$` or `.` keys are rejected (NoSQL injection, NFR3).
- Passwords: salted scrypt. Rate-limited login and verification. HTTPS enforced in production.

### REST API (TRS Table 15)

| Method | Endpoint | Role |
| --- | --- | --- |
| POST | `/api/auth/register` · `/verify` · `/activate` · `/login` · `/refresh` · `/logout` · `/forgot-password` · `/invitation` | Public |
| GET | `/api/students/me/results?year=&semester=` · `/me/status` · `/me/position` · `/me/statement.pdf` | Student |
| GET | `/api/marks/sheet?courseId=&assessmentId=` · `/api/marks?status=` | Teacher (assigned) · Officer |
| POST | `/api/marks` · `/api/marks/submit` | Teacher (assigned course) |
| PATCH | `/api/marks/:id` | Officer; Teacher only with an authorisation |
| PATCH | `/api/marks/validate` · `/return` · `/publish` | Results Officer |
| POST | `/api/marks/:id/modification-requests` | Teacher |
| GET / PATCH | `/api/modification-authorisations[/:id]` | Administrator (Teacher: own) |
| POST | `/api/results/compute` · `/validate` · `/publish` · `/resits` · `/api/rankings/compute` · `/publish` | Results Officer |
| GET / POST / PATCH | `/api/years` · `/semesters` · `/programs` · `/batches` · `/courses` · `/students` · `/students/import` | Administrator (student/programme access is scoped; no DELETE) |
| PATCH | `/api/users/:id/disable` · `/enable` · `/users/:id/programs` | Administrator |
| GET | `/api/audit-logs` | Administrator |
| POST / PATCH / DELETE | `/api/programs/:id/teaching-units` · `/api/teaching-units/:id[/courses[/:code]]` · `/api/courses[/:id]` · `/api/programs/:id/offerings` | Course Administrator, Administrator |
| GET | `/api/teachers` | Course Administrator, Administrator |
| PATCH · GET / POST | `/api/programs/:id/publication` · `/api/programs/:id/language` · `/api/programs/:id/programme.pdf` · `/api/programs/:id/versions` | Administrator · signed-in users |
| GET | `/api/programme-versions/:id` · `/api/programme-versions/:id/programme.pdf` | Signed-in users (programme access checked) |
| GET / POST / PATCH | `/api/attestations` · `/issue` · `/sign` · `/:id/pdf` · `/api/students/me/attestations` | Officer / Administrator (sign) · Student (own) |
| GET | `/api/attestations/verify/:reference` | Public |
| GET | `/api/students/:id/transcripts` · `/:id/transcript.pdf?semester=` | Administrator (within their scope) |
| POST | `/api/me/push-token` | Signed-in users |

## MongoDB data model

Defined in [`backend/src/infrastructure/database/schema/`](backend/src/infrastructure/database/schema/).
Every collection has a strict `$jsonSchema` validator (with a description per field)
and the indexes of TRS Table 14. Every document has a string `_id`, `createdAt` and
`updatedAt` (set by the repositories). References are `…Id` fields holding the
target `_id`.

| Context | Collection | Key fields | Indexes / constraints |
| --- | --- | --- | --- |
| Identity | `users` | email, passwordHash, role, status, studentId, managedProgramIds[], tokenVersion | unique email; unique studentId; never deleted |
| | `verificationChallenges` | email, purpose, codeHash, attempts, expiresAt | TTL purge |
| | `refreshTokens` | _id = hash, userId, tokenVersion | TTL expiry |
| | `rateLimits` | count, resetAt | TTL |
| Academic | `academicYears` | label `2026–2027`, startDate, endDate, current | unique label |
| | `semesters` | yearId, number 1–2, current | unique (yearId, number) |
| | `programs` | status DRAFT / PUBLISHED, publishedAt, language class, code, name, degree, track, field, major, specialization, option, version, durationYears, intakes[] | unique code, name |
| | `programmeVersions` | programId, academicYearId, yearLabel, revision, programSnapshot, semesters, current, publishedAt, publishedBy | unique (programId, academicYearId, revision); historical revisions retained |
| | `teachingUnits` | programId, code, title, credits, curriculumSemester (S1–S6), level, courses[{code, title, coefficient, hours, keywords}] | unique (programId, code) |
| | `batches` (cohorts) | label `LP-ADDE-2024`, programId, yearId = year of admission | unique label; unique (programId, yearId) |
| | `courses` (offerings) | _id `INP3286-2026`, code, title, coefficient, hours, maxScore, semesterId, level, curriculumSemester, teachingUnit{id, code, title, credits}, batchIds[], teacherIds[] | unique (code, semesterId) |
| | `assessments` | courseId, type CA / NORMAL_SESSION, label, weight | weights per course = 100 % |
| Students | `students` | matricule, email (set at registration), firstName, lastName, joinedYearId, programId, batchId, enrolmentStatus, statusPublication, courseIds[] | unique matricule; unique email when set |
| Marks | `marks` | studentId, courseId, assessmentId, semesterId, score, status, version | unique (student, course, assessment); index (studentId, academicYearId, semesterId, status) |
| | `markModificationAuthorisations` | markId, requestedBy, decision, expiresAt, used, active | one active per mark (partial unique) |
| Results | `finalResults` | _id = studentId:semesterId, teachingUnits[{average, validated, creditsEarned}], finalAverage, creditsEarned/creditsTotal, inputs[], status, position, rankingStatus | index (semesterId, batchId, finalAverage) |
| | `rankAttestations` | reference, studentId, semesterId, batchId, finalResultId, snapshot{position, total, average, credits…}, status PENDING_SIGNATURE / SIGNED / SUPERSEDED, signature, signedBy, signatoryTitle | unique reference; one current per (student, semester) |
| Audit | `auditLogs` | userId, role, action, resourceId, oldValue, newValue, timestamp | append-only (repository has no update/delete) |
| Communication | `notifications` · `enquiries` · `mailOutbox` | | |

Every write of a use case (for example a mark change and its audit entry) runs
in one MongoDB transaction (NFR5). Marks use optimistic concurrency (`version`).

## Frontend — React Native

```
frontend/
├── App.tsx                 providers + navigation
└── src/
    ├── app/navigation/     root stack, role bottom tabs, route types
    ├── core/               api client (JWT + refresh), endpoints, session, academic period, data hooks
    ├── domain/             API types, mark rules, CSV parser
    ├── ui/                 design system (cards, fields, buttons, screen layout)
    └── features/
        ├── auth/           welcome, sign in, register / reset / invitation, code, password
        ├── student/        home, CA results, course detail, normal session, final, status & position, report issue
        ├── teacher/        assigned courses, mark entry
        ├── officer/        approval queue, review, publish, final marks, batch positions, enquiries
        ├── admin/          overview, accounts, academic setup, audit trail, development inbox
        └── shared/         profile, change password, notifications, correct mark, authorisations
```

The refresh token is stored in the Android keystore (`expo-secure-store`).

## Storage, backups, production

- Daily backups at start-up and every day into `backend/backups` (`npm.cmd run backup`).
  Restore into an **empty** database only: `npm.cmd --prefix backend run restore -- backups/file.json`.
- Production: `NODE_ENV=production`, MongoDB Atlas or a replica set, SMTP, `AUTH_SECRET` (32+ chars),
  HTTPS reverse proxy (`TRUST_PROXY_HOPS`). Create the first administrator with
  `npm.cmd --prefix backend run bootstrap-admin` (see `backend/.env.example`). Fictional seeding is refused in production.
- Android builds: `frontend/eas.json` (internal APK and Play Store bundle profiles). Not built or published yet.
- The final-mark weights (CA 1 30 %, CA 2 0 %, Normal session 70 %) are examples; the institution must confirm its official formula.
