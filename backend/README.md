# DoctorPrime WhatsApp Backend

Minimal Express backend whose sole responsibility is linking each doctor's WhatsApp account via WAHA (`doctors.waha_session` and `doctors.whatsapp_number`).

## Routes

Every route requires `Authorization: Bearer <supabase_access_token>` and is restricted to users present in `doctors` (`doctors.id = auth.users.id`) and **not** present in `staff`.

- `POST /whatsapp/connect` — Creates the doctor's WAHA session (`doctors.waha_session`) if missing and starts it (safe to call twice; rate-limited). If `N8N_INBOUND_URL` / `N8N_ACK_URL` are set in `.env`, configures or updates session webhooks (`PUT /api/sessions/{session}`) without requiring a new QR scan; empty values leave existing webhooks untouched.
- `GET /whatsapp/qr` — Returns `{ qr, mimetype, data }` only while WAHA status is `SCAN_QR_CODE` (`409` otherwise).
- `GET /whatsapp/status` — Returns `{ status, whatsapp_number }` where `status` is `"not_connected" | "waiting" | "connected" | "failed"`. When `"connected"`, saves `doctors.whatsapp_number` as `91XXXXXXXXXX`.
- `POST /whatsapp/disconnect` — Logs out the doctor's WAHA session and returns `{ status: "not_connected" }`.

## 1. Run WAHA with Docker

```bash
docker run -d \
  --name waha \
  --restart unless-stopped \
  -p 3000:3000 \
  -e WAHA_API_KEY=waha_doctorprime_secret_123 \
  -v "$(pwd)/waha-sessions:/app/.sessions" \
  devlikeapro/waha
```

Verify WAHA is running:

```bash
curl -H "X-Api-Key: waha_doctorprime_secret_123" http://localhost:3000/api/server/version
```

## 2. Configure & Run Backend

```bash
cd backend
cp .env.example .env
# Fill in SUPABASE_URL, SUPABASE_SECRET_KEY, FRONTEND_URL, WAHA_URL, WAHA_API_KEY
npm install
npm start
```

For local development with auto-reload:

```bash
npm run dev
```

## 3. Run Tests (WAHA mocked)

```bash
npm test
```

## 4. React Fetch Example (stops polling once connected)

```jsx
import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";

const API_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:3001";

export function useWhatsAppLink() {
  const [status, setStatus] = useState("not_connected");
  const [qr, setQr] = useState(null);
  const [whatsappNumber, setWhatsappNumber] = useState(null);
  const [error, setError] = useState(null);

  async function authedFetch(path, options = {}) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error("Not signed in");

    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || "Request failed");
    return body;
  }

  async function connect() {
    setError(null);
    const data = await authedFetch("/whatsapp/connect", { method: "POST" });
    setStatus(data.status);
  }

  async function disconnect() {
    setError(null);
    await authedFetch("/whatsapp/disconnect", { method: "POST" });
    setStatus("not_connected");
    setQr(null);
    setWhatsappNumber(null);
  }

  // Poll status & QR only while waiting; stop polling once connected (or failed/not_connected).
  useEffect(() => {
    if (status !== "waiting") return;

    let cancelled = false;
    const poll = async () => {
      try {
        const s = await authedFetch("/whatsapp/status");
        if (cancelled) return;
        setStatus(s.status);

        if (s.status === "connected") {
          setWhatsappNumber(s.whatsapp_number);
          setQr(null);
          return; // Stops polling via effect cleanup on status change
        }

        if (s.status === "waiting") {
          try {
            const qrRes = await authedFetch("/whatsapp/qr");
            if (!cancelled) setQr(qrRes.qr);
          } catch {
            // Session may still be in STARTING before SCAN_QR_CODE is ready
          }
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    };

    poll();
    const id = setInterval(poll, 3000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [status]);

  return { status, qr, whatsappNumber, error, connect, disconnect };
}
```
