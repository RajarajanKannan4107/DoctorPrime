# Deploying DoctorPrime

DoctorPrime is a Vite + React single-page application (`dist/` build output) backed by Supabase.

## 1. One-Time Supabase Setup

1. **Run database migrations** in **Supabase Dashboard → SQL Editor** (project `zuqasielhembpjqotljy`):
   - `supabase/migrations/20261228000000_telegram_join_and_demo.sql`
   - `supabase/migrations/20261230000000_reschedule_and_realtime_fixes.sql`
   - `supabase/realtime_enable.sql`
2. **Enable Anonymous Sign-Ins** (required for `/clinic-demo` visitor isolation):
   - **Authentication → Providers → Anonymous Sign-Ins → Enable**
3. **Add your deployed URL to Auth Redirect URLs**:
   - **Authentication → URL Configuration**:
     - Set **Site URL** to your production URL (e.g. `https://your-app.vercel.app`)
     - Add `https://your-app.vercel.app/**` to **Redirect URLs**

## 2. Environment Variables

Set these in your hosting provider (Vercel, Render, Netlify, or Cloudflare Pages):

| Variable | Value |
| :--- | :--- |
| `VITE_SUPABASE_URL` | `https://zuqasielhembpjqotljy.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Your Supabase publishable/anon key |
| `VITE_BOT_USERNAME` | `doctorprime4107bot` |

## 3. Deploy to Vercel (Recommended)

`vercel.json` is already included with SPA rewrites so routes like `/clinic-demo`, `/dashboard`, and `/patient/:id` work on direct reload.

1. Push your `integration` branch to GitHub.
2. In **Vercel → Add New → Project**, import `RajarajanKannan4107/DoctorPrime`.
3. Select branch `integration` (or merge `integration` into your production branch).
4. Keep **Framework Preset**: `Vite`, **Build Command**: `npm run build`, **Output Directory**: `dist`.
5. Add the three `VITE_*` environment variables above and click **Deploy**.

## 4. Alternative: Deploy as a Render Static Site

`public/_redirects` (`/* /index.html 200`) is already included for Render Static Sites / Netlify / Cloudflare Pages.

1. In **Render → New → Static Site**, connect `RajarajanKannan4107/DoctorPrime` (`integration` branch).
2. Set **Build Command**: `npm install && npm run build` and **Publish Directory**: `dist`.
3. Add the three `VITE_*` environment variables and deploy.
