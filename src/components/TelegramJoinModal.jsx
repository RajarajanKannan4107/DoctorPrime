import React, { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  buildTelegramJoinLink,
  ensurePatientJoinToken,
  fetchPatientTelegramState,
  getBotUsername,
  getTelegramStatusInfo,
} from "../services/telegramService";

function formatDateTime(value) {
  if (!value) return "Not available";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function safeFilePart(name = "") {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "patient";
}

export default function TelegramJoinModal({
  patient,
  isDemo = false,
  onClose,
  onPatientUpdated,
}) {
  const [tokenInfo, setTokenInfo] = useState(null);
  const [liveState, setLiveState] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const qrWrapRef = useRef(null);
  const copyTimerRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onPatientUpdatedRef = useRef(onPatientUpdated);
  onPatientUpdatedRef.current = onPatientUpdated;

  const botUsername = getBotUsername();

  const syncLiveStatus = useCallback(async ({ showSpinner = false } = {}) => {
    if (!patient?.id) return null;
    if (showSpinner) setCheckingStatus(true);
    try {
      const fresh = await fetchPatientTelegramState(patient.id, isDemo);
      if (fresh) {
        setLiveState(fresh);
        const prevInfo = getTelegramStatusInfo(patient);
        const nextInfo = getTelegramStatusInfo(fresh);
        const changed = (
          prevInfo.key !== nextInfo.key
          || fresh.telegram_chat_id !== patient.telegram_chat_id
          || fresh.telegram_username !== patient.telegram_username
          || fresh.telegram_joined_at !== patient.telegram_joined_at
          || fresh.telegram_stopped_at !== patient.telegram_stopped_at
        );
        if (changed) {
          onPatientUpdatedRef.current?.({ ...patient, ...fresh });
        }
      }
      return fresh;
    } catch {
      return null;
    } finally {
      if (showSpinner) setCheckingStatus(false);
    }
  }, [patient, isDemo]);

  const loadToken = useCallback(async ({ force = false } = {}) => {
    if (!patient) return;
    if (force) setRegenerating(true);
    else setLoading(true);
    setError("");
    try {
      const result = await ensurePatientJoinToken({ patient, isDemo, force });
      setTokenInfo(result);
      onPatientUpdatedRef.current?.({
        ...patient,
        join_token: result.join_token,
        join_token_expires_at: result.join_token_expires_at,
        telegram_status: result.telegram_status || patient.telegram_status || "not_joined",
      });
      if (force) toast.success("Telegram link regenerated");
      await syncLiveStatus({ showSpinner: false });
    } catch (err) {
      setError(err.message || "Unable to load Telegram join link.");
    } finally {
      setLoading(false);
      setRegenerating(false);
    }
  }, [patient, isDemo, syncLiveStatus]);

  useEffect(() => {
    if (!patient) {
      setTokenInfo(null);
      setLiveState(null);
      setError("");
      setCopied(false);
      return undefined;
    }

    setLiveState(null);
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    loadToken({ force: false });

    function onKeyDown(event) {
      if (event.key === "Escape" && !regenerating) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === "function") {
        previousFocusRef.current.focus();
      }
    };
  }, [patient?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!patient?.id) return undefined;
    const pollId = window.setInterval(() => {
      syncLiveStatus({ showSpinner: false });
    }, 3000);
    return () => window.clearInterval(pollId);
  }, [patient?.id, syncLiveStatus]);

  if (!patient) return null;

  const mergedPatient = {
    ...patient,
    ...(liveState || {}),
  };
  const statusInfo = getTelegramStatusInfo(mergedPatient);
  const activeToken = tokenInfo?.join_token || mergedPatient.join_token || "";
  const activeExpiry = tokenInfo?.join_token_expires_at || mergedPatient.join_token_expires_at || null;
  const joinLink = buildTelegramJoinLink(activeToken);

  async function handleCopy() {
    if (!joinLink) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(joinLink);
      } else {
        const area = document.createElement("textarea");
        area.value = joinLink;
        area.setAttribute("readonly", "");
        area.style.position = "absolute";
        area.style.left = "-9999px";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
      }
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Unable to copy link.");
    }
  }

  function handleDownloadQr() {
    const canvas = qrWrapRef.current?.querySelector("canvas");
    if (!canvas) {
      toast.error("QR code is not ready yet.");
      return;
    }
    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = `doctorprime-telegram-${safeFilePart(patient.full_name)}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div
      className="dp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tg-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !regenerating) onClose();
      }}
    >
      <div className="dp-modal tg-modal">
        <div className="dp-modal-header">
          <div className="dp-modal-title-group">
            <span className="dp-modal-icon" aria-hidden="true">
              <Send size={18} />
            </span>
            <div>
              <h2 id="tg-modal-title">Telegram link</h2>
              <p>{patient.full_name}</p>
            </div>
          </div>
          <button
            type="button"
            className="dp-modal-close"
            onClick={onClose}
            disabled={regenerating}
            aria-label="Close Telegram link popup"
          >
            <X size={18} />
          </button>
        </div>

        <div className="dp-modal-body tg-modal-body">
          <div className="tg-status-row">
            <span>Connection status</span>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className={`badge badge-dot ${statusInfo.badgeClass}`}>
                {statusInfo.label}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                onClick={() => syncLiveStatus({ showSpinner: true })}
                disabled={checkingStatus || loading}
                title="Refresh Telegram connection status"
              >
                <RefreshCw size={12} />
                <span>{checkingStatus ? "Checking…" : "Refresh"}</span>
              </button>
            </div>
          </div>

          {statusInfo.key === "joined" && (
            <p className="tg-status-detail">
              {mergedPatient.telegram_username ? `Connected as @${mergedPatient.telegram_username.replace(/^@/, "")}` : "Patient connected to Telegram"}
              {mergedPatient.telegram_joined_at ? ` · Joined ${formatDateTime(mergedPatient.telegram_joined_at)}` : ""}
            </p>
          )}
          {statusInfo.key === "stopped" && (
            <p className="tg-status-detail is-stopped">
              Patient stopped Telegram reminders{mergedPatient.telegram_stopped_at ? ` on ${formatDateTime(mergedPatient.telegram_stopped_at)}` : ""}. Share this link if they wish to rejoin.
            </p>
          )}

          {!botUsername && (
            <div className="tg-alert" role="alert">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>
                Telegram bot username is not configured. Set <code>VITE_BOT_USERNAME</code> in <code>.env</code> to activate join links and QR codes.
              </span>
            </div>
          )}

          {error && (
            <div className="tg-alert is-error" role="alert">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="tg-loading" role="status">
              <span className="dp-auth-spinner" aria-hidden="true" />
              <span>Preparing secure Telegram link…</span>
            </div>
          ) : joinLink ? (
            <>
              <div className="tg-qr-box" ref={qrWrapRef}>
                <QRCodeCanvas
                  value={joinLink}
                  size={200}
                  level="M"
                  includeMargin
                  bgColor="#ffffff"
                  fgColor="#151329"
                />
              </div>

              <div className="tg-link-card">
                <span className="tg-link-label">Patient join link</span>
                <code className="tg-link-value">{joinLink}</code>
                {activeExpiry && (
                  <small className="tg-link-expiry">Token expires {formatDateTime(activeExpiry)}</small>
                )}
              </div>

              <div className="tg-actions-grid">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCopy}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copied ? "Copied" : "Copy link"}</span>
                </button>
                <a
                  className="btn btn-secondary"
                  href={joinLink}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink size={15} />
                  <span>Open in Telegram</span>
                </a>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleDownloadQr}
                >
                  <Download size={15} />
                  <span>Download QR</span>
                </button>
                <button
                  type="button"
                  className="btn btn-tint"
                  onClick={() => loadToken({ force: true })}
                  disabled={regenerating}
                >
                  <RefreshCw size={15} />
                  <span>{regenerating ? "Regenerating…" : "Regenerate link"}</span>
                </button>
              </div>
            </>
          ) : activeToken && !botUsername ? (
            <div className="tg-link-card">
              <span className="tg-link-label">Stored join token (waiting for VITE_BOT_USERNAME)</span>
              <code className="tg-link-value">{activeToken}</code>
              {activeExpiry && (
                <small className="tg-link-expiry">Token expires {formatDateTime(activeExpiry)}</small>
              )}
            </div>
          ) : null}

          <p className="tg-footnote">
            Patients scan the QR code or tap the link, then press <strong>Start</strong> in Telegram. Status updates come from the database once the bot receives their message.
          </p>
        </div>
      </div>
    </div>
  );
}
