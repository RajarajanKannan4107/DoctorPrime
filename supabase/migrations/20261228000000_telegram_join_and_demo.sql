-- Telegram join links & status tracking for official patients + isolated demo workspace.
-- NOTE: Existing WhatsApp/WAHA columns (doctors.waha_session, doctors.whatsapp_number,
-- patients.waha_lid, patients.whatsapp_verified, reminders.waha_message_id,
-- activity_log.waha_event_id) are intentionally kept intact and NOT dropped here.

create extension if not exists pgcrypto with schema extensions;

-- 1. Official patients table additions
alter table public.patients
  add column if not exists join_token text,
  add column if not exists join_token_expires_at timestamptz,
  add column if not exists telegram_chat_id text,
  add column if not exists telegram_username text,
  add column if not exists telegram_status text not null default 'not_joined',
  add column if not exists telegram_joined_at timestamptz,
  add column if not exists telegram_stopped_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'patients_telegram_status_check'
      and conrelid = 'public.patients'::regclass
  ) then
    alter table public.patients
      add constraint patients_telegram_status_check
      check (telegram_status in ('not_joined', 'joined', 'stopped'));
  end if;
end
$$;

create unique index if not exists patients_join_token_uidx
  on public.patients (join_token)
  where join_token is not null;

create unique index if not exists patients_telegram_chat_id_uidx
  on public.patients (telegram_chat_id)
  where telegram_chat_id is not null;

-- 2. Official reminders & activity log additions
alter table public.reminders
  add column if not exists telegram_message_id text;

alter table public.activity_log
  add column if not exists telegram_update_id text;

create unique index if not exists activity_log_telegram_update_id_uidx
  on public.activity_log (telegram_update_id)
  where telegram_update_id is not null;

-- 3. Separate demo tables (strictly isolated per anonymous/authenticated visitor via RLS)
create table if not exists public.demo_patients (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid not null default auth.uid(),
  full_name text not null,
  phone_number text,
  care_note text,
  join_token text,
  join_token_expires_at timestamptz,
  telegram_chat_id text,
  telegram_username text,
  telegram_status text not null default 'not_joined'
    check (telegram_status in ('not_joined', 'joined', 'stopped')),
  telegram_joined_at timestamptz,
  telegram_stopped_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists demo_patients_join_token_uidx
  on public.demo_patients (join_token)
  where join_token is not null;

create index if not exists demo_patients_visitor_id_idx
  on public.demo_patients (visitor_id, created_at desc);

alter table public.demo_patients enable row level security;
grant select, insert, update, delete on table public.demo_patients to authenticated;

drop policy if exists "demo_patients_visitor_select" on public.demo_patients;
create policy "demo_patients_visitor_select"
  on public.demo_patients for select
  to authenticated
  using (visitor_id = auth.uid());

drop policy if exists "demo_patients_visitor_insert" on public.demo_patients;
create policy "demo_patients_visitor_insert"
  on public.demo_patients for insert
  to authenticated
  with check (visitor_id = auth.uid());

drop policy if exists "demo_patients_visitor_update" on public.demo_patients;
create policy "demo_patients_visitor_update"
  on public.demo_patients for update
  to authenticated
  using (visitor_id = auth.uid())
  with check (visitor_id = auth.uid());

drop policy if exists "demo_patients_visitor_delete" on public.demo_patients;
create policy "demo_patients_visitor_delete"
  on public.demo_patients for delete
  to authenticated
  using (visitor_id = auth.uid());

create table if not exists public.demo_reminders (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid not null,
  demo_patient_id uuid not null references public.demo_patients(id) on delete cascade,
  reminder_type text not null default 'demo_check_in',
  message_text text not null,
  delivery_status text not null default 'pending',
  reply_status text not null default 'none',
  telegram_message_id text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists demo_reminders_visitor_idx
  on public.demo_reminders (visitor_id, created_at desc);

alter table public.demo_reminders enable row level security;
grant select on table public.demo_reminders to authenticated;

drop policy if exists "demo_reminders_visitor_select" on public.demo_reminders;
create policy "demo_reminders_visitor_select"
  on public.demo_reminders for select
  to authenticated
  using (visitor_id = auth.uid());

-- 4. Server-side secure join token RPCs (32-char CSPRNG hex, 7-day expiry)
create or replace function public.ensure_patient_join_token(
  p_patient_id uuid,
  p_force boolean default false
)
returns table (
  id uuid,
  join_token text,
  join_token_expires_at timestamptz,
  telegram_status text
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_doctor_id uuid;
  v_row public.patients%rowtype;
  v_new_token text;
  v_new_expiry timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  v_doctor_id := public.my_doctor_id();
  if v_doctor_id is null then
    raise exception 'No clinic associated with this account';
  end if;

  select * into v_row
  from public.patients p
  where p.id = p_patient_id
    and p.doctor_id = v_doctor_id
  for update;

  if not found then
    raise exception 'Patient not found';
  end if;

  if p_force
     or v_row.join_token is null
     or v_row.join_token_expires_at is null
     or v_row.join_token_expires_at <= now() then
    v_new_token := encode(extensions.gen_random_bytes(16), 'hex');
    v_new_expiry := now() + interval '7 days';

    update public.patients p
    set join_token = v_new_token,
        join_token_expires_at = v_new_expiry
    where p.id = p_patient_id
    returning * into v_row;
  end if;

  return query
  select v_row.id, v_row.join_token, v_row.join_token_expires_at, v_row.telegram_status;
end;
$$;

grant execute on function public.ensure_patient_join_token(uuid, boolean) to authenticated;

create or replace function public.ensure_demo_patient_join_token(
  p_demo_patient_id uuid,
  p_force boolean default false
)
returns table (
  id uuid,
  join_token text,
  join_token_expires_at timestamptz,
  telegram_status text
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.demo_patients%rowtype;
  v_new_token text;
  v_new_expiry timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_row
  from public.demo_patients dp
  where dp.id = p_demo_patient_id
    and dp.visitor_id = auth.uid()
  for update;

  if not found then
    raise exception 'Demo patient not found';
  end if;

  if p_force
     or v_row.join_token is null
     or v_row.join_token_expires_at is null
     or v_row.join_token_expires_at <= now() then
    v_new_token := encode(extensions.gen_random_bytes(16), 'hex');
    v_new_expiry := now() + interval '7 days';

    update public.demo_patients dp
    set join_token = v_new_token,
        join_token_expires_at = v_new_expiry
    where dp.id = p_demo_patient_id
    returning * into v_row;
  end if;

  return query
  select v_row.id, v_row.join_token, v_row.join_token_expires_at, v_row.telegram_status;
end;
$$;

grant execute on function public.ensure_demo_patient_join_token(uuid, boolean) to authenticated;

-- Refresh PostgREST schema cache immediately
notify pgrst, 'reload schema';
