# DoctorPrime Telegram Bot Contract

This document defines the database contract between the DoctorPrime web app (official clinic portal + isolated clinic demo) and the Telegram bot service.

## 1. Environment Variables

- **Web app (`.env`)**:
  - `VITE_SUPABASE_URL` — Supabase project URL.
  - `VITE_SUPABASE_PUBLISHABLE_KEY` — Supabase publishable/anon key.
  - `VITE_BOT_USERNAME` — Telegram bot username without `@` (currently `doctorprime4107bot`; builds `https://t.me/doctorprime4107bot?start=<join_token>`).
- **Bot service (server-side only, never exposed to browser)**:
  - `TELEGRAM_BOT_TOKEN` — Bot token from `@BotFather`.
  - `SUPABASE_URL` — Same Supabase project URL.
  - `SUPABASE_SECRET_KEY` — Supabase service-role key (required to bypass RLS when resolving `/start <token>` and updating `patients` / `demo_patients` / `reminders` / `demo_reminders`).

## 2. Keeping Official and Demo Data Separate

Official clinic records and public demo records live in **separate tables**:

| Environment | Patient table | Reminder activity table | Who writes patient rows |
| :--- | :--- | :--- | :--- |
| Official clinics | `public.patients` | `public.reminders` | Authenticated doctors & staff (`doctor_id`) |
| Interactive demo | `public.demo_patients` | `public.demo_reminders` | Anonymous / authenticated demo visitors (`visitor_id = auth.uid()`) |

- Demo sample patients shown in the UI (`Sample Patient A/B/C`) are static read-only examples with no database rows, no join tokens, and must **never** be messaged.
- Visitors on `/clinic-demo` are isolated by `visitor_id = auth.uid()` under Postgres RLS. The bot must preserve `visitor_id` when inserting into `public.demo_reminders` and never mix `demo_patients` rows with `public.patients`.

## 3. Join Token Format & Link Lifecycle

- **Deep link URL**:
  `https://t.me/<VITE_BOT_USERNAME>?start=<join_token>`
- **Token format**:
  - 32-character lowercase hexadecimal string generated from 16 cryptographically random bytes (`encode(extensions.gen_random_bytes(16), 'hex')` in Postgres, or `crypto.getRandomValues` fallback).
  - Contains only `[0-9a-f]`, safely within Telegram's 64-character `start` parameter limit.
- **Expiry**:
  - Stored in `join_token_expires_at` (`timestamptz`), defaulted to **7 days** from creation or regeneration.
- **Generation & regeneration (Web App)**:
  - Official patients: calls `public.ensure_patient_join_token(p_patient_id, p_force)`.
  - Demo patients: calls `public.ensure_demo_patient_join_token(p_demo_patient_id, p_force)`.
  - If `join_token` is `null` or `join_token_expires_at <= now()`, a new token is created automatically when opening the "Telegram link" popup. Clicking **Regenerate link** calls the RPC with `p_force = true`, invalidating the previous token.

## 4. Tables, Columns, and Statuses

### A. `public.patients` (Official) and `public.demo_patients` (Demo)

Both tables share the same Telegram columns and status values:

| Column | Type | Web app reads/writes | Bot reads/writes | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | Read / Insert | Read | Primary key |
| `join_token` | `text` (unique) | Read / Write (via RPC) | Read | Lookup key on `/start <token>` |
| `join_token_expires_at` | `timestamptz` | Read / Write (via RPC) | Read | Reject `/start` if expired (`<= now()`) |
| `telegram_chat_id` | `text` (unique in `patients`) | Read | **Write** on `/start` | Telegram `message.chat.id::text` |
| `telegram_username` | `text` | Read | **Write** on `/start` | Telegram `from.username` (optional) |
| `telegram_status` | `text` (`'not_joined' \| 'joined' \| 'stopped'`) | Read | **Write** | Default `'not_joined'` |
| `telegram_joined_at` | `timestamptz` | Read | **Write** on `/start` | Set when status becomes `'joined'` |
| `telegram_stopped_at` | `timestamptz` | Read | **Write** on `/stop` or 403 | Set when status becomes `'stopped'` |
| `consent_status` (`patients` only) | `text` (`'pending' \| 'granted' \| 'opted_out'`) | Read / Write | Read / **Write** (optional) | Official reminders require `'granted'` |

#### Canonical `telegram_status` values

| DB value | Web UI label | Meaning |
| :--- | :--- | :--- |
| `'not_joined'` | `Not joined` | Patient has not started the bot with a valid token yet |
| `'joined'` | `Joined` | Patient ran `/start <valid_token>` and `telegram_chat_id` is linked |
| `'stopped'` | `Stopped` | Patient ran `/stop` or blocked the bot (HTTP 403 from Telegram API) |

### B. What the Bot Must Do on Telegram Events

1. **On `/start <token>`**:
   - Trim `<token>`. Reject empty tokens with a brief instruction asking the patient to scan the clinic's QR code again.
   - Look up `<token>` in `public.patients` first; if not found, check `public.demo_patients`.
   - Verify `join_token_expires_at > now()`. If expired or not found, reply asking the patient to request a fresh QR code from the clinic.
   - On match:
     - Update the matched row (`patients` or `demo_patients`):
       - `telegram_chat_id = String(chat.id)`
       - `telegram_username = from.username || null`
       - `telegram_status = 'joined'`
       - `telegram_joined_at = now()`
       - `telegram_stopped_at = null`
       - (Optional on `patients` if onboarding grants consent: update `consent_status = 'granted'` only if appropriate for clinic policy, or keep clinic-controlled consent separate).
     - Reply confirming the clinic connection (for `demo_patients`, optionally send a welcome check-in and log it in `demo_reminders`).
     - For `patients`, optionally append an entry to `public.activity_log` with `telegram_update_id = String(update.update_id)` for idempotency.

2. **On `/stop` (or Telegram 403 Forbidden when sending)**:
   - Find matching rows in `public.patients` and/or `public.demo_patients` by `telegram_chat_id`.
   - Update:
     - `telegram_status = 'stopped'`
     - `telegram_stopped_at = now()`
   - For `public.patients`, also consider setting `consent_status = 'opted_out'` if `/stop` represents full opt-out so database triggers stop queuing reminders.
   - Do not send further messages while `telegram_status = 'stopped'`.

3. **Sending Reminders (`public.reminders` & `public.demo_reminders`)**:
   - **Official `public.reminders`**:
     - Only send when the linked `patients` row has `telegram_status = 'joined'`, `telegram_chat_id IS NOT NULL`, and `consent_status = 'granted'`.
     - Update `delivery_status` (`'pending'` → `'sent'` / `'delivered'` / `'failed'`), `sent_at`, `retry_count`, and `telegram_message_id`.
     - On patient reply/callback button, update `reply_status` (e.g. `'confirmed'`, `'taken'`, `'rescheduled'`, `'concern'`, `'declined'`) and insert follow-up `tasks` / `reschedule_requests` as required by clinic rules.
   - **Demo `public.demo_reminders`**:
     - Read by `/clinic-demo` scoped to `visitor_id = auth.uid()`.
     - The web app **never** creates fake `demo_reminders`. Any row inserted by the bot must include `visitor_id` copied from the parent `demo_patients.visitor_id`, `demo_patient_id`, `message_text`, `delivery_status`, `reply_status`, `telegram_message_id`, and `sent_at`.

4. **Idempotency (`public.activity_log`)**:
   - `public.activity_log.telegram_update_id` has a unique partial index (`activity_log_telegram_update_id_uidx`). Insert `String(update.update_id)` to avoid processing duplicate Telegram webhook deliveries.

## 5. Rescheduling Flow (`public.reschedule_requests` & `public.appointments`)

When a patient replies to an appointment reminder on Telegram asking to reschedule:

1. **Bot writes a pending request to `public.reschedule_requests`**:
   - Required columns:
     - `appointment_id` — UUID of the target row in `public.appointments`.
     - `patient_id` — UUID of the patient in `public.patients`.
     - `doctor_id` — UUID of the clinic doctor.
     - `reminder_id` — UUID of the reminder that prompted the reply (if available).
     - `preferred_slot_text` — Raw text or button choice from the patient (e.g., `"Tomorrow 5:00 PM"` or `"Friday morning"`).
     - `new_scheduled_at` — Optional ISO `timestamptz` if the bot parsed a concrete timestamp.
     - `decision_deadline_at` — Optional ISO `timestamptz` deadline for clinic review.
     - `status` — `'pending'`.
   - Also update the originating `public.reminders.reply_status` (e.g. `'reschedule_requested'`).

2. **Doctor reviews in DoctorPrime web app**:
   - Pending requests appear in realtime on:
     - Dedicated **Reschedules** workspace view (`/dashboard?view=reschedules`) with sidebar badge.
     - Clinic Overview (`/dashboard`) → Reschedule alert banner, **Pending reschedules** card & **What needs attention → Reschedules** tab.
     - Recovery Queue (`/followups`) → **Reschedules** filter.
     - Patient Record (`/patient/:id`) → **Reschedule requests** section.
   - Clicking **Confirm** or **Decline** opens a modal showing the current visit time, the patient's Telegram slot text, a confirmed `datetime-local` picker (for Confirm), and an editable **Telegram message to patient**. Submitting calls `public.decide_reschedule(p_id, p_approve, p_new_time)` and queues an immediate notification row in `public.reminders` (`delivery_status = 'pending'`, `scheduled_at = now()`) if one was not already created by the RPC.
   - Doctors can also directly reschedule or cancel any scheduled appointment from **Upcoming appointments** on `/dashboard` or **Appointments** on `/patient/:id` (`appointments.scheduled_at` / `appointments.status`).

3. **Bot notifies the patient on Telegram**:
   - Poll or subscribe on `public.reminders` (`delivery_status = 'pending'`, `scheduled_at <= now()`) **and/or** `public.reschedule_requests` (`status` changing from `'pending'` to `'approved'` or `'rejected'`).
   - Note: When the web app queues the immediate confirmation/decline row in `public.reminders`, sending pending `public.reminders` rows automatically delivers the doctor's exact confirmation or decline message to `patients.telegram_chat_id` (and updates `delivery_status` to `'sent'` / `'delivered'`, preventing duplicates!).

## 6. Legacy WhatsApp/WAHA Columns (Retained — Do Not Drop Yet)

The web apps no longer read or write these columns, and they remain in Postgres for safe migration cleanup later:

- `public.doctors.waha_session`
- `public.doctors.whatsapp_number`
- `public.patients.waha_lid`
- `public.patients.whatsapp_verified`
- `public.reminders.waha_message_id`
- `public.activity_log.waha_event_id`
