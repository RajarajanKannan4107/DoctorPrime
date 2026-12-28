import React, { useEffect, useState } from "react";
import { CalendarClock, Check, X } from "lucide-react";

function toLocalDateTimeInput(value) {
  const date = value ? new Date(value) : new Date(Date.now() + 86400_000);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function formatDateTime(value) {
  if (!value) return "Not specified";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Not specified";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

/**
 * Modal for either:
 * - Reviewing a patient's Telegram reschedule request (approve with exact date/time or reject)
 * - Directly rescheduling an existing appointment on the doctor's schedule
 */
export default function RescheduleModal({
  mode = "request", // "request" | "appointment"
  request = null,
  appointment = null,
  patientName = "",
  onClose,
  onApproveRequest,
  onRejectRequest,
  onSaveAppointment,
  submitting = false,
}) {
  const isOpen = mode === "request" ? Boolean(request) : Boolean(appointment);
  const [newTime, setNewTime] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return undefined;
    const seedTime = mode === "request"
      ? (request?.new_scheduled_at || appointment?.scheduled_at || "")
      : (appointment?.scheduled_at || "");
    setNewTime(toLocalDateTimeInput(seedTime));
    setNotes(appointment?.notes || "");
    setError("");

    function onKeyDown(event) {
      if (event.key === "Escape" && !submitting) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, mode, request, appointment, submitting, onClose]);

  if (!isOpen) return null;

  function handleSubmit(event) {
    event.preventDefault();
    if (!newTime) {
      setError("Choose the new appointment date and time.");
      return;
    }
    const iso = new Date(newTime).toISOString();
    if (mode === "request") {
      onApproveRequest(request.id, iso);
    } else {
      onSaveAppointment(appointment.id, iso, notes.trim());
    }
  }

  return (
    <div
      className="dp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reschedule-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div className="dp-modal">
        <div className="dp-modal-header">
          <div className="dp-modal-title-group">
            <span className="dp-modal-icon" aria-hidden="true">
              <CalendarClock size={19} />
            </span>
            <div>
              <h2 id="reschedule-modal-title">
                {mode === "request" ? "Review reschedule request" : "Reschedule appointment"}
              </h2>
              <p>{patientName || "Patient"}</p>
            </div>
          </div>
          <button
            type="button"
            className="dp-modal-close"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close reschedule popup"
          >
            <X size={18} />
          </button>
        </div>

        <form className="dp-modal-body" onSubmit={handleSubmit}>
          {appointment && (
            <div className="tg-link-card">
              <span className="tg-link-label">Current appointment</span>
              <strong>{formatDateTime(appointment.scheduled_at)}</strong>
              {appointment.notes && <small className="tg-link-expiry">{appointment.notes}</small>}
            </div>
          )}

          {mode === "request" && request && (
            <div className="tg-link-card">
              <span className="tg-link-label">Patient request (via Telegram)</span>
              <strong>
                {request.preferred_slot_text
                  || (request.new_scheduled_at ? formatDateTime(request.new_scheduled_at) : "Requested new slot")}
              </strong>
              {request.new_scheduled_at && request.preferred_slot_text && (
                <small className="tg-link-expiry">
                  Parsed slot: {formatDateTime(request.new_scheduled_at)}
                </small>
              )}
              {request.decision_deadline_at && (
                <small className="tg-link-expiry">
                  Decision deadline: {formatDateTime(request.decision_deadline_at)}
                </small>
              )}
            </div>
          )}

          <div className="nfu-field">
            <label htmlFor="reschedule-new-time">Confirmed date & time</label>
            <input
              id="reschedule-new-time"
              type="datetime-local"
              value={newTime}
              onChange={(event) => {
                setNewTime(event.target.value);
                if (error) setError("");
              }}
              required
            />
            {error && <span className="np-error" role="alert">{error}</span>}
          </div>

          {mode === "appointment" && (
            <div className="nfu-field">
              <label htmlFor="reschedule-notes">Visit notes <span className="np-optional">(optional)</span></label>
              <textarea
                id="reschedule-notes"
                rows={2}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Reason for reschedule or visit instructions"
              />
            </div>
          )}

          <div className="dp-modal-actions" style={{ justifyContent: "space-between" }}>
            {mode === "request" && onRejectRequest ? (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => onRejectRequest(request.id)}
                disabled={submitting}
              >
                <X size={15} />
                <span>Reject request</span>
              </button>
            ) : (
              <span />
            )}
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <Check size={15} />
                <span>
                  {submitting
                    ? "Saving…"
                    : mode === "request"
                      ? "Approve & reschedule"
                      : "Save new time"}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
