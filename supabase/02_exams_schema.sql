-- ==============================================================================
-- 02_exams_schema.sql
-- Param Computers Student Management System - Exam Platform Schema
-- Run this script second in Supabase SQL Editor.
-- ==============================================================================

create extension if not exists "pgcrypto";

-- 1. Passages Bank Table
create table if not exists public.passages (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'General',
  content text not null,
  language text not null default 'en',
  difficulty text check (difficulty in ('easy', 'medium', 'hard')) default 'medium',
  created_at timestamptz default now()
);

-- 2. Exam Templates Table (Public kiosk-safe config only: problem statement, starter code, sample cases)
create table if not exists public.exam_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  type text check (type in ('typing', 'programming', 'mcq')) not null,
  description text,
  duration_minutes int not null default 15,
  passing_score numeric not null default 40,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2b. Private Grading Test Cases Table (Server & Staff ONLY — NEVER readable by anon/students)
create table if not exists public.exam_template_test_cases (
  template_id uuid primary key references public.exam_templates(id) on delete cascade,
  test_cases jsonb not null default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. Exam Sessions Table
create table if not exists public.exam_sessions (
  id uuid primary key default gen_random_uuid(),
  session_code text unique not null,
  template_id uuid references public.exam_templates(id) on delete cascade,
  batch_id uuid references public.batches(id) on delete set null,
  title text not null,
  status text check (status in ('draft', 'scheduled', 'active', 'completed', 'cancelled', 'ended', 'archived')) default 'draft',
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  actual_start timestamptz,
  actual_end timestamptz,
  created_at timestamptz default now()
);

-- 4. Exam Participants Table (With Token Authentication & Scoring Provenance)
create table if not exists public.exam_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.exam_sessions(id) on delete cascade,
  student_id uuid references public.students(id) on delete cascade,
  status text check (status in ('assigned', 'in_progress', 'grading', 'submitted', 'abandoned', 'disqualified')) default 'assigned',
  token_hash text,
  token_expires_at timestamptz,
  started_at timestamptz,
  submitted_at timestamptz,
  score numeric,
  accuracy numeric,
  wpm numeric,
  score_verified boolean default false, -- Set true ONLY when scored by server-side verification
  submission_data jsonb default '{}'::jsonb,
  proctoring_logs jsonb default '[]'::jsonb,
  created_at timestamptz default now(),
  unique (session_id, student_id)
);

-- Upgrade-safe columns for existing installations
alter table public.exam_participants add column if not exists token_hash text;
alter table public.exam_participants add column if not exists token_expires_at timestamptz;
alter table public.exam_participants add column if not exists score_verified boolean default false;

-- Indexes for Exam platform
create index if not exists idx_exam_sessions_code on public.exam_sessions(session_code);
create index if not exists idx_exam_sessions_template on public.exam_sessions(template_id);
create index if not exists idx_exam_sessions_batch on public.exam_sessions(batch_id);
create index if not exists idx_exam_participants_session on public.exam_participants(session_id);
create index if not exists idx_exam_participants_student on public.exam_participants(student_id);
create index if not exists idx_exam_participants_token_hash on public.exam_participants(token_hash);

-- Optional: exams schema aliases/views for compatibility with student kiosk
create schema if not exists exams;

create or replace view exams.exam_templates with (security_invoker = true) as select * from public.exam_templates;
create or replace view exams.exam_sessions with (security_invoker = true) as select * from public.exam_sessions;
create or replace view exams.exam_participants with (security_invoker = true) as select * from public.exam_participants;
create or replace view exams.passages with (security_invoker = true) as select * from public.passages;

-- ------------------------------------------------------------------------------
-- 5. SECURE SECURITY DEFINER RPCs WITH BCRYPT PIN & TOKEN AUTHORIZATION
-- ------------------------------------------------------------------------------

-- RPC 1: validate_and_join
create or replace function public.validate_and_join(
  p_session_code text,
  p_admission_no text,
  p_student_pin text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_session record;
  v_student record;
  v_participant record;
  v_raw_token text;
  v_token_hash text;
  v_expires_at timestamptz;
  v_participant_id uuid;
begin
  p_session_code := trim(upper(coalesce(p_session_code, '')));
  p_admission_no := trim(upper(coalesce(p_admission_no, '')));
  p_student_pin := trim(coalesce(p_student_pin, ''));

  if p_session_code = '' or p_admission_no = '' then
    return jsonb_build_object('success', false, 'message', 'Session code and admission number are required.');
  end if;

  select s.id, s.status, s.title, s.template_id, s.batch_id
  into v_session
  from public.exam_sessions s
  where upper(s.session_code) = p_session_code
  limit 1;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Invalid session code. Please verify and try again.');
  end if;

  if v_session.status not in ('scheduled', 'active') then
    return jsonb_build_object('success', false, 'message', 'This exam session is not currently active.');
  end if;

  select st.id, st.full_name, st.admission_no, st.batch_id, st.status,
         st.pin_hash, st.failed_join_attempts, st.locked_until
  into v_student
  from public.students st
  where upper(st.admission_no) = p_admission_no
  for update;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Invalid admission number or exam PIN. Please check your details or contact your instructor.');
  end if;

  if v_student.status <> 'active' then
    return jsonb_build_object('success', false, 'message', 'Invalid admission number or exam PIN. Please check your details or contact your instructor.');
  end if;

  if v_student.locked_until is not null and v_student.locked_until > now() then
    return jsonb_build_object(
      'success', false,
      'message', 'Verification temporarily paused due to repeated failed attempts. Please wait briefly or ask your instructor for assistance.'
    );
  end if;

  if v_student.pin_hash is null then
    return jsonb_build_object(
      'success', false,
      'message', 'Invalid admission number or exam PIN. Please check your details or contact your instructor.'
    );
  end if;

  if p_student_pin = '' or crypt(p_student_pin, v_student.pin_hash) <> v_student.pin_hash then
    update public.students
    set
      failed_join_attempts = coalesce(failed_join_attempts, 0) + 1,
      locked_until = case
        when (coalesce(failed_join_attempts, 0) + 1) >= 15 and (coalesce(failed_join_attempts, 0) + 1) % 5 = 0 then now() + interval '10 minutes'
        when (coalesce(failed_join_attempts, 0) + 1) >= 10 and (coalesce(failed_join_attempts, 0) + 1) % 5 = 0 then now() + interval '5 minutes'
        when (coalesce(failed_join_attempts, 0) + 1) >= 5  and (coalesce(failed_join_attempts, 0) + 1) % 5 = 0 then now() + interval '2 minutes'
        else locked_until
      end
    where id = v_student.id;

    return jsonb_build_object(
      'success', false,
      'message', 'Invalid admission number or exam PIN. Please check your details or contact your instructor.'
    );
  end if;

  update public.students
  set failed_join_attempts = 0, locked_until = null
  where id = v_student.id;

  select ep.id, ep.status, ep.started_at
  into v_participant
  from public.exam_participants ep
  where ep.session_id = v_session.id and ep.student_id = v_student.id
  for update;

  if found and v_participant.status in ('submitted', 'disqualified') then
    return jsonb_build_object(
      'success', false,
      'message', 'You have already completed or submitted this exam. Retakes are not permitted.'
    );
  end if;

  v_raw_token := encode(gen_random_bytes(32), 'hex');
  v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');
  v_expires_at := now() + interval '4 hours';

  insert into public.exam_participants (
    session_id,
    student_id,
    status,
    token_hash,
    token_expires_at,
    started_at
  ) values (
    v_session.id,
    v_student.id,
    'in_progress',
    v_token_hash,
    v_expires_at,
    now()
  )
  on conflict (session_id, student_id) do update set
    token_hash = excluded.token_hash,
    token_expires_at = excluded.token_expires_at,
    status = case
      when exam_participants.status in ('submitted', 'disqualified') then exam_participants.status
      else 'in_progress'
    end,
    started_at = coalesce(exam_participants.started_at, now())
  returning id into v_participant_id;

  select ep.status into v_participant.status
  from public.exam_participants ep where ep.id = v_participant_id;

  if v_participant.status in ('submitted', 'disqualified') then
    return jsonb_build_object(
      'success', false,
      'message', 'You have already completed or submitted this exam. Retakes are not permitted.'
    );
  end if;

  return jsonb_build_object(
    'success', true,
    'session_id', v_session.id,
    'participant_id', v_participant_id,
    'student_id', v_student.id,
    'student_name', v_student.full_name,
    'auth_token', v_raw_token,
    'participant_status', 'in_progress',
    'message', 'Successfully validated.'
  );
end;
$$;

-- RPC 2: get_my_exam_participant
create or replace function public.get_my_exam_participant(
  p_participant_id uuid,
  p_auth_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_token_hash text;
  v_row record;
begin
  if p_participant_id is null or coalesce(trim(p_auth_token), '') = '' then
    return jsonb_build_object('success', false, 'message', 'Participant ID and auth token are required.');
  end if;

  v_token_hash := encode(digest(trim(p_auth_token), 'sha256'), 'hex');

  select
    ep.id, ep.session_id, ep.student_id, ep.status,
    ep.started_at, ep.submitted_at, ep.score, ep.accuracy, ep.wpm,
    ep.score_verified, ep.submission_data, ep.token_expires_at,
    s.status as session_status
  into v_row
  from public.exam_participants ep
  join public.exam_sessions s on s.id = ep.session_id
  where ep.id = p_participant_id
    and ep.token_hash = v_token_hash
  limit 1;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Unauthorized: Invalid participant token.');
  end if;

  if v_row.token_expires_at is not null and v_row.token_expires_at < now() then
    return jsonb_build_object('success', false, 'message', 'Session token has expired.');
  end if;

  if v_row.session_status not in ('scheduled', 'active') then
    return jsonb_build_object('success', false, 'message', 'Exam session is no longer active.');
  end if;

  return jsonb_build_object(
    'success', true,
    'id', v_row.id,
    'session_id', v_row.session_id,
    'student_id', v_row.student_id,
    'status', v_row.status,
    'started_at', v_row.started_at,
    'submitted_at', v_row.submitted_at,
    'score', v_row.score,
    'accuracy', v_row.accuracy,
    'wpm', v_row.wpm,
    'score_verified', v_row.score_verified,
    'submission_data', v_row.submission_data
  );
end;
$$;

-- RPC 3: save_exam_progress
create or replace function public.save_exam_progress(
  p_participant_id uuid,
  p_auth_token text,
  p_wpm numeric default null,
  p_accuracy numeric default null,
  p_submission_data jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_token_hash text;
  v_participant record;
  v_clean_submission jsonb;
begin
  if p_participant_id is null or coalesce(trim(p_auth_token), '') = '' then
    return jsonb_build_object('success', false, 'message', 'Participant ID and auth token are required.');
  end if;

  v_token_hash := encode(digest(trim(p_auth_token), 'sha256'), 'hex');

  select ep.id, ep.status, ep.token_expires_at, s.status as session_status
  into v_participant
  from public.exam_participants ep
  join public.exam_sessions s on s.id = ep.session_id
  where ep.id = p_participant_id
    and ep.token_hash = v_token_hash
  for update;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Unauthorized: Invalid token.');
  end if;

  if v_participant.token_expires_at is not null and v_participant.token_expires_at < now() then
    return jsonb_build_object('success', false, 'message', 'Exam token has expired.');
  end if;

  if v_participant.session_status not in ('scheduled', 'active') then
    return jsonb_build_object('success', false, 'message', 'Exam session is no longer active.');
  end if;

  if v_participant.status in ('submitted', 'disqualified') then
    return jsonb_build_object('success', false, 'message', 'Exam is already submitted or disqualified.');
  end if;

  if p_wpm is not null and (p_wpm < 0 or p_wpm > 300) then
    return jsonb_build_object('success', false, 'message', 'Invalid WPM value.');
  end if;

  if p_accuracy is not null and (p_accuracy < 0 or p_accuracy > 100) then
    return jsonb_build_object('success', false, 'message', 'Invalid accuracy value.');
  end if;

  if p_submission_data is not null then
    if length(p_submission_data::text) > 65536 then
      return jsonb_build_object('success', false, 'message', 'Submission data exceeds maximum allowed size.');
    end if;

    v_clean_submission := jsonb_build_object(
      'typed_text', coalesce(p_submission_data->>'typed_text', ''),
      'code', coalesce(p_submission_data->>'code', ''),
      'progress_pct', coalesce((p_submission_data->>'progress_pct')::numeric, 0),
      'last_autosave', now()
    );
  end if;

  update public.exam_participants
  set
    status = 'in_progress',
    started_at = coalesce(started_at, now()),
    wpm = coalesce(p_wpm, wpm),
    accuracy = coalesce(p_accuracy, accuracy),
    submission_data = case
      when v_clean_submission is not null then submission_data || v_clean_submission
      else submission_data
    end
  where id = p_participant_id;

  return jsonb_build_object('success', true, 'message', 'Progress saved.');
end;
$$;

-- RPC 4: submit_exam
create or replace function public.submit_exam(
  p_participant_id uuid,
  p_auth_token text,
  p_score numeric default null,
  p_wpm numeric default null,
  p_accuracy numeric default null,
  p_submission_data jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_token_hash text;
  v_participant record;
  v_clean_submission jsonb;
  v_validated_score numeric;
  v_score_verified boolean;
begin
  if p_participant_id is null or coalesce(trim(p_auth_token), '') = '' then
    return jsonb_build_object('success', false, 'message', 'Participant ID and auth token are required.');
  end if;

  v_token_hash := encode(digest(trim(p_auth_token), 'sha256'), 'hex');

  select ep.id, ep.status, ep.token_expires_at, s.status as session_status, t.type as exam_type
  into v_participant
  from public.exam_participants ep
  join public.exam_sessions s on s.id = ep.session_id
  join public.exam_templates t on t.id = s.template_id
  where ep.id = p_participant_id
    and ep.token_hash = v_token_hash
  for update;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Unauthorized: Invalid token.');
  end if;

  if v_participant.token_expires_at is not null and v_participant.token_expires_at < now() then
    return jsonb_build_object('success', false, 'message', 'Exam token has expired.');
  end if;

  if v_participant.session_status not in ('scheduled', 'active') then
    return jsonb_build_object('success', false, 'message', 'Exam session is no longer active.');
  end if;

  if v_participant.status in ('submitted', 'disqualified') then
    return jsonb_build_object('success', false, 'message', 'Exam is already submitted or disqualified.');
  end if;

  if p_wpm is not null and (p_wpm < 0 or p_wpm > 300) then
    return jsonb_build_object('success', false, 'message', 'Invalid WPM value.');
  end if;

  if p_accuracy is not null and (p_accuracy < 0 or p_accuracy > 100) then
    return jsonb_build_object('success', false, 'message', 'Invalid accuracy value.');
  end if;

  if v_participant.exam_type = 'typing' then
    v_validated_score := coalesce(p_wpm, 0);
    v_score_verified := false;
  elsif v_participant.exam_type = 'programming' then
    v_validated_score := null;
    v_score_verified := false;
  else
    if p_score is null or p_score < 0 or p_score > 100 then
      return jsonb_build_object('success', false, 'message', 'Invalid exam score range (must be 0-100).');
    end if;
    v_validated_score := p_score;
    v_score_verified := false;
  end if;

  if p_submission_data is not null then
    if length(p_submission_data::text) > 65536 then
      return jsonb_build_object('success', false, 'message', 'Submission data exceeds maximum allowed size.');
    end if;

    v_clean_submission := jsonb_build_object(
      'typed_text', coalesce(p_submission_data->>'typed_text', ''),
      'code', coalesce(p_submission_data->>'code', ''),
      'progress_pct', coalesce((p_submission_data->>'progress_pct')::numeric, 100),
      'time_taken_seconds', coalesce((p_submission_data->>'time_taken_seconds')::numeric, 0),
      'test_cases_passed', coalesce((p_submission_data->>'test_cases_passed')::numeric, 0),
      'total_test_cases', coalesce((p_submission_data->>'total_test_cases')::numeric, 0),
      'submitted_at', now()
    );
  end if;

  update public.exam_participants
  set
    status = 'submitted',
    submitted_at = now(),
    score = v_validated_score,
    score_verified = v_score_verified,
    wpm = coalesce(p_wpm, wpm),
    accuracy = coalesce(p_accuracy, accuracy),
    submission_data = case
      when v_clean_submission is not null then submission_data || v_clean_submission
      else submission_data
    end,
    token_expires_at = now()
  where id = p_participant_id;

  return jsonb_build_object(
    'success', true,
    'message', 'Exam submitted successfully.',
    'status', 'submitted'
  );
end;
$$;

-- ------------------------------------------------------------------------------
-- BACKEND-ONLY RPCs (RESTRICTED TO service_role)
-- ------------------------------------------------------------------------------

-- RPC 5: claim_participant_for_grading
-- Atomically claims a participant row for Edge Function grading.
-- Verifies the token hash, ensures session is active, and locks status = 'grading'.
-- Prevents duplicate concurrent grading requests.
create or replace function public.claim_participant_for_grading(
  p_participant_id uuid,
  p_token_hash text,
  p_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_participant record;
begin
  if p_participant_id is null or coalesce(trim(p_token_hash), '') = '' then
    return jsonb_build_object('success', false, 'message', 'Participant ID and token hash are required.');
  end if;

  select ep.id, ep.status, ep.token_expires_at, s.status as session_status
  into v_participant
  from public.exam_participants ep
  join public.exam_sessions s on s.id = ep.session_id
  where ep.id = p_participant_id
    and ep.token_hash = p_token_hash
  for update;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Unauthorized: Invalid participant token.');
  end if;

  if v_participant.token_expires_at is not null and v_participant.token_expires_at < now() then
    return jsonb_build_object('success', false, 'message', 'Exam session token has expired.');
  end if;

  if v_participant.session_status not in ('scheduled', 'active') then
    return jsonb_build_object('success', false, 'message', 'Exam session is no longer active.');
  end if;

  if v_participant.status in ('grading') then
    return jsonb_build_object('success', false, 'message', 'Grading is already in progress for this submission.');
  end if;

  if v_participant.status in ('submitted', 'disqualified') then
    return jsonb_build_object('success', false, 'message', 'Exam is already submitted or disqualified.');
  end if;

  -- Lock into grading state and record current code
  update public.exam_participants
  set
    status = 'grading',
    submission_data = submission_data || jsonb_build_object('code', p_code, 'evaluating_at', now())
  where id = p_participant_id;

  return jsonb_build_object('success', true, 'message', 'Participant claimed for grading.');
end;
$$;

-- RPC 6: revert_participant_grading_lock
-- Reverts a participant from 'grading' back to 'in_progress' if an unrecoverable runner error occurred
create or replace function public.revert_participant_grading_lock(
  p_participant_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  update public.exam_participants
  set status = 'in_progress'
  where id = p_participant_id and status = 'grading';

  return jsonb_build_object('success', true, 'message', 'Grading lock reverted.');
end;
$$;

-- RPC 7: record_verified_exam_score
-- Official trusted grader RPC.
-- Requires service_role permission.
-- Overwrites score and sets score_verified = true.
create or replace function public.record_verified_exam_score(
  p_participant_id uuid,
  p_score numeric,
  p_test_results jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_participant record;
begin
  if p_participant_id is null or p_score is null or p_score < 0 or p_score > 100 then
    return jsonb_build_object('success', false, 'message', 'Invalid participant ID or score.');
  end if;

  select ep.id, ep.score_verified, ep.status
  into v_participant
  from public.exam_participants ep
  where ep.id = p_participant_id
  for update;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Participant record not found.');
  end if;

  if v_participant.score_verified = true then
    return jsonb_build_object('success', false, 'message', 'Participant score has already been verified and cannot be overwritten.');
  end if;

  update public.exam_participants
  set
    score = p_score,
    score_verified = true,
    status = 'submitted',
    submitted_at = coalesce(submitted_at, now()),
    submission_data = case
      when p_test_results is not null then submission_data || jsonb_build_object('test_results', p_test_results, 'graded_at', now())
      else submission_data
    end,
    -- Revoke token upon finalized grading
    token_expires_at = now()
  where id = p_participant_id;

  return jsonb_build_object('success', true, 'message', 'Official verified score recorded.');
end;
$$;

-- RPC 8: create_exam_session_atomic
-- Atomically creates exam_templates, private exam_template_test_cases (for programming),
-- exam_sessions, and pre-assigned exam_participants in a single transaction.
-- Enforces public.is_staff() authorization. Rolls back completely on any error.
create or replace function public.create_exam_session_atomic(
  p_title text,
  p_type text,
  p_description text default null,
  p_duration_minutes int default 15,
  p_passing_score numeric default 40,
  p_public_config jsonb default '{}'::jsonb,
  p_private_test_cases jsonb default null,
  p_session_code text default null,
  p_batch_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_template_id uuid;
  v_session_id uuid;
  v_session_code text;
  v_prefix text;
  v_safe_config jsonb;
  v_attempts int := 0;
  v_exists boolean;
begin
  if not public.is_staff() then
    return jsonb_build_object('success', false, 'message', 'Unauthorized: Staff access required.');
  end if;

  p_title := trim(coalesce(p_title, ''));
  p_type := lower(trim(coalesce(p_type, '')));

  if p_title = '' then
    return jsonb_build_object('success', false, 'message', 'Exam title is required.');
  end if;

  if p_type not in ('typing', 'programming', 'mcq') then
    return jsonb_build_object('success', false, 'message', 'Invalid exam type.');
  end if;

  if p_duration_minutes is null or p_duration_minutes <= 0 then
    return jsonb_build_object('success', false, 'message', 'Duration must be greater than zero.');
  end if;

  if p_passing_score is null or p_passing_score < 0 then
    return jsonb_build_object('success', false, 'message', 'Passing score cannot be negative.');
  end if;

  if p_type = 'programming' then
    if p_private_test_cases is null or jsonb_typeof(p_private_test_cases) <> 'array' or jsonb_array_length(p_private_test_cases) = 0 then
      return jsonb_build_object('success', false, 'message', 'Programming exams require at least one private test case.');
    end if;
  end if;

  -- Never allow full test_cases array to be persisted inside public config
  v_safe_config := coalesce(p_public_config, '{}'::jsonb) - 'test_cases';

  v_session_code := trim(upper(coalesce(p_session_code, '')));
  v_prefix := case when p_type = 'typing' then 'TYPE' when p_type = 'programming' then 'PROG' else 'EXAM' end;

  if v_session_code = '' then
    v_session_code := v_prefix || '-' || lpad(floor(100000 + random() * 900000)::text, 6, '0');
  end if;

  loop
    select exists(select 1 from public.exam_sessions where upper(session_code) = v_session_code) into v_exists;
    exit when not v_exists;
    v_attempts := v_attempts + 1;
    if v_attempts >= 5 then
      return jsonb_build_object('success', false, 'message', 'Could not generate a unique session code. Please try again.');
    end if;
    v_session_code := v_prefix || '-' || lpad(floor(100000 + random() * 900000)::text, 6, '0');
  end loop;

  insert into public.exam_templates (
    title,
    type,
    description,
    duration_minutes,
    passing_score,
    config
  ) values (
    p_title,
    p_type,
    p_description,
    p_duration_minutes,
    p_passing_score,
    v_safe_config
  )
  returning id into v_template_id;

  if p_type = 'programming' then
    insert into public.exam_template_test_cases (
      template_id,
      test_cases
    ) values (
      v_template_id,
      p_private_test_cases
    );
  end if;

  insert into public.exam_sessions (
    session_code,
    template_id,
    batch_id,
    title,
    status,
    actual_start
  ) values (
    v_session_code,
    v_template_id,
    p_batch_id,
    p_title,
    'active',
    now()
  )
  returning id into v_session_id;

  if p_batch_id is not null then
    insert into public.exam_participants (
      session_id,
      student_id,
      status
    )
    select v_session_id, st.id, 'assigned'
    from public.students st
    where st.batch_id = p_batch_id
      and st.status = 'active'
    on conflict (session_id, student_id) do nothing;
  end if;

  return jsonb_build_object(
    'success', true,
    'template_id', v_template_id,
    'session_id', v_session_id,
    'session_code', v_session_code,
    'message', 'Exam session created atomically.'
  );
end;
$$;
