-- Param Computers Admission Management System Schema

-- Courses
create table if not exists courses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  fee numeric not null,
  duration_weeks int not null,
  created_at timestamptz default now()
);

-- Batches
create table if not exists batches (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references courses(id) on delete cascade,
  timing text not null,
  start_date date not null,
  seats_total int not null,
  seats_filled int default 0,
  created_at timestamptz default now()
);

-- Students
create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  admission_no text unique not null,
  full_name text not null,
  dob date not null,
  phone text not null,
  email text,
  address text,
  course_id uuid references courses(id),
  batch_id uuid references batches(id),
  photo_url text,
  id_proof_url text,
  status text check (status in ('active','completed','dropped')) default 'active',
  created_at timestamptz default now()
);

-- Payments
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references students(id) on delete cascade,
  amount numeric not null,
  method text not null,
  status text check (status in ('paid','partial','overdue')) not null,
  due_date date,
  paid_at timestamptz,
  created_at timestamptz default now()
);
