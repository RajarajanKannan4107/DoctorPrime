import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import logoUrl from "../../assets/doctorprime-logo.png";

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

  if (WHATSAPP_DEMO) {
    return (
      <div className="whatsapp-page">
        <header className="whatsapp-header">
          <Link className="whatsapp-brand" to="/">
            <img src={logoUrl} alt="DoctorPrime" />
          </Link>
          <Link className="whatsapp-dashboard-link" to="/dashboard">Dashboard</Link>
        </header>
        <main className="whatsapp-content">
          <section className="whatsapp-card">
            <div className="whatsapp-card-heading">
              <div>
                <p className="whatsapp-eyebrow">WHATSAPP CONNECTION</p>
                <h1>Clinic WhatsApp</h1>
              </div>
              <span className="status-pill status-connected">Connected</span>
            </div>
            <div className="empty-state">
              <strong>WhatsApp is connected</strong>
              <p>{maskPhoneNumber(WHATSAPP_DEMO_NUMBER)}</p>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="whatsapp-page">
      <header className="whatsapp-header">
        <Link className="whatsapp-brand" to="/">
          <img src={logoUrl} alt="DoctorPrime" />
        </Link>
        <Link className="whatsapp-dashboard-link" to="/dashboard">Dashboard</Link>
      </header>
      <main className="whatsapp-content">
        <section className="whatsapp-card">
          <div className="whatsapp-card-heading">
            <div>
              <p className="whatsapp-eyebrow">WHATSAPP CONNECTION</p>
              <h1>Clinic WhatsApp</h1>
            </div>
            <span className={`status-pill status-${status}`}>{status.replaceAll("_", " ")}</span>
          </div>

          {error && <p className="form-message is-error" role="alert">{error}</p>}

          {!statusLoaded ? (
            <div className="whatsapp-status-loading" role="status">
              <span className="whatsapp-status-spinner" aria-hidden="true" />
              <div>
                <strong>Checking WhatsApp status</strong>
                <p>Confirming the clinic session…</p>
              </div>
            </div>
          ) : status === "connected" ? (
            <div className="empty-state">
              <strong>WhatsApp is connected</strong>
              <button className="whatsapp-button whatsapp-button-secondary" type="button" onClick={disconnect} disabled={loading}>
                Disconnect
              </button>
            </div>
          ) : (
            <div className="empty-state">
              {qr ? (
                <>
                  <strong>Scan the QR code</strong>
                  {qr.startsWith("data:image") || qr.startsWith("http") ? (
                    <img src={qr} alt="WhatsApp QR code" style={{ maxWidth: 300 }} />
                  ) : (
                    <p>{qr}</p>
                  )}
                </>
              ) : (
                <>
                  <strong>{status === "failed" ? "WhatsApp session needs reconnecting" : "WhatsApp is not connected"}</strong>
                  <p>{status === "failed"
                    ? "The previous session failed. Reconnect it to create a new QR code."
                    : "Connect the clinic WhatsApp session to continue."}</p>
                </>
              )}
              {!qr && (
                <button className="whatsapp-button whatsapp-button-primary" type="button" onClick={connect} disabled={loading || role !== "doctor"}>
                  {loading ? "Loading QR…" : "Connect WhatsApp"}
                </button>
              )}
              {qr && (
                <>
                  <button className="whatsapp-button whatsapp-button-primary" type="button" onClick={verifyConnection} disabled={verifying}>
                    {verifying ? "Verifying…" : "Verify connection"}
                  </button>
                  <button className="whatsapp-button whatsapp-button-secondary" type="button" onClick={getFreshQr} disabled={loading}>
                    {loading ? "Getting fresh QR…" : "QR expired — get fresh QR"}
                  </button>
                </>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
