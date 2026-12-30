-- Reschedule visibility, doctor_id backfill/trigger, and report update/notification policies.
-- Safe and idempotent to run in Supabase SQL Editor.

-- 1. Auto-fill doctor_id on reschedule_requests if omitted by the Telegram bot
create or replace function public.fill_reschedule_request_doctor_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.doctor_id is null and new.appointment_id is not null then
    select a.doctor_id into new.doctor_id
    from public.appointments a
    where a.id = new.appointment_id;
  end if;

  if new.doctor_id is null and new.patient_id is not null then
    select p.doctor_id into new.doctor_id
    from public.patients p
    where p.id = new.patient_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_reschedule_requests_fill_doctor_id on public.reschedule_requests;
create trigger trg_reschedule_requests_fill_doctor_id
  before insert on public.reschedule_requests
  for each row
  execute function public.fill_reschedule_request_doctor_id();

-- Backfill any existing reschedule_requests missing doctor_id
update public.reschedule_requests rr
set doctor_id = coalesce(
  (select a.doctor_id from public.appointments a where a.id = rr.appointment_id),
  (select p.doctor_id from public.patients p where p.id = rr.patient_id)
)
where rr.doctor_id is null;

-- 2. Ensure doctors/staff can view & decide reschedule_requests linked to their clinic patients
drop policy if exists "reschedule_requests_clinic_select" on public.reschedule_requests;
create policy "reschedule_requests_clinic_select"
  on public.reschedule_requests for select
  to authenticated
  using (
    doctor_id = public.my_doctor_id()
    or exists (
      select 1 from public.patients p
      where p.id = reschedule_requests.patient_id
        and p.doctor_id = public.my_doctor_id()
    )
  );

drop policy if exists "reschedule_requests_clinic_update" on public.reschedule_requests;
create policy "reschedule_requests_clinic_update"
  on public.reschedule_requests for update
  to authenticated
  using (
    doctor_id = public.my_doctor_id()
    or exists (
      select 1 from public.patients p
      where p.id = reschedule_requests.patient_id
        and p.doctor_id = public.my_doctor_id()
    )
  )
  with check (
    doctor_id = public.my_doctor_id()
    or exists (
      select 1 from public.patients p
      where p.id = reschedule_requests.patient_id
        and p.doctor_id = public.my_doctor_id()
    )
  );

-- 3. Allow doctors/staff to queue outbound confirmation/decline/report messages in reminders
drop policy if exists "reminders_clinic_insert" on public.reminders;
create policy "reminders_clinic_insert"
  on public.reminders for insert
  to authenticated
  with check (
    (doctor_id = public.my_doctor_id() or doctor_id is null)
    and exists (
      select 1 from public.patients p
      where p.id = reminders.patient_id
        and p.doctor_id = public.my_doctor_id()
    )
  );

-- 4. Allow doctors to update reports created in the Report Editor
drop policy if exists "reports_doctor_update" on public.reports;
create policy "reports_doctor_update"
  on public.reports for update
  to authenticated
  using (doctor_id = public.my_doctor_id() and public.is_doctor())
  with check (doctor_id = public.my_doctor_id() and public.is_doctor());

-- Refresh PostgREST schema cache
notify pgrst, 'reload schema';
