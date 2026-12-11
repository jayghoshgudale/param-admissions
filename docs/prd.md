# PRD — Param Computers Admission Management System

## Problem
Admissions at Param Computers are currently handled manually (paper/register or scattered files). This causes duplicate entries, lost documents, no payment tracking, and no easy way to see seat availability per batch/course.

## Goal
A desktop application (Windows PC, single machine, Param Computers office) that lets staff manage the full admission lifecycle: intake → document/photo upload → payment tracking → student record → reporting.

## Target User
Non-technical admin staff at Param Computers. UI must be simple, large touch-friendly buttons not required (mouse/keyboard use), but flows must be obvious without training.

## Core Features (v1 scope)

### 1. Student Admission Intake
- New admission form: name, DOB, contact, address, course, batch
- Photo capture/upload (webcam or file)
- ID proof document upload (Aadhaar/marksheet — PDF or image)
- Auto-generated admission ID (e.g. `PC2026-0001`)

### 2. Course & Batch Management
- CRUD for courses (name, fee, duration)
- CRUD for batches (timing, start date, seat limit)
- Live seat count (filled/total) per batch

### 3. Payment Tracking
- Record full or partial payment
- Installment support (amount, due date, paid date)
- Payment status per student: Paid / Partial / Overdue
- Simple receipt (print or PDF export)

### 4. Student Records
- Search/filter by name, course, batch, payment status
- Edit student details
- View uploaded documents/photo
- Mark as Active / Completed / Dropped

### 5. Reporting
- Admissions count per course/month
- Revenue summary
- Pending payments list (for follow-up calls)

### 6. Settings & Notifications (added Phase 6)
- Editable institute profile (name, address, phone, logo) — single source of truth for PDF receipts
- Manual backup/export of Supabase data to local JSON
- In-app notification bell for admission/payment events
- Version-aware "What's New" announcement on first launch after an update

## Out of Scope (v1)
- Attendance (planned integration later with your existing MediaPipe hand-scanner project — separate module)
- Multi-PC sync / multi-user login (single admin use for now)
- SMS/WhatsApp notifications (v2 candidate)
- Certificate generation (v2 candidate)

## Success Criteria
- Staff can complete a new admission (form + photo + doc + payment) in under 3 minutes
- Zero duplicate student records for the same person
- Payment status is accurate and queryable without manual cross-checking

## Tech Constraints
- Must run offline-tolerant where possible (queue writes if internet drops, since Supabase is cloud-hosted) — v1 can assume stable internet, offline queue is a v2 nice-to-have
- Images compressed client-side before upload to stay within Supabase free tier (1GB storage)

---

## Part 2 — Exam Proctoring Platform

### Problem
Param Computers has no way to run structured exams (programming or typing/language) for students — evaluation is currently informal/manual, with no monitoring, timing, or result tracking.

### Goal
An admin-monitored exam system: staff configure and run exams from the same admin PC used for admissions, while students take timed exams on lab machines (10-15 available), covering programming languages (C, Java, etc.) and typing/language tests (WPM targets, English/Marathi).

### Target User
Same admin staff (Exams section, inside this app) + students at lab PCs (separate, minimal exam client — no training assumed, session-code login only).

### Core Features (v1 scope)

**1. Exam Configuration (admin)**
- Create exam templates: type (programming/typing/language), language, duration, config (starter code + test cases, or target WPM + passage)
- Assign a template to a batch as a scheduled session

**2. Session Control (admin)**
- Start / pause / end an exam session
- Live monitoring: which students have joined, per-student progress, flags (e.g. focus loss)
- Results table per session

**3. Student Exam Flow**
- Session-code login (no self-registration)
- Full-screen/kiosk exam UI: Monaco code editor (programming) or typing-test UI (typing/language)
- Autosave every few seconds, auto-submit on timeout or disconnect

**4. Grading**
- Programming: server-side execution via Judge0 (free tier), never exposes expected output to the client
- Typing: WPM/accuracy computed from keystroke timestamps

**5. Results & Reporting**
- PDF result sheet (reuses existing `pdf-lib` receipt pipeline/branding)
- Exam history visible on the existing Student Detail page (v2: certificate generation)

### Out of Scope (v1)
- Full proctoring (webcam/screen recording) — only focus-loss logging in v1
- Multi-institute/tenant support
- Adaptive difficulty / auto-generated question banks (v2 candidate)

### Key Decisions (settled)
- Admin Exams console is built into THIS app, not a separate one — only the Student Exam Client is a separate app (see `architecture.md`)
- Code execution sandbox: Judge0 free tier (₹0 budget, sufficient at current scale)
- Scale: 10-15 concurrent student machines, exams run in batches — not a scaling concern for Supabase's free tier
- Institute internet is solid/stable — no offline-tolerant sync layer needed for v1

### Success Criteria
- Admin can configure and start an exam session in under 2 minutes
- A student can log in with a session code and begin the correct exam type with no assistance
- No lost submissions on timeout or disconnect (auto-submit captures last autosaved state)

Full architecture, schema, and roadmap: see `exam-proctoring-platform-system-design.md`.