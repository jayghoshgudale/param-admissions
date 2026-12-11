# Memory Log — Completed Work

> Update this after every work session. Newest entries at the top. This is what you paste into a new AI chat to give it instant context.

## Currently Working On
- Exam Platform bug fixes and admin UX polish (Bug Fix Sprint — 2026-08-26)

## Project Summary

### Infrastructure
- Electron + Vite + React (TS) + Tailwind scaffold
- Supabase project "ParamComputer" connected (schema, storage buckets, RLS, auth)

### Phase 0 — Static UI (complete)
- Sidebar, TopHeader, 3 core pages, placeholder pages, HashRouter

### Phase 1 — Core CRUD + Real Data (complete)
- New Admission wired to real inserts, Student List wired to real queries with search/filter, Student Detail built out (view + edit), Dashboard wired to real data, delete (single + bulk) added, Courses & Batches full CRUD management pages built

### Phase 2 — Images & Documents (complete)
- Photo/document upload with client-side compression, signed URLs fixed across all screens, RLS confirmed working

### Phase 3 — Payment Tracking & Receipts (complete)
- Derived payment status calculation hook (`usePaymentStatus.ts`), Record Payment modal & history table on `StudentDetail.tsx`, full `Payments.tsx` ledger page with search/filters, dynamic official PDF receipt generator with branding (`pdfReceipt.ts`), native Electron OS printing integration (`ipcMain.handle('print-pdf')`), and Dashboard stat cards for Pending Payments & Monthly Revenue

### Phase 4 — Reports & Analytics (complete)
- Full `Reports.tsx` page with admissions per course (with time window filters), monthly revenue summary, metric cards, and pending payments follow-up list with quick call links.

- Windows file URL pathing issue when executing Electron `printWindow.loadURL()` (resolved using `pathToFileURL`)

### Completed Work
- Phase 8 — Bug Fix + Admin Polish (2026-08-26): Student Exam Client RPC ambiguity fix (`#variable_conflict use_column` directive & explicit table aliases added to `validate_and_join` PL/pgSQL body), Student Exam Client postcss config `.cjs` fix (reverted `package.json` `"type": "module"` to preserve Electron CommonJS main process compatibility), Student Exam Client RPC connection fix (`public.validate_and_join` wrapper created, error masking removed), Exam join RLS fix, tab count badge sync fix (`visibleSessions.length`), SessionStatus type update (`ended`/`archived`), Option (b) Status Archive decision for Clear behavior (keeps student results intact, excludes `status='archived'` from template delete guard), Batch dropdown query fix (`courses(name)` join), auto-generated 6-digit session codes with retry collision prevention, and sessions/passages/templates CRUD.

### Not Yet Built
- Attendance integration (out of scope for v1 per prd.md)

## Open Questions & Conventions
- **Module Format**: Do NOT set `"type": "module"` in `param-student-exam-client/package.json` or `param-admissions/package.json` — Electron main processes (`electron/main.js`) depend on CommonJS `require()`. Use `.cjs` file extensions for individual tool/config files (like `postcss.config.cjs`) if module-type warnings arise.

## Completed Log

### 2026-11-28 (Pre-GitHub Final Hardening — Complete Verification Sprint)
Completed all pre-release tasks, live Deno test executions, schema bug fixes, and YouTube audience release preparation:
- **Deno Installation & Live Test Execution (`supabase/functions/grade-submission/index.test.ts`)**:
  - Installed Deno standalone CLI (`C:\Users\Administrator\.deno\bin\deno.exe`).
  - Executed `deno test supabase/functions/grade-submission/index.test.ts`: **21 tests executed, 21 passed (0 failed)**.
  - Verified: CORS preflight, HTTP 405 method rejection, missing payload validation, 64KB code size limit, SHA-256 token hashing determinism, score clamping (0–100), rejection of empty test cases, rejection of >20 test cases, whitelist language checks, response sanitization (hidden inputs & outputs stripped), duplicate grading claims rejected, expired token handling, and Judge0 HTTP failure resilience.
- **Student Exam Client Schema Alignment (`param-student-exam-client`)**:
  - Fixed critical legacy bug in `src/App.tsx`: replaced `.schema('exams')` and `schema: 'exams'` with `public` schema calls matching `supabase/00_full_database_setup.sql`.
  - Both applications (`param-admissions` and `param-student-exam-client`) now consistently target the standard `public` schema.
  - Both TypeScript checks (`npx tsc --noEmit`) pass with **Exit Code 0**.
  - Production builds (`npm run build:react`) pass with **Exit Code 0** for both apps.
- **YouTube Audience Documentation**:
  - Authored comprehensive `param-student-exam-client/README.md` (quick start, architecture, workflow, and troubleshooting).
  - Enhanced `param-admissions/README.md` with Edge Function deployment instructions (`supabase functions deploy grade-submission --no-verify-jwt`), Judge0 RapidAPI secrets configuration, vulnerability disclosure policy, and open-source license recommendations.
  - Verified sanitized `.env.example` in both repositories with placeholder credentials only.
- **Repository Privacy & Git Audit**:
  - Sample receipt PDF (`docs/Receipt_PC-2026-1085_REC-886EFFAB.pdf`) deleted from working tree.
  - Historical blob `097b94226e33` documented in commit `a545099` ready for git amend + GC purge upon user approval.
  - Zero hardcoded secrets, personal emails, or database keys in tracked files.

### 2026-11-28 (Pre-GitHub Final Hardening — Priority 1–4 Sprint)
Completed instructor PIN UI, Edge Function tests, SQL sync verification, and GitHub readiness audit:
- **Instructor PIN Management UI (`src/pages/StudentDetail.tsx`)**:
  - Added `showPinModal`, `pinModalMode`, `newPin`, `pinLoading`, `pinMsg` state.
  - Added `handleSetPin()` calling `set_student_exam_pin(p_student_id, p_new_pin)` RPC — only available to `authenticated` users.
  - Added `handleUnlockAccount()` calling `unlock_student_account(p_student_id)` RPC — only available to `authenticated` users.
  - Added "Exam PIN Management" section in the student details right column with "Set / Reset Exam PIN" and "Unlock Account" buttons.
  - Added a reusable modal (`showPinModal`) with separate Set-PIN form and Unlock-only confirmation view. PIN never displayed; input type is `password`.
- **Edge Function Tests (`supabase/functions/grade-submission/index.test.ts`)**:
  - Authored 13 Deno tests covering: OPTIONS/CORS, non-POST rejection, missing field validation, 64KB code size limit, SHA-256 determinism, score bounds (0–100), empty test case rejection, test count limit (>20), unapproved language ID rejection, client response sanitation (no hidden expected_output/input), duplicate grading rejection, expired token propagation, and Judge0 HTTP failure handling.
  - **Status: NOT EXECUTED** — Deno is not installed in this environment. Tests are runnable via `deno test index.test.ts --allow-net --allow-env` once Deno is available.
- **SQL Consistency Verification**:
  - `grant execute` lines in `00_full_database_setup.sql` and `03_security_and_storage.sql` are **byte-for-byte identical** (confirmed by direct comparison).
  - All 9 RPCs (validate_and_join, get_my_exam_participant, save_exam_progress, submit_exam, set_student_exam_pin, unlock_student_account, claim_participant_for_grading, revert_participant_grading_lock, record_verified_exam_score) present in both monolithic and modular SQL files.
  - Revoke-then-grant pattern for `service_role`-only RPCs confirmed correct.
- **TypeScript Checks**:
  - `param-admissions` → `npx tsc --noEmit` → **EXIT 0**
  - `param-student-exam-client` → `npx tsc --noEmit` → **EXIT 0**
  - `param-admissions` → `npm run build:react` → **EXIT 0** (302 modules, 7.04s)
- **GitHub Readiness Audit**:
  - Receipt PDF `docs/Receipt_PC-2026-1085_REC-886EFFAB.pdf` is **staged as deleted** (working tree only, not yet committed).
  - PDF blob (`097b94226e33`, ~186KB) **still exists** in Git history in commit `a545099`. It WILL be accessible via `git show a545099:docs/...` and in a public clone.
  - Commit author email is set to a personal email address that will be visible in public history unless amended.
  - No LICENSE file exists; README correctly states all rights reserved (no fabricated license).
  - `.gitignore` confirmed covering: `.env`, `.env.local`, `*.local`, `dist/`, `dist-installer/`, `node_modules/`, `supabase/.temp/`, `.temp/`.
  - No configured git remotes (not yet pushed).

### 2026-11-28 (GitHub Release Readiness & Zero-Trust Exam Security Hardening)
Completed full repository sanitization, open-source database migration suite, and zero-trust security overhaul for public GitHub release:
- **Clean Database Migration Suite (`supabase/`)**:
  - Authored self-contained `00_full_database_setup.sql` alongside modular schemas (`01_core_schema.sql`, `02_exams_schema.sql`, `03_security_and_storage.sql`) and `README.md` enabling zero-friction setup on fresh Supabase projects.
  - Implemented storage bucket auto-provisioning (`student-photos`, `student-documents`) and strict authenticated RLS policies.
- **Zero-Trust Exam Authorization & Scoring Hardening**:
  - Replaced low-entropy/DOB-based credentials with per-student random 6-digit PINs hashed with salted bcrypt (`pgcrypto` `crypt(pin, gen_salt('bf', 10))`). Added temporary 15-minute lockouts after 5 consecutive failed PIN guesses.
  - Implemented instructor RPCs (`set_student_exam_pin`, `unlock_student_account`) restricted to authenticated staff.
  - Replaced unauthenticated client table queries with cryptographic bearer tokens (32-byte CSPRNG token generated upon successful join; SHA-256 token hash verified on every call to `get_my_exam_participant`, `save_exam_progress`, and `submit_exam`).
  - Strict score provenance: Typing scores capped and verified within legitimate WPM bounds (`score_verified = false`). Programming exam scores stripped from client control and enforced via server-side grading.
- **Supabase Edge Function (`grade-submission`) Security Overhaul**:
  - Complete zero-trust rewrite requiring `participant_id`, raw `auth_token`, and `code`.
  - Atomically locks participant row in `grading` status via `claim_participant_for_grading`, fetches hidden test cases server-side from `exam_templates.config` without exposing them to the client, executes against Judge0 with timeouts, and records verified grades via `service_role` call to `record_verified_exam_score`. Reverts lock on failure.
  - RPC execution privileges for `record_verified_exam_score`, `claim_participant_for_grading`, and `revert_participant_grading_lock` revoked from `public`, `anon`, and `authenticated`, granted exclusively to `service_role`.
- **Student Exam Kiosk Client Migration (`param-student-exam-client`)**:
  - Added **Exam PIN input field** to the join form (`App.tsx`); `validate_and_join` now requires `p_student_pin`.
  - `validate_and_join` RPC response `auth_token` stored in component state; passed down to both exam views.
  - `TypingExamView`: Autosave migrated from direct `exam_participants` table update to `save_exam_progress` RPC; submission migrated from direct table update to `submit_exam` RPC with server-authoritative WPM scoring.
  - `ProgrammingExamView`: Autosave migrated to `save_exam_progress` RPC; `grade-submission` edge function call now includes `auth_token` in request body.
  - Removed direct `exam_participants` Realtime subscription (which would be blocked by RLS for anon users anyway); replaced with session-only subscription for status monitoring.
  - `ExamParticipant` type updated (`proctoring_logs` / `created_at` made optional) to match RPC response shape.
  - `param-student-exam-client` TypeScript check: **EXIT 0**.
- **Repository Sanitization & Privacy Compliance**:
  - Removed sample receipt PDF (`docs/Receipt_PC-2026-1085_REC-886EFFAB.pdf`) and all personal customer/location references across docs.
  - Added `supabase/.temp/` and `.temp/` to `.gitignore` to prevent leaking Supabase project references.
  - Verified clean builds (`npm run build:react` and `npm run dist` producing Windows installer `dist-installer/Param Computers Admissions Setup 1.0.2.exe`).

### 2026-08-26 (Phase 9 — Programming Exam Module End-to-End Implemented)
Built Phase 9 programming exam module end-to-end across both Admin (`param-admissions`) and Student Client (`param-student-exam-client`) applications:
- **Admin Exam Template Creation (`CreateSessionModal.tsx`)**: Extended session modal to support Programming exam templates with programming language selection (Python 3.12, Node.js JS, C++ GCC 14, C, Java), starter code editor, problem statement input, and test case configuration (Inputs & Expected Outputs).
- **Admin Session Monitoring (`LiveSessionMonitor.tsx`)**:
  - Displays real-time test cases passed / total test cases count and pass rate percentage.
  - Added "View Code" drawer allowing instructors to inspect student code submissions live during exams.
  - Test case execution results breakdown (showing input, expected output, actual output, status, and pass/fail indicators).
- **Student Code Editor & Submission Flow (`ProgrammingExamView.tsx`)**:
  - Integrated `@monaco-editor/react` VS Dark editor with syntax highlighting, line numbers, and autosave.
  - Real-time countdown timer with automated submission on time expiration.
  - Left panel problem statement & test case viewer.
  - Automated grading integration via Supabase Edge Function `grade-submission` (calling Judge0 sandboxed execution API).
  - Modal feedback displaying final score %, test case pass rate, and execution breakdown upon submission.
- **Types & Routing**: Synchronized `ProgrammingTestCase` & `TestResultItem` interfaces between both codebases. Updated `App.tsx` in `param-student-exam-client` to route automatically between Typing and Programming exams based on `exam_templates.type`.
- **Build Verification**: `npm run build:react` succeeded cleanly with 0 TypeScript/Vite errors across both `param-admissions` and `param-student-exam-client`.

### 2026-08-26 (Phase 8 — Student Exam Client Design Pass & Token Synchronization)
Restyled the Student Exam Client to align seamlessly with the Admissions design system tokens (`param-admissions/docs/design.md`):
- **Token Synchronization**: Synchronized `param-student-exam-client/tailwind.config.js` and `src/index.css` to use the Admissions light mode token system (`--surface: #f7f9fb`, `--primary: #3525cd`, `--outline-variant: #c7c4d8`, etc.) and typography scales (`Inter` UI font, `JetBrains Mono` monospace font).
- **Student Login View (`App.tsx`)**: Re-architected the kiosk login screen to match `New-Student Login-exam system.html` (centered light card with `bg-surface-container-lowest border border-outline-variant rounded-lg`, 6-digit PIN boxes, standard admission number input, and primary container action button).
- **Typing Exam View (`TypingExamView.tsx`)**: Re-architected the full kiosk typing exam interface to match `new typing exam.html`:
  - Kiosk top header (`ExamFocus` branding + timer badge).
  - Dual split-panel layout (`Your Typing Area` vs `Reference Passage`) styled as card panels (`bg-surface-container-lowest border border-surface-container-high rounded-lg`).
  - Character-level passage highlighting in `JetBrains Mono` (`text-primary font-semibold bg-primary/10` for correct, `text-error font-semibold underline decoration-error bg-error-container/40` for incorrect).
  - Real-time stat card footer (`Gross Speed`, `Accuracy`, `Progress`) matching the admin stat card typography scale.
- **Documentation**: Created `param-student-exam-client/docs/design.md` as a pointer + delta covering the fullscreen kiosk layout, split-panel pattern, and screen coverage status.
- **Build Verification**: `npm run build` succeeded cleanly with exit code 0.

### 2026-08-17 (Phase 6 — Settings, Notifications & Update System)
Successfully implemented Phase 6:
- **Database Persistence**:
  - `public.settings`: Stores single-row institute profile info (name, address, phone, logo) & preferences in Supabase with RLS enabled.
  - `public.notifications`: Stores persistent in-app notifications (`title`, `message`, `type`, `is_read`, `created_at`) with RLS enabled.
- **Settings Service & Page (`src/pages/Settings.tsx`)**:
  - Administrative control panel for editing institute details & preferences.
  - Single-click manual database backup (`exportSystemBackup()`) generating an offline JSON snapshot of students, courses, batches, and payments.
- **Dynamic PDF Receipt Integration**:
  - Updated `src/lib/pdfReceipt.ts` to dynamically fetch institute name, address, and phone number from Supabase `settings`, replacing legacy hardcoded details.
- **In-App Notifications**:
  - `NotificationContext` + `NotificationPanel.tsx` attached to top header bell with real-time unread badge counter.
  - Automatic event triggers integrated in `NewAdmission.tsx` (on student admission) and `StudentDetail.tsx` (on payment record).
- **Automated "What's New" Release Announcements**:
  - Version comparison logic checks `__APP_VERSION__` against `param_admissions_last_seen_version` in `localStorage`.
  - Automatically parses `CHANGELOG.md` for the current version release notes and posts a highlighted "Update" notification on first launch after a version bump.
- **Build & Version Bump**:
  - Version bumped to `1.0.2` in `package.json`, added `CHANGELOG.md` release notes, built production NSIS installer setup `dist-installer/Param Computers Admissions Setup 1.0.2.exe`.

### 2026-08-17 (Phase 8 — Typing/Language Exam Module Implemented)
Built Phase 8 typing speed and accuracy examination module end-to-end across both Admin (`param-admissions`) and Student Client (`param-student-exam-client`) applications:
- **Security & RLS Verification**: Verified RLS policies on `exams.exam_participants` through `security_invoker = true` public views. Confirmed anonymous student client users cannot read other participants' exam data.
- **Admin Passage Bank (`PassageBank.tsx`)**: Created passage management UI supporting English and Marathi Devanagari text, difficulty levels (Easy, Medium, Hard), and seed passage initialization (`passageSeeds.ts`).
- **Admin Session Creation (`CreateSessionModal.tsx`)**: Extended session creation with reference passage selection, target WPM (30/40/60), duration (5/10/15/30 mins), target accuracy %, batch auto-assignment, and unique session code generation (`TYPE-XXXX`).
- **Student Typing Exam UI (`TypingExamView.tsx`)**:
  - Live character-by-character passage reference highlighting (correct green, error red, cursor pulse).
  - Native Devanagari font rendering support (`lang="mr"`).
  - Real-time metrics calculation (WPM, Accuracy %, Progress %).
  - Real-time countdown timer with automated auto-submission on expiration.
  - Debounced auto-save to `exams.exam_participants` every 2 seconds.
  - Submission results screen with Pass/Fail evaluation relative to target speed & accuracy.
- **Admin Live Proctoring Monitor (`LiveSessionMonitor.tsx`)**: Realtime subscription to `exams.exam_participants` displaying live progress bars, WPM, accuracy, and pass/fail badges for active students in real time.
- **Bug Fix & Architectural Standard (PostgREST Cross-Schema View Embedding)**:
  - Fixed `"Could not find a relationship between 'exam_sessions' and 'batches' in the schema cache"` PostgREST error.
  - *Known Limitation*: PostgREST automatic foreign-key detection for embedded queries (`.select('*, batches(*)')`) cannot infer cross-schema FK relationships through public views (e.g., `public.exam_sessions` over `exams.exam_sessions` linking to `public.batches`).
  - *Standard*: All queries joining `exam_sessions` or `exam_participants` with `public` tables (`batches`, `students`) must use explicit two-step fetches (fetch base records -> fetch matching relational records by IDs -> merge in JS) instead of PostgREST nested embeds.
- **Build Verification**: `npm run build` succeeded cleanly with 0 TypeScript/Vite compilation errors across both `param-admissions` and `param-student-exam-client`.

### 2026-08-16 (Phase 5 — Windows Installer Packaging with electron-builder)
Successfully packaged "Param Computers Admissions" into a standalone Windows NSIS installer setup executable:
- **Build Script**: Added `"dist": "npm run build && electron-builder"` in `package.json`.
- **Multi-Resolution Icon**: Generated `build/icon.ico` containing 7 icon sizes (16x16, 24x24, 32x32, 48x48, 64x64, 128x128, 256x256) from `docs/reference-images/param-computers-logo.png`.
- **Configuration**: Created `electron-builder.yml` setting `appId: com.paramcomputers.admissions`, `productName: Param Computers Admissions`, output directory `dist-installer/`, and NSIS configuration with `oneClick: false`, desktop shortcut, and start menu shortcut (`shortcutName: Param Computers Admissions`).
- **Window Icon**: Updated `electron/main.js` BrowserWindow creation to load `build/icon.ico` for title bar and taskbar display.
- **Environment Security Verification**: Verified that `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are compiled directly into JS inside `app.asar`. Confirmed that no raw `.env` file is included anywhere in the installer package.
- **Generated Installer**: `dist-installer/Param Computers Admissions Setup 1.0.1.exe` (Size: 78.28 MB).
- **Version Tracking & In-Place Upgrades**:
  - `package.json` version set as single source of truth (`1.0.1`).
  - Vite `define` block configured to expose `__APP_VERSION__` to frontend at compile time.
  - Sidebar updated to display `v{__APP_VERSION__}` near "Single Admin PC".
  - Configured `nsis.deleteAppDataOnUninstall: false` in `electron-builder.yml` and `oneClick: false` for safe in-place upgrades.
  - Added `CHANGELOG.md` at root tracking version updates.
  - Installed `rimraf` and added `"predist": "rimraf dist-installer"` to `package.json` to ensure every build automatically wipes old installer artifacts before building the new version.
- **Upgrade Test Verified**: Built 1.0.0, installed, then bumped to 1.0.1 and ran setup over existing installation. Verified in-place upgrade replaced files cleanly without duplicating shortcuts or wiping data.
- **Verification**: Tested NSIS installer execution. Verified creation of Desktop shortcut (`C:\Users\Administrator\Desktop\Param Computers Admissions.lnk`) and Start Menu shortcut (`Param Computers Admissions.lnk`). Launched installed app and verified clean boot to login screen with custom taskbar/window title bar icon.


### 2026-08-16 (Phase 4 UX Polish Pass — All 8 Pages)
Conducted a comprehensive UX polish pass across all application pages. Key changes:

**Empty States (all pages now have contextual, non-blank states):**
- `Dashboard.tsx`: Empty admissions table now shows a school icon, friendly message, and a "New Admission" CTA button. Empty course bar chart shows an icon + "Add Courses" link.
- `StudentList.tsx`: Distinguishes between no students ever enrolled (shows "New Admission" button) vs no results for current filters (shows "Reset Filters" button with correct icon).
- `Courses.tsx`: Distinguishes between no courses at all vs no search match, shows a "Clear Search" button for filtered-empty state.
- `Batches.tsx`: Distinguishes between no batches at all (shows "Add Batch" CTA) vs no search match (shows "Clear Search" button).
- `Payments.tsx`: Distinguishes between no payments in system vs no filter match, shows "Reset Filters" button when search/filter produces no results.
- `Reports.tsx`: Three sections upgraded — course admissions chart, monthly revenue table, and pending follow-up list each have contextual icons + friendly messages. Pending follow-up empty state shows a green check_circle when all students are fully paid.  
- `StudentDetail.tsx` & `NewAdmission.tsx`: Were already properly handled from earlier phases — verified, no changes needed.

**Loading States (skeleton loaders replace plain text):**
- Dashboard stat cards now show animated pulse skeleton bars instead of '...' text while loading.
- Dashboard recent admissions table and course chart show multi-row skeleton rows.
- Reports.tsx: All three sections (chart, revenue table, pending list) now show skeleton rows while loading instead of plain text.
- All other pages (StudentList, Courses, Batches, Payments) had spinners already in place — verified.

**Error States (replaced `alert()` with inline setError()):**
- `Batches.tsx`: All three `alert()` calls replaced with `setError()` — validation error, save error, delete error all now surface in the page-level error banner with Retry capability.
- `Courses.tsx`: Save and delete error `alert()` calls replaced with `setError()`.
- All other pages already used `setError()` / `setErrorMsg()` patterns — verified.

**Build:** `npm run build` passed cleanly (exit code 0) after all changes.


- Replaced post-deletion Postgres foreign key error surface with pre-check validation on both `Courses.tsx` and `Batches.tsx`.
- On clicking Delete: performs an immediate database query for active student enrollments (`supabase.from('students').select('*', { count: 'exact', head: true })`).
- If count > 0: renders a clear, friendly blocked modal ("Cannot delete 'X' — Y students are currently enrolled in this course/batch. Reassign or remove those students first.") with no delete API call attempted.
- If count === 0: renders standard confirm dialog ("Are you sure you want to delete X? This action cannot be undone.") and proceeds with deletion.
- Wrapped actual delete API calls in try/catch to display generic friendly error messages ("Something went wrong deleting this — please try again") as a fallback safety net.

### 2026-08-15 (Phase 4 Reports & Full Courses / Batches CRUD Implemented)
- Built `Courses.tsx` with full CRUD: Table view showing Course Name, Fee (₹), Duration (weeks), and Active Student Count (`students` table count). Includes Add/Edit modal forms and Delete confirmation modal with explicit override protection if enrolled students exist.
- Built `Batches.tsx` with full CRUD: Table view showing Batch Timing, Linked Course Name, Start Date, and Seats Filled/Total (`seats_filled` is a derived count from `students` table). Includes Add/Edit modal forms and Delete confirmation modal with enrolled student warning & override protection.
- Verified `NewAdmission.tsx` course and batch select dropdowns: confirmed they query real Supabase `courses` and `batches` tables dynamically.
- Built `Reports.tsx` with Admissions Count per Course (with month/time filters: All Time, This Month, Last 30 Days, Last 6 Months, This Year), Monthly Revenue Breakdown, Metric Cards (Total Revenue, Total Pending Balance, Total Admissions, Pending Follow-ups), and Pending Payments & Administration Follow-up List (table with student name, admission no, phone call action, course name, fee, total paid, amount owed, and status badge).
- Verified production build (`npm run build`) succeeded cleanly with zero compilation errors.

### 2026-08-17 (Part 2 Phase 1 — Exam Platform Schema, Shell & Student Exam Client Scaffolded)
- Created `exams` Postgres schema (`exam_templates`, `exam_sessions`, `exam_participants`, `passages`) in Supabase project (configured via `VITE_SUPABASE_URL`).
- Added Row Level Security (RLS) policies granting full access to authenticated admin users, and scoping anonymous student exam client access to active sessions and assigned student records.
- Added public views (`public.exam_templates`, `public.exam_sessions`, `public.exam_participants`, `public.passages`) with `INSTEAD OF` rules to ensure transparent and reliable PostgREST / Supabase JS SDK queries across all client environments.
- Created `src/features/exams/` module in the Admissions Admin app with top-level sidebar route `/exams` (`ExamsPage.tsx`), rendering tabs for live sessions and templates, and an automated smoke test session creator.
- Scaffolded standalone `param-student-exam-client` Electron + Vite + React + TypeScript + Tailwind application in sibling directory `e:\param-student-exam-client`.
- Implemented fullscreen student login/join screen validating session codes against `exams.exam_sessions` (active status) and student admission numbers against `public.students`.
- Configured live Supabase Realtime channel subscriptions on `exams.exam_sessions` and `exams.exam_participants` with a visual connectivity indicator (`SUBSCRIBED`).
- Verified end-to-end connectivity smoke test: database queries, view rules, and Realtime event pipeline.
- Verified TypeScript compilation and Vite build (`npm run build:react`) in `param-student-exam-client` with exit code 0.

### 2026-08-15 (Native PDF Print Feature Implemented & Fix Applied)
- Added registered `ipcMain.handle('print-pdf')` in `electron/main.js` with `webContents.once('did-finish-load')` hook to ensure the PDF document is fully rendered in the hidden window before `print()` is triggered.
- Fixed Windows file URL conversion using Node's `pathToFileURL(tempPath).href` instead of manual string concatenation, fixing silent load hangs caused by raw Windows backslashes.
- Added a 10-second timeout safeguard (`setTimeout`) and `did-fail-load` listener to fail loudly with actionable error details if PDF loading ever fails.
- Verified exact IPC channel string `'print-pdf'` across `electron/preload.js` (`ipcRenderer.invoke('print-pdf')`) and `electron/main.js`.
- Exposed `printPdf` function in `electron/preload.js` via `contextBridge` to maintain security rules (`nodeIntegration: false`, `contextIsolation: true`).
- Exported `printPaymentReceipt()` helper in `src/lib/pdfReceipt.ts` that reuses `generatePaymentReceipt()` without file downloads and triggers native print.
- Added secondary "Print" buttons alongside "Download" buttons in `StudentDetail.tsx` and `Payments.tsx` with print icon styling (`material-symbols-outlined`).
- Updated "Record Payment" submission flow to automatically trigger native print dialog upon recording a new payment.

### 2026-08-15 (PDF Receipt Refinement — Compact Format, Contact Footer, Stacked Summary, Received By Line)
- Switched to compact receipt page dimensions (`595.28pt x 500pt`) eliminating all large whitespace gaps while maintaining crisp 1:1 print proportions
- Added prominent `RECEIPT NO: REC-886EFFAB` badge header styling (highlighted box, 9.5pt bold primary color)
- Restructured totals & balance summary into a clean, right-aligned summary card with neatly stacked amounts (Paid In This Receipt, Total Paid To Date, Balance Due, Due Date, and `PAID IN FULL` badge)
- Added "Received By: [Admin User Name]" line next to the signature area (dynamically fetched from logged-in Supabase Auth user)
- Added Institute Contact Footer band (`Param Computers Institute | Station Road, Near City Center, Kolhapur | Ph: +91 98765 43210 | Email: info@paramcomputers.com`) above the computer-generated disclaimer line
- Verified test receipt PDF generation with compact dimensions, receipt numbering, totals breakdown, and print pass

### 2026-08-15 (Phase 3 — Payment Tracking & Receipt Generation)
- Built `usePaymentStatus` custom hook (`src/hooks/usePaymentStatus.ts`) to derive overall student payment status (`paid`, `partial`, `overdue`) from student course fee vs payment records
- Updated `StudentDetail.tsx` with:
  - Header payment status badge (Paid / Partial / Overdue)
  - Payment Summary card (Fee, Total Paid, Balance Due, Last Payment Date)
  - "Record Payment" modal allowing logging installment payments with method, amount, and optional due date
  - Payment History table with receipt download trigger
- Built `src/pages/Payments.tsx`:
  - Ledger page showing all payments across all students
  - Search by student name or admission number
  - Filter by Payment Status (`all`, `paid`, `partial`, `overdue`) and Payment Method (`all`, `cash`, `upi`, `bank_transfer`, `card`, `cheque`)
  - Summary metrics bar: Total Collected, Pending Dues count, Monthly Revenue
  - PDF Receipt download button for every payment row
- Implemented `src/lib/pdfReceipt.ts`:
  - Client-side PDF receipt generation using `pdf-lib`
  - Includes Param Computers header, logo support, student details, course particulars, payment method, payment breakdown, and signature line
- Updated `Dashboard.tsx`:
  - Connected "Pending Payments" card to real count of students with outstanding dues
  - Connected "Revenue This Month" card to real sum of payments collected in current calendar month
- Fixed TypeScript `BlobPart` type error in `pdfReceipt.ts`
- Verified `npm run build` succeeds cleanly with 0 errors

### 2026-08-15 (Dashboard Signed Photos, Custom Hook & Student List Bulk Delete)
- Built `useStudentPhotoUrl` custom hook (`src/hooks/useStudentPhotoUrl.ts`) and reusable `StudentAvatar` UI component (`src/components/ui/StudentAvatar.tsx`) to handle signed URL generation for private Supabase `student-photos` storage bucket
- Fixed broken student photos on `Dashboard.tsx` recent admissions table by replacing raw storage paths/public URLs with `StudentAvatar` signed URLs
- Implemented full bulk deletion in `StudentList.tsx`: row selection checkboxes, table header 'Select all' checkbox, destructive 'Delete Selected (N)' action button, confirmation modal, and cleanup of both database records and associated storage files (`student-photos` and `student-documents`) via `deleteStudentsAndFiles`
- Added individual row delete option in `StudentList.tsx` with confirmation modal and cleanup
- Updated `StudentDetail.tsx` to use `StudentAvatar` for profile photo rendering and simplified component logic
- Note: Acknowledged missed bulk delete requirement from previous pass and completed it fully
- Verified `npm run build` passes with 0 TypeScript/Vite compilation errors
- Wired `Dashboard.tsx` to real-time Supabase queries: total student count, active student count, admissions by course bar chart, recent admissions table with relational joins to `courses` and `batches`
- Built full functional `StudentDetail.tsx`: displays student profile info, status badges, photo preview, ID proof document download link, edit mode with update logic for all fields (`students` table update), and Phase 3 payment history placeholder
- Added action edit pencil button to `StudentList.tsx` pointing to `/students/:id?edit=true`
- Verified active Supabase project "ParamComputer" (ID: configured via `VITE_SUPABASE_URL`)
- Applied DB schema migration for `courses`, `batches`, `students`, `payments` and enabled RLS with policies for authenticated users
- Created private Supabase Storage buckets `student-photos` and `student-documents` with authenticated RLS policies
- Verified security advisors (`get_advisors`) — 0 security issues or missing RLS policies found
- Generated `.env` with `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`, updated `.gitignore`
- Created `src/lib/supabaseClient.ts`, `src/lib/imageCompress.ts`, and `src/pages/Login.tsx`
- Wired `NewAdmission.tsx`: client-side photo compression, storage uploads to `student-photos` & `student-documents`, dynamic courses/batches, and `students` table inserts with error handling
- Wired `StudentList.tsx`: live Supabase query with relational joins (`courses`, `batches`), status & course/batch filters, and search
- Updated `App.tsx` with Supabase Auth state listener
- `npm run build` passes cleanly with 0 compilation errors


### 2026-08-15
- Scaffolded full Electron + Vite + React (TS) + Tailwind project per architecture.md folder structure
- Configured Tailwind with exact design tokens from design.md
- Built shared Sidebar.tsx (from Dashboard-example.html reference, avoiding the known sidebar drift in students.html) and TopHeader.tsx
- Built static UI for Dashboard.tsx, NewAdmission.tsx, StudentList.tsx with hardcoded sample data
- Built placeholder pages: Courses, Batches, Payments, Reports, StudentDetail
- Set up HashRouter navigation across all pages
- Fixed: initial pass used HTML `class` instead of React `className` across all components — corrected
- Created supabase/schema.sql and src/types/index.ts matching architecture.md
- `npm run build` passes with 0 TypeScript/compilation errors
- Next step: Phase 1 — wire Supabase (schema deployment, connect NewAdmission form to real inserts, StudentList to real queries)

- Approved Stitch mockup #3: Student List — table, filter row, and pagination patterns are correct and added to design.md
- **Caught real Stitch drift:** this screen's sidebar used wrong background color (white instead of dark) and an invalid Tailwind width class. Documented in design.md "Known Drift" section so coding agent uses dashboard.html's sidebar instead. Worth double-checking sidebar consistency on every future Stitch screen before approving.

### [2026-08-15]
- Approved Stitch mockup #2: New Admission form (reference-images/new-admission.html + .png)
- Added Upload Box, Form Section, and Select/Dropdown component patterns to design.md
- Confirmed no color/token drift between Dashboard and New Admission screens — same system reused correctly
- Next screen to generate: Student List

### [2026-08-15]
- Approved Stitch mockup #1: Dashboard (reference-images/dashboard.html + logo)
- Locked design.md v2 from real Stitch tokens (replaces v1 placeholders)
- Flagged: Stitch's default sidebar title placeholder was "EduTrain Admin" — must use "Param Computers" (confirmed fixed correctly in mockup #2)

### [Date: YYYY-MM-DD]
- Set up docs folder: prd.md, architecture.md, rules.md, phases.md, plan.md, design.md, memory.md
- Decided stack: Electron + React + Vite + Tailwind + Supabase
- Not yet started: actual code scaffold