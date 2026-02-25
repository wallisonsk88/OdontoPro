-- Drop existing tables to ensure a clean updated schema
drop table if exists payments cascade;
drop table if exists treatments cascade;
drop table if exists appointments cascade;
drop table if exists patients cascade;
drop table if exists users cascade;
drop table if exists clinics cascade;

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. clinics
create table if not exists clinics (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  plan text not null check (plan in ('basic', 'pro', 'ultra')),
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamp with time zone default now()
);

-- Enable RLS for clinics
alter table clinics enable row level security;

-- 2. users (maps to Supabase Auth)
create table if not exists users (
  id uuid primary key references auth.users(id) on delete cascade,
  clinic_id uuid references clinics(id) on delete cascade not null,
  name text not null,
  email text not null,
  role text not null check (role in ('admin', 'dentist', 'receptionist')),
  created_at timestamp with time zone default now()
);

-- Enable RLS for users
alter table users enable row level security;

-- Create helper function to avoid infinite recursion when querying users table
create or replace function get_auth_clinic_id()
returns uuid
language sql
security definer
set search_path = public
as $$
  select clinic_id from users where id = auth.uid();
$$;

-- Policies for clinics
create policy "Clinics are viewable by users belonging to them or their creator" on clinics
  for select using (id = get_auth_clinic_id() or created_by = auth.uid());

create policy "Authenticated users can create clinics" on clinics
  for insert with check (auth.role() = 'authenticated');

-- Policies for users
create policy "Users can view users in same clinic" on users
  for select using (clinic_id = get_auth_clinic_id());

create policy "Users can check their own profile" on users
  for select using (id = auth.uid());

create policy "Users can insert their own profile" on users
  for insert with check (auth.uid() = id);

-- 3. patients
create table if not exists patients (
  id uuid primary key default uuid_generate_v4(),
  clinic_id uuid references clinics(id) on delete cascade not null,
  name text not null,
  cpf text,
  phone text,
  birth_date date,
  allergies text,
  notes text,
  created_at timestamp with time zone default now()
);

alter table patients enable row level security;
create policy "Patients viewable by clinic users" on patients
  for all using (clinic_id = get_auth_clinic_id());

-- 4. appointments
create table if not exists appointments (
  id uuid primary key default uuid_generate_v4(),
  clinic_id uuid references clinics(id) on delete cascade not null,
  patient_id uuid references patients(id) on delete cascade not null,
  dentist_id uuid references users(id) not null,
  datetime timestamp with time zone not null,
  status text not null check (status in ('scheduled', 'confirmed', 'done', 'canceled')),
  notes text,
  created_at timestamp with time zone default now()
);

alter table appointments enable row level security;
create policy "Appointments viewable by clinic users" on appointments
  for all using (clinic_id = get_auth_clinic_id());

-- 5. treatments
create table if not exists treatments (
  id uuid primary key default uuid_generate_v4(),
  clinic_id uuid references clinics(id) on delete cascade not null,
  patient_id uuid references patients(id) on delete cascade not null,
  dentist_id uuid references users(id) not null,
  tooth_number text,
  surface text,
  procedure_type text not null,
  value numeric(10,2) not null,
  status text not null,
  notes text,
  date timestamp with time zone default now()
);

alter table treatments enable row level security;
create policy "Treatments viewable by clinic users" on treatments
  for all using (clinic_id = get_auth_clinic_id());

-- 6. payments
create table if not exists payments (
  id uuid primary key default uuid_generate_v4(),
  clinic_id uuid references clinics(id) on delete cascade not null,
  patient_id uuid references patients(id) on delete cascade not null,
  treatment_id uuid references treatments(id) on delete set null,
  amount numeric(10,2) not null,
  payment_method text not null,
  installments integer default 1,
  status text not null,
  created_at timestamp with time zone default now()
);

alter table payments enable row level security;
create policy "Payments viewable by clinic users" on payments
  for all using (clinic_id = get_auth_clinic_id());
