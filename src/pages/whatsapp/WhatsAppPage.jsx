import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, MessageSquare, QrCode, RefreshCw, Unplug } from "lucide-react";
import toast from "react-hot-toast";
import ClinicShell from "../../components/ClinicShell.jsx";
import { useAuth } from "../../context/AuthContext";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3001").replace(/\/+$/, "");
const WHATSAPP_DEMO = import.meta.env.VITE_WHATSAPP_DEMO === "true";
const WHATSAPP_DEMO_NUMBER = String(import.meta.env.VITE_WHATSAPP_DEMO_NUMBER || "").trim();

function maskPhoneNumber(number) {
  const digits = number.replace(/\D/g, "");
  if (digits.length < 6) return "••••••";
  const visibleStart = `+${digits.slice(0, 2)} ${digits.slice(2, 4)}••`;
  const visibleEnd = digits.slice(-4);
  return `${visibleStart} ••${visibleEnd}`;
}

export default function WhatsAppPage() {
  const { session, role } = useAuth();
  const [status, setStatus] = useState("checking");
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [qr, setQr] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const refreshInFlightRef = useRef(false);

  async function apiRequest(path, options = {}) {
    const response = await fetch(`${API_URL}/whatsapp${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${session?.access_token}`,
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `WhatsApp request failed (${response.status})`);
    return body;
  }

  async function refreshStatus({ loadQr = false } = {}) {
    if (refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    try {
      setError("");
      const body = await apiRequest("/status");
      setStatus(body.status);
      setStatusLoaded(true);
      if (body.status === "connected") {
        setQr("");
      } else if (loadQr && body.status !== "connected") {
        try {
          const qrBody = await apiRequest("/qr");
          setQr(qrBody.qr || qrBody.base64 || qrBody.image || "");
        } catch (qrError) {
          if (!qrError.message.includes("QR code")) setError(qrError.message);
        }
      }
    } catch (err) {
      setError(err.message || "Unable to get WhatsApp status.");
      setStatusLoaded(true);
    } finally {
      refreshInFlightRef.current = false;
    }
  }

  useEffect(() => {
    if (WHATSAPP_DEMO) return undefined;
    if (!session?.access_token) return undefined;
    refreshStatus();
    return undefined;
  }, [session?.access_token]);

  async function connect() {
    if (role !== "doctor") {
      setError("Only doctors can connect WhatsApp.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await apiRequest("/connect", { method: "POST", body: "{}" });
      await refreshStatus({ loadQr: true });
    } catch (err) {
      setError(err.message || "Unable to connect WhatsApp.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyConnection() {
    setVerifying(true);
    setError("");
    try {
      const body = await apiRequest("/status");
      setStatus(body.status);
      setStatusLoaded(true);
      if (body.status === "connected") {
        setQr("");
        toast.success("WhatsApp connected");
      } else if (body.status === "waiting") {
        setError("WhatsApp is not connected yet. Scan the QR code, then press Verify again.");
      } else if (body.status === "failed") {
        setError("WhatsApp reported a failed session. Reconnect to generate a new QR code.");
      } else {
        setError("WhatsApp is not connected yet.");
      }
    } catch (err) {
      setError(err.message || "Unable to verify WhatsApp.");
    } finally {
      setVerifying(false);
    }
  }

  async function disconnect() {
    setLoading(true);
    setError("");
    try {
      await apiRequest("/disconnect", { method: "POST", body: "{}" });
      setStatus("not_connected");
      setStatusLoaded(true);
      setQr("");
      toast.success("WhatsApp disconnected");
    } catch (err) {
      setError(err.message || "Unable to disconnect WhatsApp.");
    } finally {
      setLoading(false);
    }
  }

  async function getFreshQr() {
    setLoading(true);
    setError("");
    setQr("");
    try {
      await apiRequest("/disconnect", { method: "POST", body: "{}" });
      await apiRequest("/connect", { method: "POST", body: "{}" });
      await refreshStatus({ loadQr: true });
    } catch (err) {
      setError(err.message || "Unable to get a fresh QR code.");
    } finally {
      setLoading(false);
    }
  }

  const effectiveStatus = WHATSAPP_DEMO ? "connected" : status;

  return (
    <ClinicShell section="Connections" title="WhatsApp" activeNav="whatsapp">
      <div className="page-heading">
        <div>
          <p className="eyebrow">WHATSAPP CONNECTION</p>
          <h1>Clinic WhatsApp</h1>
          <p className="page-subtitle">Link your clinic WhatsApp number to send appointment and medication reminders.</p>
        </div>
        {!WHATSAPP_DEMO && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => refreshStatus()}
            disabled={loading || verifying}
          >
            <RefreshCw size={14} />
            <span>Check status</span>
          </button>
        )}
      </div>

      <div className="wa-grid">
        <section className="whatsapp-card">
          <div className="whatsapp-card-heading">
            <div>
              <h2>Session status</h2>
              <p>Managed via your clinic WAHA bridge.</p>
            </div>
            <span className={`wa-status-pill wa-status-${effectiveStatus}`}>
              {effectiveStatus.replaceAll("_", " ")}
            </span>
          </div>

          {error && <p className="form-message is-error" role="alert">{error}</p>}

          {WHATSAPP_DEMO ? (
            <div className="wa-state-box">
              <span className="wa-state-icon is-connected"><CheckCircle2 size={24} /></span>
              <strong>WhatsApp is connected</strong>
              <p>Demo session active ({maskPhoneNumber(WHATSAPP_DEMO_NUMBER)})</p>
            </div>
          ) : !statusLoaded ? (
            <div className="whatsapp-status-loading" role="status">
              <span className="whatsapp-status-spinner" aria-hidden="true" />
              <div>
                <strong>Checking WhatsApp status</strong>
                <p>Confirming the clinic session…</p>
              </div>
            </div>
          ) : status === "connected" ? (
            <div className="wa-state-box">
              <span className="wa-state-icon is-connected"><CheckCircle2 size={24} /></span>
              <strong>WhatsApp is connected</strong>
              <p>Your clinic session is online and ready to send automated patient reminders.</p>
              <div className="wa-action-row">
                <button
                  className="btn btn-danger btn-sm"
                  type="button"
                  onClick={disconnect}
                  disabled={loading}
                >
                  <Unplug size={15} />
                  <span>{loading ? "Disconnecting…" : "Disconnect session"}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="wa-state-box">
              {qr ? (
                <>
                  <span className="wa-state-icon"><QrCode size={22} /></span>
                  <strong>Scan the QR code</strong>
                  <p>Scan with WhatsApp on your clinic phone, then press Verify connection.</p>
                  {qr.startsWith("data:image") || qr.startsWith("http") ? (
                    <div className="wa-qr-frame">
                      <img src={qr} alt="WhatsApp QR code" />
                    </div>
                  ) : (
                    <p>{qr}</p>
                  )}
                  <div className="wa-action-row">
                    <button
                      className="btn btn-primary"
                      type="button"
                      onClick={verifyConnection}
                      disabled={verifying}
                    >
                      <CheckCircle2 size={16} />
                      <span>{verifying ? "Verifying…" : "Verify connection"}</span>
                    </button>
                    <button
                      className="btn btn-secondary"
                      type="button"
                      onClick={getFreshQr}
                      disabled={loading}
                    >
                      <RefreshCw size={15} />
                      <span>{loading ? "Refreshing QR…" : "Get fresh QR"}</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="wa-state-icon"><MessageSquare size={22} /></span>
                  <strong>
                    {status === "failed" ? "WhatsApp session needs reconnecting" : "WhatsApp is not connected"}
                  </strong>
                  <p>
                    {status === "failed"
                      ? "The previous session failed. Reconnect to generate a fresh QR code."
                      : "Connect the clinic WhatsApp session to enable automated reminders."}
                  </p>
                  <div className="wa-action-row">
                    <button
                      className="btn btn-primary"
                      type="button"
                      onClick={connect}
                      disabled={loading || role !== "doctor"}
                    >
                      <QrCode size={16} />
                      <span>{loading ? "Loading QR…" : "Connect WhatsApp"}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        <aside className="whatsapp-card">
          <h2>How linking works</h2>
          <p className="card-description">Three quick steps on your clinic phone.</p>
          <ol className="wa-steps">
            <li>
              <span className="wa-step-num">1</span>
              <div>
                <strong>Open Linked Devices</strong>
                <p>On your clinic phone, open WhatsApp → Settings (or ⋮ menu) → Linked Devices.</p>
              </div>
            </li>
            <li>
              <span className="wa-step-num">2</span>
              <div>
                <strong>Scan the QR code</strong>
                <p>Click Connect WhatsApp to display the QR code and scan it with your phone camera.</p>
              </div>
            </li>
            <li>
              <span className="wa-step-num">3</span>
              <div>
                <strong>Verify session</strong>
                <p>Press Verify connection so DoctorPrime confirms your clinic session is active.</p>
              </div>
            </li>
          </ol>
        </aside>
      </div>
    </ClinicShell>
  );
}
