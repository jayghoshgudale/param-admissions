# Phases — Build Roadmap

## Phase 0 — Setup
- [x] Init Electron + Vite + React + Tailwind project
- [x] Connect Supabase project, add `.env`
- [x] Run `schema.sql` on Supabase, create storage buckets with RLS
- [x] Set up Supabase Auth admin account
- [x] Confirm app opens as a native window (basic "Hello World" Electron shell)

## Phase 1 — Core CRUD (no images yet)
- [x] Courses page (add/edit/delete)
- [x] Batches page (add/edit/delete, linked to course, seat counter)
- [x] New Admission form (text fields only, no photo/doc yet) → saves to `students` table
- [x] Student List page (table, search, filter by course/batch/status)
- [x] Student Detail page (view/edit single student)

## Phase 2 — Image & Document Upload
- [x] Build `imageCompress.ts` (client-side compression before upload)
- [x] Photo upload/capture on New Admission form
- [x] ID proof document upload (PDF/image)
- [x] Display photo + doc on Student Detail page
- [x] Confirm Supabase Storage RLS actually blocks unauthenticated access (test this — don't assume)

## Phase 3 — Payments
- [x] Payments table CRUD
- [x] Link payment records to student
- [x] Payment status auto-calculation (paid/partial/overdue based on amount vs fee)
- [x] Receipt generation (PDF) on payment

## Phase 4 — Reports & Polish
- [x] Dashboard with admissions/revenue summary
- [x] Pending payments list view
- [x] Empty states, loading states, error states across all pages (check against `rules.md` error handling pattern)
- [x] UI pass against `design.md` tokens

## Phase 5 — Packaging
- [x] `electron-builder` config finalized
- [x] Build `.exe` installer
- [x] Test install on a clean Windows machine (not your dev machine)
- [x] App icon, window title, taskbar name set to "Param Computers Admissions"

## Phase 6 — Settings, Notifications & Update Announcements
- [x] `settings` and `notifications` tables + RLS
- [x] Settings page (institute info, preferences, backup export)
- [x] In-app notification bell + panel, unread badge
- [x] Automated triggers on admission/payment events
- [x] Version-aware "What's New" update announcements from `CHANGELOG.md`
- [x] Verified in-place upgrade (v1.0.2 installer tested)

---

## Part 2 — Exam Proctoring Platform

> New system, same project family. Reference `exam-proctoring-platform-system-design.md` for full schema/architecture/security detail behind each phase below.

## Phase 7 — Exam Schema & Scaffold
- [x] Create `exams` Postgres schema (`exam_templates`, `exam_sessions`, `exam_participants`, `passages`) + RLS policies
- [x] Add "Exams" section inside this app at `src/features/exams/` (empty shell, reachable from sidebar)
- [x] Scaffold new standalone Student Exam Client project (Electron+Vite+React+TS+Tailwind, same packaging setup as this app)
- [x] Connectivity smoke test: dummy row insert → Realtime update received on Student Client

## Phase 8 — Typing/Language Exam (first full exam type, simplest end-to-end path)
- [ ] Passage bank + selection (admin)
- [ ] Student client: typing UI, live WPM/accuracy calc, autosave, submit
- [ ] Admin: live monitoring view (progress bars per student), results table

## Phase 9 — Programming Exam
- [ ] Monaco editor integration on student client
- [ ] Starter code + test case config (admin)
- [ ] Supabase Edge Function calling Judge0 for sandboxed grading
- [ ] Results scoring + display

## Phase 10 — Session Monitoring Polish
- [ ] Realtime dashboard: connected students, progress, flags
- [ ] Focus-loss logging (kiosk-mode student client)
- [ ] Auto-submit on timeout/disconnect
- [ ] Pause/resume session propagation to student clients

## Phase 11 — Packaging & Rollout
- [ ] NSIS installer for the Student Exam Client (reuse this project's electron-builder config)
- [ ] Test on a real multi-PC lab setup (10-15 machines), not just one dev machine

## Phase 12 — Results & Reporting
- [ ] PDF result sheet/certificate generation (reuse `pdf-lib` pipeline)
- [ ] Exam history surfaced on the existing Student Detail page

## Notes on ordering
Do NOT start Phase 2 (images) before Phase 1 CRUD is fully working and tested — image upload debugging is much harder to isolate if the base data layer is still shaky.

Do NOT start Phase 9 (programming exam grading) before Phase 8 (typing exam) is fully working — Phase 8 proves the Realtime monitoring pipe end-to-end on a simpler exam type before adding the complexity of sandboxed code execution.