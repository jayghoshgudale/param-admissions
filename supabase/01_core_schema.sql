-- ==============================================================================
-- 01_core_schema.sql
-- Param Computers Student Management System - Core Database Schema
-- Run this script first in Supabase SQL Editor.
-- ==============================================================================

create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- Courses Table
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  fee numeric not null,
  duration_weeks int not null,
  created_at timestamptz default now()
);

-- Batches Table
create table if not exists public.batches (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses(id) on delete cascade,
  timing text not null,
  start_date date not null,
  seats_total int not null,
  seats_filled int default 0,
  created_at timestamptz default now()
);

-- Students Table (Includes secure bcrypt pin_hash and join brute-force lockout tracking)
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  admission_no text unique not null,
  full_name text not null,
  dob date not null,
  phone text not null,
  email text,
  address text,
  course_id uuid references public.courses(id) on delete set null,
  batch_id uuid references public.batches(id) on delete set null,
  photo_url text,
  id_proof_url text,
  status text check (status in ('active', 'completed', 'dropped')) default 'active',
  pin_hash text,                      -- Salted bcrypt hash of student's confidential 4-6 digit exam PIN
  failed_join_attempts int default 0, -- Counter for failed PIN attempts
  locked_until timestamptz,           -- Temporary lockout timestamp if too many failed attempts
  created_at timestamptz default now()
);

-- Upgrade-safe columns for existing installations
alter table public.students add column if not exists pin_hash text;
alter table public.students add column if not exists failed_join_attempts int default 0;
alter table public.students add column if not exists locked_until timestamptz;

-- Payments Table
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.students(id) on delete cascade,
  amount numeric not null,
  method text not null,
  status text check (status in ('paid', 'partial', 'overdue')) not null,
  due_date date,
  paid_at timestamptz,
  created_at timestamptz default now()
);

-- Settings Table (Single-row institute settings)
create table if not exists public.settings (
  id uuid primary key default '00000000-0000-0000-0000-000000000000'::uuid,
  institute_name text not null default 'Param Computers',
  institute_address text not null default 'Main Road, Center City',
  institute_phone text not null default '+91 9876543210',
  logo_url text,
  receipt_format text check (receipt_format in ('compact', 'a4')) default 'compact',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

insert into public.settings (id, institute_name, institute_address, institute_phone, receipt_format)
values (
  '00000000-0000-0000-0000-000000000000'::uuid,
  'Param Computers',
  'Main Road, Center City',
  '+91 9876543210',
  'compact'
)
on conflict (id) do nothing;

-- Notifications Table
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  type text check (type in ('admission', 'payment', 'update', 'info')) default 'info',
  is_read boolean default false,
  created_at timestamptz default now()
);

-- Staff Allowlist Table (Real staff authorization; cannot be self-assigned by clients)
create table if not exists public.staff_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  role text not null check (role in ('admin', 'instructor')) default 'admin',
  is_active boolean not null default true,
  created_at timestamptz default now()
);

-- Core Indexes
create index if not exists idx_batches_course_id on public.batches(course_id);
create index if not exists idx_students_course_id on public.students(course_id);
create index if not exists idx_students_batch_id on public.students(batch_id);
create index if not exists idx_students_admission_no on public.students(admission_no);
create index if not exists idx_payments_student_id on public.payments(student_id);
create index if not exists idx_notifications_created_at on public.notifications(created_at desc);

-- Staff Authorization Helper Function
-- Returns true ONLY if the caller's auth.uid() exists in public.staff_users and is active.
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.staff_users su
    where su.user_id = auth.uid()
      and su.is_active = true
  );
$$;

-- ------------------------------------------------------------------------------
-- INSTRUCTOR HELPER FUNCTIONS: SECURE PIN GENERATION & RESET
-- ------------------------------------------------------------------------------

-- Function: set_student_exam_pin
-- Allows authenticated instructors to set or reset a student's exam PIN.
-- Generates a salted bcrypt hash using crypt(p_pin, gen_salt('bf', 10)).
-- Clears any temporary account lockout.
create or replace function public.set_student_exam_pin(
  p_student_id uuid,
  p_new_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  if not public.is_staff() then
    return jsonb_build_object('success', false, 'message', 'Unauthorized: Staff access required.');
  end if;

  p_new_pin := trim(coalesce(p_new_pin, ''));

  if length(p_new_pin) < 4 or length(p_new_pin) > 10 then
    return jsonb_build_object('success', false, 'message', 'PIN must be between 4 and 10 digits/characters.');
  end if;

  update public.students
  set
    pin_hash = crypt(p_new_pin, gen_salt('bf', 10)),
    failed_join_attempts = 0,
    locked_until = null
  where id = p_student_id;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Student record not found.');
  end if;

  return jsonb_build_object('success', true, 'message', 'Student exam PIN successfully updated.');
end;
$$;

-- Function: unlock_student_account
-- Allows instructors to instantly unlock an account locked by failed attempts.
create or replace function public.unlock_student_account(
  p_student_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  if not public.is_staff() then
    return jsonb_build_object('success', false, 'message', 'Unauthorized: Staff access required.');
  end if;

  update public.students
  set
    failed_join_attempts = 0,
    locked_until = null
  where id = p_student_id;

  if not found then
    return jsonb_build_object('success', false, 'message', 'Student record not found.');
  end if;

  return jsonb_build_object('success', true, 'message', 'Student account unlocked.');
end;
$$;
