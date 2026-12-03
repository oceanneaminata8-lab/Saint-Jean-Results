# Session state (auto-saved — last known reality)

_Updated: 2026-12-03 19:04:09_  ·  branch: `spec-restructure`

## Uncommitted changes
```
D  .env.example
MM .gitignore
D  App.tsx
D  DemoApp.tsx
MM README.md
R  server/.dockerignore -> backend/.dockerignore
AM backend/.env.example
R  server/Dockerfile -> backend/Dockerfile
RM server/package-lock.json -> backend/package-lock.json
AM backend/package.json
R  assets/saint-jean-logo.png -> backend/public/saint-jean-logo.png
AM backend/src/application/academic/academic.service.mjs
AM backend/src/application/academic/courses.service.mjs
A  backend/src/application/communication/enquiries.service.mjs
AM backend/src/application/identity/auth.service.mjs
AM backend/src/application/identity/users.service.mjs
A  backend/src/application/marks/authorisations.service.mjs
A  backend/src/application/marks/marks.service.mjs
AM backend/src/application/results/ranking.service.mjs
AM backend/src/application/results/results.service.mjs
AM backend/src/application/shared.mjs
AM backend/src/application/students/students.service.mjs
AM backend/src/config/env.mjs
A  backend/src/container.mjs
A  backend/src/domain/academic/academicYear.mjs
A  backend/src/domain/academic/course.mjs
A  backend/src/domain/authorisations/authorisation.mjs
A  backend/src/domain/identity/account.mjs
AM backend/src/domain/identity/roles.mjs
A  backend/src/domain/identity/verification.mjs
A  backend/src/domain/marks/mark.mjs
A  backend/src/domain/ranking/competitionRanking.mjs
AM backend/src/domain/results/finalMark.mjs
AM backend/src/domain/students/student.mjs
AM backend/src/infrastructure/backup/backup.mjs
AM backend/src/infrastructure/database/connection.mjs
AM backend/src/infrastructure/database/repositories/academic.repositories.mjs
A  backend/src/infrastructure/database/repositories/audit.repository.mjs
A  backend/src/infrastructure/database/repositories/base.repository.mjs
A  backend/src/infrastructure/database/repositories/communication.repositories.mjs
A  backend/src/infrastructure/database/repositories/identity.repositories.mjs
AM backend/src/infrastructure/database/repositories/index.mjs
A  backend/src/infrastructure/database/repositories/marks.repositories.mjs
AM backend/src/infrastructure/database/repositories/results.repository.mjs
A  backend/src/infrastructure/database/repositories/students.repository.mjs
AM backend/src/infrastructure/database/schema/academic.schema.mjs
A  backend/src/infrastructure/database/schema/audit.schema.mjs
AM backend/src/infrastructure/database/schema/communication.schema.mjs
A  backend/src/infrastructure/database/schema/identity.schema.mjs
AM backend/src/infrastructure/database/schema/index.mjs
A  backend/src/infrastructure/database/schema/marks.schema.mjs
AM backend/src/infrastructure/database/schema/results.schema.mjs
AM backend/src/infrastructure/database/schema/students.schema.mjs
AM backend/src/infrastructure/database/schema/types.mjs
AM backend/src/infrastructure/mail/mailer.mjs
AM backend/src/infrastructure/pdf/statement.mjs
A  backend/src/infrastructure/security/crypto.mjs
A  backend/src/infrastructure/security/jwt.mjs
A  backend/src/interfaces/cli/backup.mjs
A  backend/src/interfaces/cli/bootstrap-admin.mjs
AM backend/src/interfaces/cli/open.mjs
A  backend/src/interfaces/cli/restore.mjs
AM backend/src/interfaces/cli/seed.mjs
A  backend/src/interfaces/cli/wait-db.mjs
AM backend/src/interfaces/http/app.mjs
A  backend/src/interfaces/http/middleware/authenticate.mjs
A  backend/src/interfaces/http/middleware/authorize.mjs
AM backend/src/interfaces/http/middleware/errors.mjs
A  backend/src/interfaces/http/middleware/validate.mjs
AM backend/src/interfaces/http/routes/academic.routes.mjs
A  backend/src/interfaces/http/routes/communication.routes.mjs
AM backend/src/interfaces/http/routes/identity.routes.mjs
A  backend/src/interfaces/http/routes/marks.routes.mjs
AM backend/src/interfaces/http/routes/results.routes.mjs
AM backend/src/interfaces/http/routes/students.routes.mjs
AM backend/src/main.mjs
A  backend/src/shared/errors.mjs
AM backend/src/shared/validation.mjs
AM backend/tests/auth.test.mjs
AM backend/tests/backup.test.mjs
A  backend/tests/domain.test.mjs
AM backend/tests/helpers.mjs
AM backend/tests/workflow.test.mjs
D  compose.mongo.yaml
MM compose.yaml
A  frontend/.env.example
A  frontend/App.tsx
R  app.json -> frontend/app.json
R  server/public/saint-jean-logo.png -> frontend/assets/saint-jean-logo.png
R  assets/study-office-background.png -> frontend/assets/study-office-background.png
R  eas.json -> frontend/eas.json
R  index.ts -> frontend/index.ts
RM package-lock.json -> frontend/package-lock.json
AM frontend/package.json
AM frontend/src/app/navigation/RoleTabs.tsx
AM frontend/src/app/navigation/RootNavigator.tsx
AM frontend/src/app/navigation/types.ts
A  frontend/src/core/academic/AcademicContext.tsx
AM frontend/src/core/api/client.ts
AM frontend/src/core/api/endpoints.ts
AM frontend/src/core/auth/AuthContext.tsx
AM frontend/src/core/auth/tokenStorage.ts
AM frontend/src/core/hooks/useApi.ts
RM src/csv.ts -> frontend/src/domain/csv.ts
AM frontend/src/domain/marks.ts
AM frontend/src/domain/types.ts
AM frontend/src/features/admin/screens/AcademicSetupScreen.tsx
AM frontend/src/features/admin/screens/AccountsScreen.tsx
AM frontend/src/features/admin/screens/AdministrationScreen.tsx
A  frontend/src/features/admin/screens/AuditTrailScreen.tsx
A  frontend/src/features/admin/screens/DevMailboxScreen.tsx
AM frontend/src/features/auth/screens/RequestCodeScreen.tsx
AM frontend/src/features/auth/screens/SetPasswordScreen.tsx
AM frontend/src/features/auth/screens/SignInScreen.tsx
AM frontend/src/features/auth/screens/VerifyCodeScreen.tsx
AM frontend/src/features/auth/screens/WelcomeScreen.tsx
AM frontend/src/features/officer/BatchPicker.tsx
A  frontend/src/features/officer/screens/ApprovalQueueScreen.tsx
A  frontend/src/features/officer/screens/FinalMarksScreen.tsx
A  frontend/src/features/officer/screens/PublishPositionScreen.tsx
A  frontend/src/features/officer/screens/PublishResultsScreen.tsx
A  frontend/src/features/officer/screens/ReviewSubmissionScreen.tsx
A  frontend/src/features/officer/screens/StudentEnquiriesScreen.tsx
A  frontend/src/features/shared/screens/AuthorisationsScreen.tsx
AM frontend/src/features/shared/screens/ChangePasswordScreen.tsx
A  frontend/src/features/shared/screens/CorrectMarkScreen.tsx
A  frontend/src/features/shared/screens/NotificationsScreen.tsx
A  frontend/src/features/shared/screens/ProfileScreen.tsx
AM frontend/src/features/student/screens/AcademicStatusScreen.tsx
AM frontend/src/features/student/screens/CourseResultsScreen.tsx
AM frontend/src/features/student/screens/FinalResultsScreen.tsx
AM frontend/src/features/student/screens/MyResultsScreen.tsx
A  frontend/src/features/student/screens/NormalSessionScreen.tsx
A  frontend/src/features/student/screens/ReportIssueScreen.tsx
A  frontend/src/features/student/screens/StudentHomeScreen.tsx
A  frontend/src/features/student/useStudentSemester.ts
AM frontend/src/features/teacher/screens/AssignedCoursesScreen.tsx
A  frontend/src/features/teacher/screens/EnterMarksScreen.tsx
A  frontend/src/ui/CodeInput.tsx
A  frontend/src/ui/PeriodPicker.tsx
A  frontend/src/ui/Screen.tsx
A  frontend/src/ui/theme.ts
AM frontend/src/ui/ui.tsx
RM tests/csv.test.mjs -> frontend/tests/csv.test.mjs
AM frontend/tests/domain.test.mjs
R  tsconfig.json -> frontend/tsconfig.json
M  package.json
MM scripts/dev.mjs
D  server/.env.example
D  server/package.json
D  server/src/app.mjs
D  server/src/backup-lib.mjs
D  server/src/backup.mjs
D  server/src/bootstrap-admin.mjs
D  server/src/config.mjs
D  server/src/index.mjs
D  server/src/mail.mjs
D  server/src/restore.mjs
D  server/src/security.mjs
D  server/src/seed-cli.mjs
D  server/src/seed.mjs
D  server/src/service.mjs
D  server/src/store.mjs
D  server/tests/backup.test.mjs
D  server/tests/http.test.mjs
D  server/tests/invitations.test.mjs
D  server/tests/workflow.test.mjs
D  src/ConnectedApp.tsx
D  src/LandingPage.tsx
D  src/LiveWorkspace.tsx
D  src/ReferenceScreens.tsx
D  src/StaffScreens.tsx
D  src/api.ts
D  src/components/ui.tsx
D  src/domain.ts
D  tests/domain.test.mjs
?? .anchor/
?? .claude/
?? .cto-toolkit/
?? backend/src/application/academic/course-admin.service.mjs
?? backend/src/application/academic/curriculum.service.mjs
?? backend/src/application/results/attestations.service.mjs
?? backend/src/domain/academic/curriculum.mjs
?? backend/src/domain/results/attestation.mjs
?? backend/src/infrastructure/database/curriculum/
?? backend/src/infrastructure/database/schema/attestations.schema.mjs
?? backend/src/infrastructure/pdf/documents.mjs
?? backend/src/interfaces/cli/development-seed.mjs
?? backend/src/interfaces/cli/init-replica-set.mjs
?? backend/src/interfaces/cli/mail-test.mjs
?? backend/tests/administration.test.mjs
?? backend/tests/mail.test.mjs
?? frontend/src/core/auth/suggestPassword.ts
?? frontend/src/core/hooks/useEmailMode.ts
?? frontend/src/domain/curriculum.ts
?? frontend/src/domain/password.ts
?? frontend/src/features/auth/landing/
?? frontend/src/features/courses/
?? frontend/src/features/officer/screens/AttestationsScreen.tsx
?? frontend/src/features/shared/screens/ProgrammeScreen.tsx
?? frontend/src/ui/GlassIcon.tsx
?? frontend/src/ui/auth/
?? frontend/tests/curriculum.test.mjs
?? frontend/tests/password.test.mjs
?? package-lock.json
?? scripts/setup-local-mongodb.ps1
```

Diff stat:
```
 .../features/admin/screens/AcademicSetupScreen.tsx | 149 ++-----
 .../src/features/admin/screens/AccountsScreen.tsx  |  92 ++++-
 .../admin/screens/AdministrationScreen.tsx         |   4 +-
 .../features/auth/screens/RequestCodeScreen.tsx    | 147 +++++--
 .../features/auth/screens/SetPasswordScreen.tsx    | 144 +++++--
 .../src/features/auth/screens/SignInScreen.tsx     | 235 ++++++++---
 .../src/features/auth/screens/VerifyCodeScreen.tsx |  98 +++--
 .../src/features/auth/screens/WelcomeScreen.tsx    | 432 ++++++++++++++++-----
 frontend/src/features/officer/BatchPicker.tsx      |  20 +-
 .../shared/screens/ChangePasswordScreen.tsx        |  27 +-
 .../student/screens/AcademicStatusScreen.tsx       |  40 +-
 .../student/screens/CourseResultsScreen.tsx        |   2 +-
 .../student/screens/FinalResultsScreen.tsx         |  30 +-
 .../features/student/screens/MyResultsScreen.tsx   |  52 ++-
 .../teacher/screens/AssignedCoursesScreen.tsx      |   2 +-
 frontend/src/ui/ui.tsx                             |   7 +-
 frontend/tests/csv.test.mjs                        |  20 +-
 frontend/tests/domain.test.mjs                     |   8 +
 scripts/dev.mjs                                    |  59 ++-
 77 files changed, 2766 insertions(+), 749 deletions(-)
```

## Recent commits
```
cfbb8eb Initial commit: Saint Jean Results app
```

## Resume
Read `memory/HANDOFF.md` for intent/next-step, then reconcile against the diff above. If HANDOFF.md is older than this checkpoint, trust the diff.
