import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import logoUrl from "../../assets/doctorprime-logo.png";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3001").replace(/\/+$/, "");

export default function WhatsAppPage() {
  const { session, role } = useAuth();
  const [status, setStatus] = useState("not_connected");
  const [qr, setQr] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const pollingRef = useRef(null);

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
    try {
      setError("");
      const body = await apiRequest("/status");
      setStatus(body.status);
      if (body.status === "connected") {
        setQr("");
        if (pollingRef.current) {
          clearInterval(pollingRef.current);
          pollingRef.current = null;
        }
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
    }
  }

  useEffect(() => {
    if (!session?.access_token) return undefined;
    refreshStatus();
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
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
      pollingRef.current = window.setInterval(() => refreshStatus({ loadQr: true }), 3000);
    } catch (err) {
      setError(err.message || "Unable to connect WhatsApp.");
    } finally {
      setLoading(false);
    }
  }

  async function disconnect() {
    setLoading(true);
    setError("");
    try {
      await apiRequest("/disconnect", { method: "POST", body: "{}" });
      setStatus("not_connected");
      setQr("");
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    } catch (err) {
      setError(err.message || "Unable to disconnect WhatsApp.");
    } finally {
      setLoading(false);
    }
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

          {status === "connected" ? (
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
                  <strong>WhatsApp is not connected</strong>
                  <p>Connect the clinic WhatsApp session to continue.</p>
                </>
              )}
              <button className="whatsapp-button whatsapp-button-primary" type="button" onClick={connect} disabled={loading || role !== "doctor"}>
                {loading ? "Connecting…" : "Connect WhatsApp"}
              </button>
              {status !== "not_connected" && (
                <button className="whatsapp-button whatsapp-button-secondary" type="button" onClick={() => refreshStatus({ loadQr: true })}>
                  Refresh QR
                </button>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
