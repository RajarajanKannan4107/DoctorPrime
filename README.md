# DoctorPrime

A consent-based clinic reminder and follow-up system. Doctors and staff work in a web dashboard; patients only use Telegram.

Built for problem statement HLT-AUT-35.

## Problem

Clinics call patients by hand for appointment, medicine, test report and follow-up reminders. DoctorPrime automates the reminders, tracks replies, handles failed messages and escalates missed follow-ups to staff.

## Features

- Separate doctor and staff access, with many doctors supported
- Patient joining by Telegram link or QR code, with consent
- Appointment, medicine (breakfast, lunch, dinner), report and follow-up reminders
- Patient replies: Taken, Skipped, Confirm, Cancel, Reschedule
- Doctor approval or rejection of reschedule requests
- Retries, nudges and staff tasks for missed or failed reminders
- Report delivery through short-lived signed links
- A demo clinic and a built-in tutorial

## Status

The project is moving from WhatsApp (WAHA + n8n) to Telegram. The features above describe the target system.

| Part | State |
|---|---|
| Telegram bot | In development |
| Web apps: join link, QR, WhatsApp removal | In progress |
| Demo home page redesign | In progress |

## Architecture

```
React dashboard  <──>  Supabase (Postgres, Auth, Storage)
                              ▲
                              │
        Supabase Cron ──> Edge Functions <──> Telegram Bot API <──> Patient
```

| Layer | Technology |
|---|---|
| Frontend | React |
| Database, login, files | Supabase |
| Bot | Supabase Edge Functions (TypeScript, grammY) |
| Scheduling | Supabase Cron |

## How it works

1. Staff add a patient.
2. The patient scans the QR code and taps **Start**. A bot cannot message someone using only a phone number.
3. The patient gives consent.
4. Scheduled jobs send reminders.
5. Replies update the dashboard. Missed items become staff tasks.

## Setup

You need Node.js, the Supabase CLI, a Supabase project and a bot token from @BotFather.

```bash
git clone <repo-url>
cd <repo-folder>
npm install
```

Frontend `.env`:

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_BOT_USERNAME=
```

Edge Function secrets:

```bash
supabase link --project-ref <project-ref>
supabase secrets set BOT_TOKEN=... WEBHOOK_SECRET=... CRON_SECRET=...
```

Database and bot:

```bash
supabase db push
supabase functions deploy telegram-webhook --no-verify-jwt
supabase functions deploy jobs --no-verify-jwt
```

`jobs` checks `CRON_SECRET` itself.

Register the webhook:

```bash
curl "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
  -d "url=https://<project-ref>.supabase.co/functions/v1/telegram-webhook" \
  -d "secret_token=<WEBHOOK_SECRET>"
```

Then schedule `jobs` every minute with Supabase Cron, and run the frontend:

```bash
npm run dev
```

## Security and privacy

- Never commit `.env` files, the bot token or the service role key.
- Row Level Security limits each clinic to its own data.
- Patients are messaged only after consent, and `/stop` ends messages.
- The bot gives no medical advice.
- The demo uses clearly labelled sample data.

## Limitations

- Telegram bots get no delivered or read receipts.
- Patients need Telegram and must start the bot themselves.

## Team

| Name | Role |
|---|---|
| Raj | Web apps and integration |
| Omkar | Automation |
| Ganesh | Frontend |
| Likith | Frontend |

## Live links

- App: _add URL_
- Demo: _add URL_
- Bot: _add link_
