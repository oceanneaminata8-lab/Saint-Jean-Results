---
name: run-saint-jean-results
description: Run, start, test or smoke-test the Saint Jean Results app (Node/Express API + MongoDB, Expo React Native frontend). Use to verify sign-up/login/API changes end to end without touching the real database.
---

# Run Saint-Jean-Results

Paths are relative to the repo root. Windows + Git Bash/PowerShell, Node >= 24. Verified on Windows 11 only.

## Agent path: API driver (isolated, ~8 s)
Starts the real Express app on a throwaway in-memory MongoDB replica set (seeded with fictional data), then runs the student sign-up flow over HTTP: admin adds a record, wrong name refused, name + matricule + email gets a code, verify, activate, login, email saved on the record.

```bash
node .claude/skills/run-saint-jean-results/driver.mjs          # prints PASS/FAIL lines, exit code 1 on failure
node .claude/skills/run-saint-jean-results/driver.mjs --serve  # then leave the seeded API on http://127.0.0.1:4100/api
```
Seed accounts (with `--serve`): `admin@saintjeaningenieur.org` / `Admin123!`, `amina.ndi@saintjeaningenieur.org` / `Student123!`. In this mode `POST /auth/register` returns `developmentCode`, so no mailbox is needed. Stop it by killing the node process listening on 4100 (`netstat -ano | grep :4100`, `taskkill //PID <pid> //F`).

Extend the driver by adding `call(method, path, body, token)` + `check(label, ok)` lines; it already holds an admin token.

## Tests
```bash
npm --prefix backend test      # ~70 s, also uses mongodb-memory-server
npm --prefix frontend test     # node --experimental-strip-types, <1 s
npm --prefix frontend run typecheck
```

## Human path (real app)
`npm run install:all`, then `npm run dev` from the root: checks the local MongoDB (replica set `rs0`, port 27017; falls back to Docker only if unreachable), seeds if empty, starts the API on :4000 and Expo on :8081 for Expo Go on a phone. Real email needs `backend/.env` (`EMAIL_MODE=smtp`, `SMTP_*`). Not drivable headless; I did not launch the Expo UI.

## Gotchas
- The developer's real API (:4000), Expo (:8081) and MongoDB (:27017) are often already running. The driver deliberately avoids all three; never point tests at `backend/.env`'s database.
- `backend/.env` must not start with a UTF-8 BOM, or its first key (`MONGODB_URI`) is ignored and the app falls back to port 27018 / Docker.
- Student records have no email. Registration needs `{ email, matricule, name }`; name matching ignores case, accents and word order. Admin import takes `{ matricule, name, intake }`.
- The driver lives in `.claude/skills/`, so it loads backend modules by absolute path via `createRequire(backend/package.json)`.

## Troubleshooting
- `npm run dev` tries Docker: MongoDB on 27017 is down or `MONGODB_URI` isn't loaded (see BOM above). `scripts/setup-local-mongodb.ps1` (run as admin, with the full path) installs the local service.
- `npm run dev` inside `backend/`: there is no `dev` script there; run it from the root.
