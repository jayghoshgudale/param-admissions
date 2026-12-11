# Architecture — Param Computers Admission Management System

## Tech Stack
- **Shell:** Electron
- **Frontend:** React + Vite + Tailwind CSS
- **Backend/DB:** Supabase (Postgres + Storage + Auth)
- **State:** React Context or Zustand (avoid Redux — overkill for this scope)
- **PDF/Receipts:** `docx` library or `pdf-lib` for receipt generation (reuse pattern from your MSBTE practical docs work)

## Why Electron talks to Supabase directly
No custom backend server needed. Electron's renderer process uses the Supabase JS SDK directly (same as a web app would). This avoids building/hosting a separate API layer for a single-PC tool.

```
Electron App (main process)
   └── Renderer (React app)
          └── Supabase JS SDK
                 ├── Postgres (student/course/payment data)
                 ├── Storage (photos, ID docs)
                 └── Auth (admin login)
```

## Folder Structure

```
param-admissions/
├── docs/
│   ├── prd.md
│   ├── architecture.md
│   ├── rules.md
│   ├── phases.md
│   ├── plan.md
│   ├── design.md
│   ├── memory.md
│   └── reference-images/          # Stitch exports go here
│
├── electron/
│   ├── main.js                    # Electron main process entry
│   ├── preload.js                 # IPC bridge (contextBridge)
│   └── icons/
│
├── src/                            # React renderer app
│   ├── main.tsx
│   ├── App.tsx
│   ├── lib/
│   │   ├── supabaseClient.ts
│   │   └── imageCompress.ts
│   ├── pages/
│   │   ├── Dashboard.tsx
│   │   ├── NewAdmission.tsx
│   │   ├── StudentList.tsx
│   │   ├── StudentDetail.tsx
│   │   ├── Courses.tsx
│   │   ├── Batches.tsx
│   │   ├── Payments.tsx
│   │   ├── Settings.tsx
│   │   └── Reports.tsx
│   ├── components/
│   │   ├── forms/
│   │   ├── tables/
│   │   ├── ui/                    # buttons, inputs, modals (shared)
│   │   └── layout/
│   ├── features/
│   │   └── exams/                 # Part 2 — kept isolated from core admissions code, see below
│   ├── hooks/
│   │   ├── useStudents.ts
│   │   ├── usePayments.ts
│   │   └── useBatches.ts
│   ├── types/
│   │   └── index.ts               # shared TS types matching DB schema
│   └── styles/
│       └── globals.css
│
├── supabase/
│   └── schema.sql                 # source of truth for DB schema
│
├── package.json
├── vite.config.ts
├── tailwind.config.js
└── electron-builder.yml           # packaging config for the .exe
```

## Database Schema (Supabase Postgres)

```sql
-- courses
id uuid pk, name text, fee numeric, duration_weeks int, created_at timestamptz

-- batches
id uuid pk, course_id fk -> courses, timing text, start_date date,
seats_total int, seats_filled int default 0, created_at timestamptz

-- students
id uuid pk, admission_no text unique, full_name text, dob date,
phone text, email text, address text,
course_id fk -> courses, batch_id fk -> batches,
photo_url text, id_proof_url text,
status text check (status in ('active','completed','dropped')),
created_at timestamptz

-- payments
id uuid pk, student_id fk -> students, amount numeric,
method text, status text check (status in ('paid','partial','overdue')),
due_date date, paid_at timestamptz, created_at timestamptz

-- settings (single row)
id uuid pk, institute_name text, address text, phone text, logo_url text,
preferences jsonb, updated_at timestamptz

-- notifications
id uuid pk, title text, body text, type text,
read boolean default false, created_at timestamptz
```

## Supabase Storage buckets
- `student-photos` (private, RLS: only authenticated admin role)
- `student-documents` (private, same policy)

## Auth
Single admin login via Supabase Auth (email/password). No public signup — account created manually in Supabase dashboard.

---

## Part 2 — Exam Proctoring Platform

This is additive to everything above — Part 1's architecture is unchanged and still applies to all existing pages/tables. This section covers what's new.

### Why extend, not rebuild
Part 2 reuses the existing Supabase project, the existing Electron+Vite+React+TS+Tailwind toolchain, and the existing `students`/`batches` tables rather than standing up a second backend or a duplicate student database.

### Two app surfaces, one backend

**A. Admin "Exams" section — inside THIS app, not a separate one.**
Lives at `src/features/exams/` (see folder structure above), reachable from a new sidebar item. Kept in its own folder so it doesn't get entangled with core admissions code, even though it ships as part of the same Electron app/installer.

**B. Student Exam Client — a new, separate Electron app.**
Its own project (own `package.json`, own electron-builder config copied from this project's), since it runs on different physical machines (the lab PCs) and needs a different lifecycle (full-screen/kiosk exam mode, not an office admin tool). Connects to the **same Supabase project** as this app, via the same `.env` URL/anon-key pattern.

### No custom server
Both surfaces talk to Supabase directly, same pattern as the diagram above. Live admin monitoring uses **Supabase Realtime** (Postgres change subscriptions on `exam_participants`) instead of a custom WebSocket server.

### New schema — `exams` (separate Postgres schema, same project)

```sql
-- exams.exam_templates
id uuid pk, title text, exam_type text, -- 'programming' | 'typing' | 'language'
language text, duration_minutes int, config jsonb,
created_by uuid fk -> auth.users, created_at timestamptz

-- exams.exam_sessions
id uuid pk, template_id uuid fk -> exam_templates,
batch_id uuid fk -> batches,               -- reuses Part 1's table, not duplicated
status text, -- 'scheduled' | 'active' | 'paused' | 'ended'
started_at timestamptz, ended_at timestamptz,
created_by uuid fk -> auth.users

-- exams.exam_participants
id uuid pk, session_id uuid fk -> exam_sessions,
student_id uuid fk -> students,            -- reuses Part 1's table, not duplicated
machine_label text, status text,
joined_at timestamptz, submitted_at timestamptz,
progress_pct int, answer jsonb, score numeric, flags jsonb

-- exams.passages
id uuid pk, language text, difficulty text, content text, source_file_url text
```

Foreign keys point at Part 1's existing `students` and `batches` tables — no duplicate student database. Row Level Security scopes each student client to only its own `exam_participants` row, and only while the session is `active`.

### Code execution/grading
Programming exam submissions are graded via a Supabase Edge Function calling **Judge0** (free tier). Test cases/expected output are never shipped to the student client — evaluated server-side only.

Full rationale, roadmap, and security notes: see `exam-proctoring-platform-system-design.md`.