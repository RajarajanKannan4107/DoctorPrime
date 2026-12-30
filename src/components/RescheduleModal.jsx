import React, { useEffect, useRef, useState } from "react";
import { CalendarClock, Check, Send, X } from "lucide-react";
import { getTelegramStatusInfo } from "../services/telegramService";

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

const DECLINE_CHIPS = [
  "Requested slot is unavailable; please suggest another time or call the clinic.",
  "Doctor is not available at that time. Your original appointment stays scheduled.",
  "Please call the clinic reception desk so we can arrange a suitable alternative slot.",
];

function defaultConfirmMessage(patientName, newTimeInput) {
  const formatted = newTimeInput ? formatDateTime(newTimeInput) : "";
  const greeting = patientName ? `Hello ${patientName}, ` : "";
  return `${greeting}your appointment reschedule request has been confirmed${formatted ? ` for ${formatted}` : ""}. Please arrive 10 minutes early.`;
}

function defaultDeclineMessage(patientName, appointment) {
  const greeting = patientName ? `Hello ${patientName}, ` : "";
  const currentText = appointment?.scheduled_at
    ? ` Your original appointment on ${formatDateTime(appointment.scheduled_at)} remains unchanged.`
    : "";
  return `${greeting}we could not accommodate your requested reschedule slot.${currentText} Please reply or call the clinic for another time.`;
}

/**
 * Modal for:
 * - Reviewing a patient's Telegram reschedule request (confirm with date/time + message, or decline + message)
 * - Directly rescheduling an existing appointment on the doctor's schedule
 */
export default function RescheduleModal({
  mode = "request", // "request" | "decline" | "appointment"
  request = null,
  appointment = null,
  patient = null,
  patientName = "",
  onClose,
  onApproveRequest,
  onRejectRequest,
  onSaveAppointment,
  submitting = false,
}) {
  const isOpen = mode === "appointment" ? Boolean(appointment) : Boolean(request);
  const [decisionAction, setDecisionAction] = useState("confirm");
  const [newTime, setNewTime] = useState("");
  const [notes, setNotes] = useState("");
  const [patientMessage, setPatientMessage] = useState("");
  const [messageTouched, setMessageTouched] = useState(false);
  const [notifyPatient, setNotifyPatient] = useState(true);
  const [error, setError] = useState("");
  const previousFocusRef = useRef(null);

  const resolvedName = patient?.full_name || patientName || "Patient";
  const tgStatus = patient ? getTelegramStatusInfo(patient) : null;

  useEffect(() => {
    if (!isOpen) return undefined;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const initialAction = mode === "decline" ? "decline" : "confirm";
    const seedTime = mode === "appointment"
      ? (appointment?.scheduled_at || "")
      : (request?.new_scheduled_at || appointment?.scheduled_at || "");
    const localInput = toLocalDateTimeInput(seedTime);

    setDecisionAction(initialAction);
    setNewTime(localInput);
    setNotes(appointment?.notes || "");
    setMessageTouched(false);
    setNotifyPatient(true);
    setError("");
    if (initialAction === "decline") {
      setPatientMessage(defaultDeclineMessage(resolvedName, appointment));
    } else if (mode === "appointment") {
      setPatientMessage(
        localInput
          ? `Hello ${resolvedName}, your clinic appointment has been rescheduled to ${formatDateTime(localInput)}.`
          : ""
      );
    } else {
      setPatientMessage(defaultConfirmMessage(resolvedName, localInput));
    }

    function onKeyDown(event) {
      if (event.key === "Escape" && !submitting) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === "function") {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen, mode, request, appointment, resolvedName, submitting, onClose]);

  if (!isOpen) return null;

  function switchDecisionAction(nextAction) {
    setDecisionAction(nextAction);
    setError("");
    if (!messageTouched) {
      setPatientMessage(
        nextAction === "decline"
          ? defaultDeclineMessage(resolvedName, appointment)
          : defaultConfirmMessage(resolvedName, newTime)
      );
    }
  }

  function handleTimeChange(value) {
    setNewTime(value);
    if (error) setError("");
    if (!messageTouched && decisionAction === "confirm") {
      setPatientMessage(
        mode === "appointment"
          ? `Hello ${resolvedName}, your clinic appointment has been rescheduled to ${formatDateTime(value)}.`
          : defaultConfirmMessage(resolvedName, value)
      );
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const trimmedMessage = patientMessage.trim();

    if (mode !== "appointment" && decisionAction === "decline") {
      if (!trimmedMessage) {
        setError("Enter a decline message to send to the patient.");
        return;
      }
      onRejectRequest?.(request, trimmedMessage);
      return;
    }

    if (!newTime) {
      setError("Choose the new appointment date and time.");
      return;
    }
    const iso = new Date(newTime).toISOString();
    if (mode === "appointment") {
      onSaveAppointment?.(appointment.id, iso, notes.trim(), {
        notifyPatient,
        messageText: trimmedMessage,
      });
    } else {
      onApproveRequest?.(request, iso, trimmedMessage);
    }
  }

  const isDeclineView = mode !== "appointment" && decisionAction === "decline";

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
                {mode === "appointment"
                  ? "Reschedule appointment"
                  : isDeclineView
                    ? "Decline reschedule request"
                    : "Review reschedule request"}
              </h2>
              <p>{resolvedName}</p>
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
          {tgStatus && (
            <div className="tg-status-row">
              <span>Patient Telegram</span>
              <span className={`badge badge-dot ${tgStatus.badgeClass}`}>
                {tgStatus.label}
              </span>
            </div>
          )}

          {tgStatus && tgStatus.key !== "joined" && (
            <p className="tg-footnote" style={{ color: "var(--amber)" }}>
              Note: This patient&apos;s Telegram status is &ldquo;{tgStatus.label}&rdquo;. Your response will be saved and queued, and delivered once they connect.
            </p>
          )}

          {appointment && (
            <div className="tg-link-card">
              <span className="tg-link-label">Current appointment</span>
              <strong>{formatDateTime(appointment.scheduled_at)}</strong>
              {appointment.notes && <small className="tg-link-expiry">{appointment.notes}</small>}
            </div>
          )}

          {mode !== "appointment" && request && (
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

          {mode !== "appointment" && (
            <div className="filter-group" role="tablist" aria-label="Reschedule decision">
              <button
                type="button"
                role="tab"
                aria-selected={!isDeclineView}
                className={`filter-chip${!isDeclineView ? " is-selected" : ""}`}
                onClick={() => switchDecisionAction("confirm")}
              >
                Confirm new time
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isDeclineView}
                className={`filter-chip${isDeclineView ? " is-selected" : ""}`}
                onClick={() => switchDecisionAction("decline")}
              >
                Decline request
              </button>
            </div>
          )}

          {!isDeclineView ? (
            <div className="nfu-field">
              <label htmlFor="reschedule-new-time">Confirmed date & time</label>
              <input
                id="reschedule-new-time"
                type="datetime-local"
                value={newTime}
                onChange={(event) => handleTimeChange(event.target.value)}
                required
              />
            </div>
          ) : (
            <div className="dp-quick-chips">
              <span className="dp-quick-label">Quick decline reasons:</span>
              <div className="dp-quick-list">
                {DECLINE_CHIPS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`dp-quick-chip${patientMessage === preset ? " is-selected" : ""}`}
                    onClick={() => {
                      setPatientMessage(preset);
                      setMessageTouched(true);
                      if (error) setError("");
                    }}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === "appointment" && (
            <>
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
              <label className="np-check-row" htmlFor="reschedule-notify-check">
                <input
                  id="reschedule-notify-check"
                  type="checkbox"
                  checked={notifyPatient}
                  onChange={(event) => setNotifyPatient(event.target.checked)}
                />
                <span>
                  <strong>Send Telegram confirmation to patient</strong>
                  <small>Queues an immediate Telegram message with the updated date and time.</small>
                </span>
              </label>
            </>
          )}

          {(mode !== "appointment" || notifyPatient) && (
            <div className="nfu-field">
              <label htmlFor="reschedule-patient-message">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Send size={13} aria-hidden="true" />
                  {isDeclineView ? "Decline message to patient (Telegram)" : "Confirmation message to patient (Telegram)"}
                </span>
              </label>
              <textarea
                id="reschedule-patient-message"
                rows={3}
                value={patientMessage}
                onChange={(event) => {
                  setPatientMessage(event.target.value);
                  setMessageTouched(true);
                  if (error) setError("");
                }}
                placeholder={
                  isDeclineView
                    ? "Explain why the requested slot was declined and next steps…"
                    : "Confirmation message sent to the patient on Telegram…"
                }
              />
            </div>
          )}

          {error && <span className="np-error" role="alert">{error}</span>}

          <div className="dp-modal-actions" style={{ justifyContent: "space-between" }}>
            {mode !== "appointment" && !isDeclineView && onRejectRequest ? (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => switchDecisionAction("decline")}
                disabled={submitting}
              >
                <X size={15} />
                <span>Decline instead</span>
              </button>
            ) : (
              <span />
            )}
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
                Cancel
              </button>
              <button
                type="submit"
                className={`btn ${isDeclineView ? "btn-danger" : "btn-primary"}`}
                disabled={submitting}
              >
                {isDeclineView ? <X size={15} /> : <Check size={15} />}
                <span>
                  {submitting
                    ? "Sending…"
                    : mode === "appointment"
                      ? (notifyPatient ? "Save & send message" : "Save new time")
                      : isDeclineView
                        ? "Decline & send message"
                        : "Confirm & send message"}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
