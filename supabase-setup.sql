-- PerformTrack Database Setup
-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard → SQL Editor)

-- 1. Employees table
create table employees (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  pin text not null default '1234',
  role text not null default 'employee',
  created_at timestamptz default now()
);

-- 2. Daily entries table
create table daily_entries (
  id uuid default gen_random_uuid() primary key,
  employee_id uuid references employees(id) on delete cascade,
  entry_date date not null default current_date,
  calls integer default 0,
  appointments integer default 0,
  swaps integer default 0,
  records_updated integer default 0,
  notes text,
  created_at timestamptz default now(),
  unique(employee_id, entry_date)
);

-- 3. Enable Row Level Security
alter table employees enable row level security;
alter table daily_entries enable row level security;

-- 4. Policies: allow all operations (internal company tool)
create policy "Allow all on employees" on employees for all using (true) with check (true);
create policy "Allow all on daily_entries" on daily_entries for all using (true) with check (true);

-- 5. Seed employees
insert into employees (name, pin, role) values
  ('Pablo', '0000', 'admin'),
  ('Mateo', '1234', 'employee'),
  ('Alejandro', '1234', 'employee'),
  ('Wendy', '1234', 'employee'),
  ('Aleja', '1234', 'employee'),
  ('Paola', '1234', 'employee'),
  ('Yeimar', '1234', 'employee'),
  ('Santi M', '1234', 'employee'),
  ('Thomas', '1234', 'employee'),
  ('Juan Jose', '1234', 'employee'),
  ('Jose Alejandro', '1234', 'employee'),
  ('Daniel Lopez', '1234', 'employee'),
  ('Daniel Santiago', '1234', 'employee'),
  ('Lukas', '1234', 'employee'),
  ('Marcos', '1234', 'employee'),
  ('Julian', '1234', 'employee'),
  ('Saeli', '1234', 'employee');
