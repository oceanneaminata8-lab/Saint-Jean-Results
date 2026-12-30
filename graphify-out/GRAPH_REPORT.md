# Graph Report - Saint-Jean-Results  (2026-12-05)

## Corpus Check
- 191 files · ~137,861 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 5, .jsonl 3, .example 2)

## Summary
- 1228 nodes · 4241 edges · 54 communities (46 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 55 edges (avg confidence: 0.84)
- Token cost: 81,329 input · 0 output

## Community Hubs (Navigation)
- Frontend Screens & Navigation
- Backend Dependencies
- MongoDB Schemas
- Frontend Marks Logic
- Course Administration
- Marks & Authorisations
- Product Spec Concepts
- Email Setup Session Notes
- Auth Service
- Students Service
- Docker Compose Config
- Enquiries & Attestations
- Results Computation
- Config & Backup
- Landing Page Art
- Academic Repositories
- Sign-In UI
- Account Request Flow
- Frontend UI Dependencies
- Users & Accounts
- Frontend API Client
- Audit & Read Repos
- Password Rules
- Root Package Scripts
- Identity Repositories
- Integration Tests
- Frontend Core Dependencies
- Official Curriculum Sync
- MongoDB Connection
- Mailer
- Expo App Config
- Academic Service
- Marks Repositories
- Results Repository
- Development Seed
- Communication Repos
- App Bootstrap
- Dev Stack Script
- Curriculum & LMD Docs
- Base Repository
- Set Password UI
- Student Repository
- Frontend Scripts
- Backend Logo Image
- Course Repository
- User Repository
- Frontend Logo Image
- Study Background Image
- PDF Download
- Code Input & Theme
- TS Config
- Auth State
- Academic State

## God Nodes (most connected - your core abstractions)
1. `requireThat()` - 104 edges
2. `Info()` - 62 edges
3. `audit()` - 61 edges
4. `Screen()` - 61 edges
5. `Body()` - 61 edges
6. `identifier()` - 57 edges
7. `Card()` - 55 edges
8. `Heading()` - 55 edges
9. `react` - 53 edges
10. `Button()` - 51 edges

## Surprising Connections (you probably didn't know these)
- `Sender Domain Mismatch (results.com vs saintjeaningenieur.org)` --conceptually_related_to--> `Institutional email and matricule rules`  [INFERRED]
  .claude/chat-exports/2026-12-05-043035.txt → README.md
- `Official Curriculum Sync Work In Progress` --conceptually_related_to--> `sync:curriculum command`  [INFERRED]
  .anchor/session-state.md → README.md
- `Admin Student Management by Level and Batch` --conceptually_related_to--> `Programme-scoped administrators`  [INFERRED]
  .claude/CLAUDE.md → README.md
- `Transcript Layout with Admin Digital Signature` --conceptually_related_to--> `Attestations of rank (HMAC sealed, signed)`  [INFERRED]
  .claude/CLAUDE.md → README.md
- `Brevo Real Email Verification` --conceptually_related_to--> `SMTP OTP email delivery`  [INFERRED]
  .claude/CLAUDE.md → README.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Curriculum to cohort to LMD results to ranking to attestation** — _claude_chat_exports_2026_12_02_224905_lp_adde_curriculum, _claude_chat_exports_2026_12_02_224905_cohort_level_rules, _claude_chat_exports_2026_12_02_224905_lmd_aggregation, _claude_chat_exports_2026_12_02_224905_competition_ranking, _claude_chat_exports_2026_12_02_224905_rank_attestation [EXTRACTED 0.90]
- **Liquid glass authentication experience** — _claude_chat_exports_2026_12_02_224905_liquid_glass_ui, _claude_chat_exports_2026_12_02_224905_signin_screen, _claude_chat_exports_2026_12_02_224905_landing_page, _claude_chat_exports_2026_12_02_224905_create_account_flow, _claude_chat_exports_2026_12_02_224905_password_suggestion [EXTRACTED 0.90]
- **Course administration with invalidation of published results** — _claude_chat_exports_2026_12_02_224905_course_admin_role, _claude_chat_exports_2026_12_02_224905_dynamic_curriculum, _claude_chat_exports_2026_12_02_224905_course_management_screen, _claude_chat_exports_2026_12_02_224905_results_invalidation [EXTRACTED 0.85]
- **Real Email OTP Registration Flow** — _claude_claude_brevo_email, _claude_chat_exports_2026_12_05_043035_otp_registration_change, _claude_chat_exports_2026_12_05_043035_brevo_smtp_setup, readme_smtp_otp_delivery [INFERRED 0.85]
- **Three-tier application stack** — readme_frontend_react_native, readme_backend_express_api, readme_mongodb_data_tier [EXTRACTED 0.95]
- **Curriculum to cohort to offering to final results flow** — readme_lp_adde_curriculum, readme_cohort_progression, readme_course_offerings_assessment_plans, readme_lmd_final_results_rules [INFERRED 0.85]

## Communities (54 total, 8 thin omitted)

### Community 0 - "Frontend Screens & Navigation"
Cohesion: 0.07
Nodes (135): HeaderLogo(), NotificationBell(), RoleTabs(), styles, Tab, TabBarButton(), TabIcon(), TABS (+127 more)

### Community 1 - "Backend Dependencies"
Cohesion: 0.07
Nodes (60): dependencies, express@^5.1.0, jsonwebtoken@^9.0.3, nodemailer@^7.0.0, pdfkit@^0.17.2, devDependencies, mongodb-memory-server@^10.4.3, engines (+52 more)

### Community 2 - "MongoDB Schemas"
Cohesion: 0.10
Nodes (40): academicYears, assessments, batches, courses, hours, programs, semesters, teachingUnits (+32 more)

### Community 3 - "Frontend Marks Logic"
Cohesion: 0.05
Nodes (43): canTransition(), needsAuthorisation(), scoreLabel(), STUDENT_EMAIL, studentEmailFor(), teacherCanEdit(), TRANSITIONS, weightsTotal() (+35 more)

### Community 4 - "Course Administration"
Cohesion: 0.17
Nodes (43): createBatch(), setCurrentSemester(), setProgramLanguage(), addCurriculumCourse(), addTeachingUnit(), courseCode(), currentAndFutureYearIds(), deleteCourse() (+35 more)

### Community 5 - "Marks & Authorisations"
Cohesion: 0.15
Nodes (34): courseFor(), consumeGrant(), createAuthorisation(), decide(), findUsableGrant(), listAuthorisations(), requestModification(), assessmentOf() (+26 more)

### Community 6 - "Product Spec Concepts"
Cohesion: 0.06
Nodes (34): AttestationsScreen, Append-only audit trail, Separate backend/ and frontend/ apps, Cohorts (batches) by intake year and level computation, Competition ranking (ties share position 1,1,3), Course Administrator role, CourseManagementScreen, Create account flow (RequestCode, VerifyCode, SetPassword screens) (+26 more)

### Community 7 - "Email Setup Session Notes"
Cohesion: 0.07
Nodes (33): Claude Code Session Transcript 3a737f4d, auth.service.mjs (identity), Brevo SMTP Relay Configuration, Control Rod PreToolUse Hook (conservative profile blocks auth edits), Sender Domain Mismatch (results.com vs saintjeaningenieur.org), SMTP Key Exposure and Rotation Advice, Student Email Address Policy Open Question, Project CLAUDE.md Requirements (+25 more)

### Community 8 - "Auth Service"
Cohesion: 0.13
Nodes (27): activate(), changePassword(), issueTokens(), login(), logout(), startChallenge(), verifyCode(), consumeRateLimit() (+19 more)

### Community 9 - "Students Service"
Cohesion: 0.14
Nodes (30): cohortLevel(), currentYearSemesterIds(), importStudents(), myPosition(), myResults(), myStatus(), ownRecord(), updateStudent() (+22 more)

### Community 10 - "Docker Compose Config"
Cohesion: 0.06
Nodes (30): build, depends_on, environment, ports, profiles, restart, volumes, mongodb (+22 more)

### Community 11 - "Enquiries & Attestations"
Cohesion: 0.15
Nodes (22): list(), resolve(), forDocument(), issueForClass(), listForClass(), mine(), sign(), verify() (+14 more)

### Community 12 - "Results Computation"
Cohesion: 0.14
Nodes (22): compute(), listFinals(), period(), transition(), publicFinal(), approx100(), assertCourseAccess(), assertCourseWeights() (+14 more)

### Community 13 - "Config & Backup"
Cohesion: 0.12
Nodes (15): mongodb@^6.15.0, configuration(), restoreBackup(), writeBackup(), DATA_COLLECTIONS, closeEmailTransport(), client, { mongoUri } (+7 more)

### Community 14 - "Landing Page Art"
Cohesion: 0.13
Nodes (17): Annotation(), Appear(), Float(), frost, GlassChip(), GlassPane(), GlassStack(), PhoneMock() (+9 more)

### Community 15 - "Academic Repositories"
Cohesion: 0.11
Nodes (8): AcademicYearRepository, AssessmentRepository, BatchRepository, exactly(), ProgrammeVersionRepository, ProgramRepository, TeachingUnitRepository, createRepositories()

### Community 16 - "Sign-In UI"
Cohesion: 0.17
Nodes (20): loadRememberedEmail(), s, SignInScreen(), AuthBackground(), Checkbox(), Divider(), frost, GlassField (+12 more)

### Community 17 - "Account Request Flow"
Cohesion: 0.19
Nodes (18): auth, isAcademicYearLabel(), matriculeExampleForIntake(), isStudentEmail(), COPY, RequestCodeScreen(), clock(), VerifyCodeScreen() (+10 more)

### Community 18 - "Frontend UI Dependencies"
Cohesion: 0.09
Nodes (22): dependencies, expo-crypto@~58.0.9, expo-image-manipulator@~58.0.16, expo-image-picker@~58.0.10, expo-linear-gradient@~58.0.4, @expo/vector-icons@^15.0.2, react@19.3.0, react-dom@19.3.0 (+14 more)

### Community 19 - "Users & Accounts"
Cohesion: 0.19
Nodes (18): revokeAll(), inviteStaff(), listUsers(), markNotificationRead(), me(), profilePictureValue(), setAccountStatus(), updateProfilePicture() (+10 more)

### Community 20 - "Frontend API Client"
Cohesion: 0.21
Nodes (16): API_URL, ApiError, currentRefreshToken(), onSignedOut(), pause(), refreshSession(), request(), send() (+8 more)

### Community 21 - "Audit & Read Repos"
Cohesion: 0.13
Nodes (4): AuditRepository, scrub(), SECRET_FIELDS, ReadRepository

### Community 22 - "Password Rules"
Cohesion: 0.22
Nodes (12): suggestStrongPassword(), LABELS, meetsPasswordRule(), passwordStrength(), pick(), Strength, suggestPassword(), SetPasswordScreen() (+4 more)

### Community 23 - "Root Package Scripts"
Cohesion: 0.11
Nodes (18): description, engines, node, name, private, scripts, android, backend (+10 more)

### Community 24 - "Identity Repositories"
Cohesion: 0.14
Nodes (4): EphemeralRepository, RateLimitRepository, RefreshTokenRepository, VerificationRepository

### Community 25 - "Integration Tests"
Cohesion: 0.24
Nodes (10): SEED_IDS, ACCOUNTS, expectStatus(), fixture(), as(), call(), login(), users() (+2 more)

### Community 26 - "Frontend Core Dependencies"
Cohesion: 0.13
Nodes (17): expo-clipboard@~58.0.4, expo-secure-store@~58.0.3, react-native-screens@~4.30.1, devDependencies, prettier@^3.5.3, @types/react@~19.3.0, typescript@~6.0.3, main (+9 more)

### Community 27 - "Official Curriculum Sync"
Cohesion: 0.20
Nodes (10): CANONICAL_CODES, changedFields(), editableAcademicYearIds(), PROGRAM_FIELDS, same(), synchronizeOfficialCurriculum(), SYSTEM, GRID_TOTALS (+2 more)

### Community 28 - "MongoDB Connection"
Cohesion: 0.24
Nodes (12): createContext(), connect(), createClient(), isConnectionError(), isTransientStartupError(), STARTING_CODES, status, track() (+4 more)

### Community 29 - "Mailer"
Cohesion: 0.28
Nodes (11): deliverPending(), describe(), escape(), kickDelivery(), mask(), renderEmail(), smtp(), smtpSettings() (+3 more)

### Community 30 - "Expo App Config"
Cohesion: 0.13
Nodes (14): package, expo, android, ios, name, orientation, plugins, slug (+6 more)

### Community 31 - "Academic Service"
Cohesion: 0.29
Nodes (10): createProgram(), createYear(), list(), overview(), listStudents(), toApi(), newAcademicYear(), parseYearLabel() (+2 more)

### Community 33 - "Results Repository"
Cohesion: 0.21
Nodes (3): AttestationRepository, FinalResultRepository, inSemesters()

### Community 34 - "Development Seed"
Cohesion: 0.24
Nodes (10): ACCOUNTS, batchId(), fictionalScore(), seed(), semesterId(), STUDENTS, SYSTEM, TEACHER_COURSES (+2 more)

### Community 35 - "Communication Repos"
Cohesion: 0.24
Nodes (3): EnquiryRepository, MailOutboxRepository, NotificationRepository

### Community 36 - "App Bootstrap"
Cohesion: 0.22
Nodes (9): App(), expo@~58.0.26, expo-status-bar@~58.0.5, react-native-safe-area-context@~5.11.1, RootNavigator(), Splash(), expo, expo-status-bar (+1 more)

### Community 37 - "Dev Stack Script"
Cohesion: 0.22
Nodes (8): children, ensureDatabase(), exitCode(), expo, ip, node(), root, server

### Community 38 - "Curriculum & LMD Docs"
Cohesion: 0.20
Nodes (10): Session State Checkpoint, Official Curriculum Sync Work In Progress, Uncommitted Changes Snapshot, Cohort level progression by admission year, Course offerings and assessment plans, Source document discrepancies to check, LMD final results calculation rules, LP-ADDE 2019 official curriculum (+2 more)

### Community 40 - "Set Password UI"
Cohesion: 0.36
Nodes (8): glass, mono, PasswordInUse(), PasswordRules(), PasswordSuggestion(), s, useAppear(), @expo/vector-icons

### Community 42 - "Frontend Scripts"
Cohesion: 0.25
Nodes (8): scripts, android, export:android, format, start, test, typecheck, web

### Community 43 - "Backend Logo Image"
Cohesion: 0.60
Nodes (6): Green, red and yellow curved strokes, Stylized blue eagle emblem, Saint Jean Ingenieur logo (PNG), Saint Jean Ingenieur (institution), INGENIEUR wordmark (teal), SAINT JEAN wordmark (dark blue)

### Community 46 - "Frontend Logo Image"
Cohesion: 0.53
Nodes (6): Eagle emblem (blue falcon in flight), Saint Jean Ingenieur logo (PNG), INGENIEUR wordmark (teal), Saint Jean Ingenieur institution, SAINT JEAN wordmark (dark blue), Green, red and yellow swoosh accents

### Community 47 - "Study Background Image"
Cohesion: 0.40
Nodes (6): Blue-Framed Window, Bright Classroom Scene, Desk With Navy Notebook and Pen, Large Empty Pale Blue Wall Area, Graded Paper Marked 16/20, Study Office Background Image

### Community 48 - "PDF Download"
Cohesion: 0.33
Nodes (6): expo-file-system@~58.0.14, expo-sharing@~58.0.23, freshAccessToken(), downloadPdf(), expo-file-system, expo-sharing

### Community 49 - "Code Input & Theme"
Cohesion: 0.33
Nodes (3): styles, APP_NAME, spacing

### Community 50 - "TS Config"
Cohesion: 0.40
Nodes (4): compilerOptions, strict, extends, expo/tsconfig.base

## Ambiguous Edges - Review These
- `Separate backend/ and frontend/ apps` → `Fix for React Native 'Unexpected text node' (boolean-coerce string conditionals)`  [AMBIGUOUS]
  .claude/chat-exports/2026-12-02-224905.txt · relation: conceptually_related_to

## Knowledge Gaps
- **32 isolated node(s):** `RFC-7519`, `expo/tsconfig.base`, `Session State Checkpoint`, `Polished Year-Accessible Programme PDF`, `Remove Testing Artifacts, Build Real` (+27 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 368 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `createRepositories()` connect `Academic Repositories` to `Marks Repositories`, `Results Repository`, `Communication Repos`, `Base Repository`, `Auth Service`, `Student Repository`, `Course Repository`, `User Repository`, `Audit & Read Repos`, `Identity Repositories`, `MongoDB Connection`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **What connects `RFC-7519`, `expo/tsconfig.base`, `Session State Checkpoint` to the rest of the system?**
  _32 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Frontend Screens & Navigation` be split into smaller, more focused modules?**
  _Cohesion score 0.07109662945355483 - nodes in this community are weakly interconnected._
- **Why does `meetsPasswordRule()` connect `Password Rules` to `Set Password UI`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `Backend Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.06893106893106893 - nodes in this community are weakly interconnected._
- **Why does `passwordStrength()` connect `Password Rules` to `Set Password UI`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Separate backend/ and frontend/ apps` and `Fix for React Native 'Unexpected text node' (boolean-coerce string conditionals)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._