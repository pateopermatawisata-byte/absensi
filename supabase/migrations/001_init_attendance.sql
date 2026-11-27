-- 1. Tabel profil perusahaan & branding
create table if not exists public.company_settings (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  address text,
  logo_url text,
  default_timezone text not null default 'Asia/Makassar',
  updated_at timestamptz not null default now()
);

-- 2. Tabel departemen
create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

-- 3. Tabel posisi / lokasi GPS kantor
create table if not exists public.offices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.company_settings(id) on delete cascade,
  name text not null,
  address text,
  latitude double precision not null,
  longitude double precision not null,
  radius_meters integer not null default 100 check (radius_meters > 0),
  max_gps_accuracy_meters integer not null default 100 check (max_gps_accuracy_meters > 0),
  work_start_time time not null default '09:00:00',
  work_end_time time not null default '17:00:00',
  late_grace_minutes integer not null default 15 check (late_grace_minutes >= 0),
  created_at timestamptz not null default now()
);

-- 4. Tabel profil pekerja & hak akses role
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  employee_code text unique,
  full_name text not null,
  email text not null unique,
  position text not null,
  department_id uuid references public.departments(id) on delete set null,
  office_id uuid references public.offices(id) on delete set null,
  role text not null default 'employee' check (role in ('employee', 'admin_manager', 'admin_user')),
  is_remote_allowed boolean not null default false,
  is_active boolean not null default true,
  webauthn_registered boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Tabel log absensi harian (1 baris per pekerja per tanggal kerja)
create table if not exists public.attendance_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  office_id uuid references public.offices(id) on delete set null,
  work_date date not null,
  clock_in_at timestamptz,
  clock_out_at timestamptz,
  in_lat double precision,
  in_lng double precision,
  in_accuracy_m double precision,
  in_distance_m double precision,
  out_lat double precision,
  out_lng double precision,
  out_accuracy_m double precision,
  out_distance_m double precision,
  is_remote_in boolean not null default false,
  is_remote_out boolean not null default false,
  is_late boolean not null default false,
  verification_method text not null default 'webauthn_passkey',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, work_date)
);

-- 6. Preferensi selection box kolom ringkasan laporan
create table if not exists public.report_summary_preferences (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  show_hadir boolean not null default true,
  show_terlambat boolean not null default true,
  show_remote boolean not null default true,
  show_alpha boolean not null default true,
  show_total_jam boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 7. Tabel audit log
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_user_id uuid references public.profiles(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Helper RBAC
create or replace function public.is_admin_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin_user' and is_active = true
  );
$$;

create or replace function public.can_view_reports()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin_user', 'admin_manager') and is_active = true
  );
$$;

-- RPC Clock-In / Clock-Out tervalidasi di server
create or replace function public.record_attendance_event(
  p_action_type text,
  p_office_id uuid,
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m double precision,
  p_distance_m double precision,
  p_is_remote boolean,
  p_credential_id text default null
)
returns public.attendance_logs
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_office public.offices%rowtype;
  v_now timestamptz := now();
  v_tz text;
  v_local_ts timestamp;
  v_work_date date;
  v_is_late boolean := false;
  v_existing public.attendance_logs%rowtype;
  v_result public.attendance_logs%rowtype;
begin
  if v_uid is null then
    raise exception 'Sesi login tidak valid.';
  end if;

  if p_action_type not in ('clock_in', 'clock_out') then
    raise exception 'Tipe absensi tidak valid.';
  end if;

  select * into v_profile from public.profiles where id = v_uid and is_active = true;
  if not found then
    raise exception 'Profil pekerja tidak aktif.';
  end if;

  select * into v_office from public.offices where id = p_office_id;
  if not found then
    raise exception 'Lokasi kantor tidak ditemukan.';
  end if;

  if not v_profile.is_remote_allowed then
    if p_accuracy_m > v_office.max_gps_accuracy_meters then
      raise exception 'Akurasi GPS melebihi batas kantor.';
    end if;
    if p_distance_m > v_office.radius_meters then
      raise exception 'Lokasi di luar radius kantor.';
    end if;
  end if;

  select coalesce(default_timezone, 'Asia/Makassar') into v_tz
  from public.company_settings limit 1;
  v_tz := coalesce(v_tz, 'Asia/Makassar');

  v_local_ts := v_now at time zone v_tz;
  v_work_date := v_local_ts::date;

  if p_action_type = 'clock_in' and not p_is_remote then
    v_is_late := (v_local_ts::time) > (v_office.work_start_time + make_interval(mins => v_office.late_grace_minutes));
  end if;

  select * into v_existing from public.attendance_logs
  where user_id = v_uid and work_date = v_work_date;

  if p_action_type = 'clock_in' then
    if found and v_existing.clock_in_at is not null then
      raise exception 'Anda sudah Clock-In pada tanggal %.', v_work_date;
    end if;

    insert into public.attendance_logs (
      user_id, office_id, work_date, clock_in_at,
      in_lat, in_lng, in_accuracy_m, in_distance_m,
      is_remote_in, is_late, verification_method
    ) values (
      v_uid, v_office.id, v_work_date, v_now,
      p_lat, p_lng, p_accuracy_m, p_distance_m,
      p_is_remote, v_is_late, 'webauthn_passkey'
    )
    on conflict (user_id, work_date) do update set
      clock_in_at = excluded.clock_in_at,
      in_lat = excluded.in_lat,
      in_lng = excluded.in_lng,
      in_accuracy_m = excluded.in_accuracy_m,
      in_distance_m = excluded.in_distance_m,
      is_remote_in = excluded.is_remote_in,
      is_late = excluded.is_late,
      updated_at = now()
    returning * into v_result;
  else
    if not found or v_existing.clock_in_at is null then
      raise exception 'Silakan Clock-In terlebih dahulu.';
    end if;
    if v_existing.clock_out_at is not null then
      raise exception 'Anda sudah Clock-Out pada tanggal %.', v_work_date;
    end if;

    update public.attendance_logs set
      clock_out_at = v_now,
      out_lat = p_lat,
      out_lng = p_lng,
      out_accuracy_m = p_accuracy_m,
      out_distance_m = p_distance_m,
      is_remote_out = p_is_remote,
      updated_at = now()
    where id = v_existing.id
    returning * into v_result;
  end if;

  return v_result;
end;
$$;

-- Aktifkan RLS
alter table public.company_settings enable row level security;
alter table public.departments enable row level security;
alter table public.offices enable row level security;
alter table public.profiles enable row level security;
alter table public.attendance_logs enable row level security;
alter table public.report_summary_preferences enable row level security;
alter table public.audit_logs enable row level security;

-- Policies
create policy "auth_read_company" on public.company_settings
  for select to authenticated using (true);
create policy "admin_user_write_company" on public.company_settings
  for all to authenticated using (public.is_admin_user()) with check (public.is_admin_user());

create policy "auth_read_departments" on public.departments
  for select to authenticated using (true);
create policy "admin_user_write_departments" on public.departments
  for all to authenticated using (public.is_admin_user()) with check (public.is_admin_user());

create policy "auth_read_offices" on public.offices
  for select to authenticated using (true);
create policy "admin_user_write_offices" on public.offices
  for all to authenticated using (public.is_admin_user()) with check (public.is_admin_user());

create policy "read_own_or_admin_profiles" on public.profiles
  for select to authenticated using (id = auth.uid() or public.can_view_reports());
create policy "update_own_biometric_flag" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "admin_user_manage_profiles" on public.profiles
  for all to authenticated using (public.is_admin_user()) with check (public.is_admin_user());

create policy "read_own_or_report_logs" on public.attendance_logs
  for select to authenticated using (user_id = auth.uid() or public.can_view_reports());

create policy "own_summary_prefs" on public.report_summary_preferences
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "admin_user_read_audit" on public.audit_logs
  for select to authenticated using (public.is_admin_user());
create policy "admin_user_insert_audit" on public.audit_logs
  for insert to authenticated with check (public.is_admin_user());