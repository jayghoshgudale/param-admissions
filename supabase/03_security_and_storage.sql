-- ==============================================================================
-- 03_security_and_storage.sql
-- Param Computers Student Management System - RLS Policies & Storage Buckets
-- Run this script third in Supabase SQL Editor.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Enable Row Level Security (RLS) on all tables
-- ------------------------------------------------------------------------------
alter table public.staff_users enable row level security;
alter table public.courses enable row level security;
alter table public.batches enable row level security;
alter table public.students enable row level security;
alter table public.payments enable row level security;
alter table public.settings enable row level security;
alter table public.notifications enable row level security;
alter table public.passages enable row level security;
alter table public.exam_templates enable row level security;
alter table public.exam_template_test_cases enable row level security;
alter table public.exam_sessions enable row level security;
alter table public.exam_participants enable row level security;

-- ------------------------------------------------------------------------------
-- 2. Authenticated Staff Policies (Enforced via public.is_staff() allowlist)
-- ------------------------------------------------------------------------------
-- Staff users can read their own membership row; writes are restricted to service_role/SQL Editor.
drop policy if exists "Users can view own staff membership" on public.staff_users;
create policy "Users can view own staff membership"
  on public.staff_users for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Authenticated users full access to courses" on public.courses;
drop policy if exists "Staff full access to courses" on public.courses;
create policy "Staff full access to courses"
  on public.courses for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Authenticated users full access to batches" on public.batches;
drop policy if exists "Staff full access to batches" on public.batches;
create policy "Staff full access to batches"
  on public.batches for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Authenticated users full access to students" on public.students;
drop policy if exists "Staff full access to students" on public.students;
create policy "Staff full access to students"
  on public.students for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Authenticated users full access to payments" on public.payments;
drop policy if exists "Staff full access to payments" on public.payments;
create policy "Staff full access to payments"
  on public.payments for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Authenticated users full access to settings" on public.settings;
drop policy if exists "Staff full access to settings" on public.settings;
create policy "Staff full access to settings"
  on public.settings for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Authenticated users full access to notifications" on public.notifications;
drop policy if exists "Staff full access to notifications" on public.notifications;
create policy "Staff full access to notifications"
  on public.notifications for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Authenticated users full access to passages" on public.passages;
drop policy if exists "Staff full access to passages" on public.passages;
create policy "Staff full access to passages"
  on public.passages for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Authenticated users full access to exam_templates" on public.exam_templates;
drop policy if exists "Staff full access to exam_templates" on public.exam_templates;
create policy "Staff full access to exam_templates"
  on public.exam_templates for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Staff full access to exam_template_test_cases" on public.exam_template_test_cases;
create policy "Staff full access to exam_template_test_cases"
  on public.exam_template_test_cases for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Authenticated users full access to exam_sessions" on public.exam_sessions;
drop policy if exists "Staff full access to exam_sessions" on public.exam_sessions;
create policy "Staff full access to exam_sessions"
  on public.exam_sessions for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Authenticated users full access to exam_participants" on public.exam_participants;
drop policy if exists "Staff full access to exam_participants" on public.exam_participants;
create policy "Staff full access to exam_participants"
  on public.exam_participants for all
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- ------------------------------------------------------------------------------
-- 3. Anonymous Policies (Strict Minimal Access for Student Exam Client Kiosk)
-- ------------------------------------------------------------------------------
-- Allow anon students to read active exam sessions (needed to fetch session duration & title)
drop policy if exists "Anon students can view active or scheduled sessions" on public.exam_sessions;
create policy "Anon students can view active or scheduled sessions"
  on public.exam_sessions for select
  to anon
  using (status in ('scheduled', 'active'));

-- Allow anon students to view passages for exams
drop policy if exists "Anon students can read passages" on public.passages;
create policy "Anon students can read passages"
  on public.passages for select
  to anon
  using (true);

-- Allow anon students to view exam templates (needed to render question configs)
drop policy if exists "Anon students can view exam templates" on public.exam_templates;
create policy "Anon students can view exam templates"
  on public.exam_templates for select
  to anon
  using (true);

-- ZERO DIRECT ANONYMOUS ACCESS TO exam_participants:
-- No anonymous SELECT, INSERT, UPDATE, or DELETE policies exist on exam_participants.
-- All student participation is mediated strictly through the hardened SECURITY DEFINER RPCs.

-- ------------------------------------------------------------------------------
-- 4. RPC EXECUTE PERMISSION HARDENING
-- ------------------------------------------------------------------------------
-- Revoke default execution permissions (including Supabase's direct anon/authenticated default grants in public)
revoke execute on function public.validate_and_join(text, text, text) from public;
revoke execute on function public.get_my_exam_participant(uuid, text) from public;
revoke execute on function public.save_exam_progress(uuid, text, numeric, numeric, jsonb) from public;
revoke execute on function public.submit_exam(uuid, text, numeric, numeric, numeric, jsonb) from public;
revoke execute on function public.claim_participant_for_grading(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.revert_participant_grading_lock(uuid) from public, anon, authenticated;
revoke execute on function public.record_verified_exam_score(uuid, numeric, jsonb) from public, anon, authenticated;
revoke execute on function public.is_staff() from public, anon;
revoke execute on function public.set_student_exam_pin(uuid, text) from public, anon;
revoke execute on function public.unlock_student_account(uuid) from public, anon;
revoke execute on function public.create_exam_session_atomic(text, text, text, int, numeric, jsonb, jsonb, text, uuid) from public, anon;

-- Student kiosk RPC execution: granted to anon & authenticated
grant execute on function public.validate_and_join(text, text, text) to anon, authenticated;
grant execute on function public.get_my_exam_participant(uuid, text) to anon, authenticated;
grant execute on function public.save_exam_progress(uuid, text, numeric, numeric, jsonb) to anon, authenticated;
grant execute on function public.submit_exam(uuid, text, numeric, numeric, numeric, jsonb) to anon, authenticated;

-- Staff authorization & instructor administrative helpers: granted strictly to authenticated (verified via is_staff())
grant execute on function public.is_staff() to authenticated;
grant execute on function public.set_student_exam_pin(uuid, text) to authenticated;
grant execute on function public.unlock_student_account(uuid) to authenticated;
grant execute on function public.create_exam_session_atomic(text, text, text, int, numeric, jsonb, jsonb, text, uuid) to authenticated;

-- CRITICAL TRUST BOUNDARY: Grading claims and official scoring RPCs are restricted to service_role ONLY.
-- Anonymous and standard authenticated clients can NEVER invoke these functions directly.
grant execute on function public.claim_participant_for_grading(uuid, text, text) to service_role;
grant execute on function public.revert_participant_grading_lock(uuid) to service_role;
grant execute on function public.record_verified_exam_score(uuid, numeric, jsonb) to service_role;

-- ------------------------------------------------------------------------------
-- 5. Enable Supabase Realtime (Idempotent for existing installations)
-- ------------------------------------------------------------------------------
-- Realtime changes are published for authenticated staff monitoring
do $$ begin
  alter publication supabase_realtime add table public.exam_sessions;
exception when duplicate_object then null;
end $$;

do $$ begin
  alter publication supabase_realtime add table public.exam_participants;
exception when duplicate_object then null;
end $$;

do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end $$;

-- ------------------------------------------------------------------------------
-- 6. Storage Buckets Creation
-- ------------------------------------------------------------------------------
-- Create student-photos and student-documents private buckets with size & MIME restrictions
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('student-photos', 'student-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('student-documents', 'student-documents', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS Policies (Enforced via public.is_staff() allowlist)
drop policy if exists "Authenticated staff can manage student photos" on storage.objects;
create policy "Authenticated staff can manage student photos"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'student-photos' and public.is_staff())
  with check (bucket_id = 'student-photos' and public.is_staff());

drop policy if exists "Authenticated staff can manage student documents" on storage.objects;
create policy "Authenticated staff can manage student documents"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'student-documents' and public.is_staff())
  with check (bucket_id = 'student-documents' and public.is_staff());
