# Supabase Database Setup Guide

This directory contains the database migration scripts required to recreate the entire database and storage architecture for the **Param Computers Student Management System**.

## Database Overview

The system uses Supabase (PostgreSQL, Supabase Auth, Realtime, and Storage) with the following components:

- **Core Tables**: `courses`, `batches`, `students`, `payments`, `settings`, `notifications`
- **Exam Platform Tables**: `passages`, `exam_templates`, `exam_sessions`, `exam_participants`
- **Stored Procedures**: `validate_and_join` (for student exam kiosk authentication)
- **Realtime Channels**: Enabled for `exam_sessions`, `exam_participants`, and `notifications`
- **Storage Buckets**: `student-photos` (private), `student-documents` (private)
- **Row Level Security (RLS)**: Enforced across all tables and storage objects

---

## Quick Setup (Recommended: All-In-One Script)

If setting up a brand new Supabase project:

1. Open your [Supabase Dashboard](https://supabase.com/dashboard).
2. Select your project and navigate to **SQL Editor** in the left sidebar.
3. Click **New query**.
4. Open [`00_full_database_setup.sql`](00_full_database_setup.sql).
5. Copy the entire file content, paste it into the SQL Editor, and click **Run**.
6. That's it! All tables, indexes, RPCs, policies, realtime replication, and storage buckets are configured.

---

## Modular Execution Order

Alternatively, you can run the modular SQL scripts in sequential order:

1. **`01_core_schema.sql`**
   - Creates `courses`, `batches`, `students`, `payments`, `settings`, and `notifications`.
   - Inserts the initial default settings row (`00000000-0000-0000-0000-000000000000`).
   - Adds indexes on foreign keys and search columns.

2. **`02_exams_schema.sql`**
   - Creates `passages`, `exam_templates`, `exam_template_test_cases` (private grading cases), `exam_sessions`, and `exam_participants`.
   - Sets up schema views (`with (security_invoker = true)`) and the hardened `SECURITY DEFINER` RPCs (`validate_and_join`, `get_my_exam_participant`, `save_exam_progress`, `submit_exam`, grading claims).

3. **`03_security_and_storage.sql`**
   - Enables Row Level Security (RLS) on all tables including `staff_users` and `exam_template_test_cases`.
   - Enforces `public.is_staff()` allowlist policies for staff and strict minimal kiosk policies for `anon`.
   - Adds tables to `supabase_realtime` publication.
   - Creates `student-photos` and `student-documents` private storage buckets with size/MIME limits and `is_staff()` policies.

## Fresh Install vs. Upgrading an Existing Installation

- **Fresh Install:** Run [`00_full_database_setup.sql`](00_full_database_setup.sql) once in a brand-new Supabase project (or run `01_core_schema.sql` → `02_exams_schema.sql` → `03_security_and_storage.sql` in order).
- **Upgrading an Existing Database:** Both `00_full_database_setup.sql` and the modular scripts (`01`–`03`) are now upgrade-safe (`ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, `DROP POLICY IF EXISTS`, and idempotent Realtime publication blocks). Re-running `01` → `02` → `03` (or `00_full_database_setup.sql`) preserves existing student/payment/exam data while replacing legacy permissive RLS policies with `is_staff()` policies.

> ⚠️ **Do NOT run `schema.sql`!** It is an older legacy snapshot of the initial core tables and is missing `pin_hash`, `failed_join_attempts`, and `locked_until` on `students`. Running it before `01_core_schema.sql` causes `create table if not exists` to skip creating those columns and breaks `validate_and_join()`. Ignore `schema.sql` completely.

---

## Creating Your Admin User

> ⚠️ **Security Warning:** By default, new Supabase projects allow anyone with your public `anon` key to sign up. Because all authenticated users have full administrative access to student, payment, and exam records, you **must disable public signups** before using the app.

1. In the Supabase Dashboard, go to **Authentication** -> **Sign In / Providers** (or **Settings**) and turn **OFF** **Allow new users to sign up**.
2. Go to **Authentication** -> **Users**.
3. Click **Add user** -> **Create user**.
4. Enter your administrator email and a secure password.
5. Set "Auto Confirm User?" to **Yes**.
6. Register the user in `public.staff_users` via **SQL Editor** (required for `is_staff()` authorization):
   ```sql
   insert into public.staff_users (user_id, email, role)
   select id, email, 'admin'
   from auth.users
   where email = 'your-admin@example.com';
   ```
7. Use these credentials to log in to the Admin Admissions Portal.
