import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, X } from "lucide-react";

const QUICK_NOTES = [
  "Called patient: visit confirmed",
  "Rescheduled appointment via phone",
  "Patient confirmed medication taken",
  "Unable to reach after follow-up call",
];

export default function ResolveTaskModal({ task, patientName, onClose, onConfirm, submitting }) {
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!task) return undefined;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setNotes("");
    setError("");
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
  }, [task, submitting, onClose]);

  if (!task) return null;

  function handleSubmit(event) {
    event.preventDefault();
    if (!notes.trim()) {
      setError("Please add brief resolution notes before closing this task.");
      return;
    }
    onConfirm(task.id, notes.trim());
  }

  return (
    <div
      className="dp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="resolve-task-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div className="dp-modal">
        <div className="dp-modal-header">
          <div className="dp-modal-title-group">
            <span className="dp-modal-icon" aria-hidden="true">
              <CheckCircle2 size={20} />
            </span>
            <div>
              <h2 id="resolve-task-title">Resolve follow-up task</h2>
              <p>{patientName || "Patient"} · {task.summary}</p>
            </div>
          </div>
          <button
            type="button"
            className="dp-modal-close"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form className="dp-modal-body" onSubmit={handleSubmit}>
          <div className="dp-quick-chips">
            <span className="dp-quick-label">Quick notes:</span>
            <div className="dp-quick-list">
              {QUICK_NOTES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`dp-quick-chip${notes === preset ? " is-selected" : ""}`}
                  onClick={() => {
                    setNotes(preset);
                    setError("");
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="nfu-field">
            <label htmlFor="modal-resolution-notes">Resolution notes</label>
            <textarea
              id="modal-resolution-notes"
              value={notes}
              onChange={(event) => {
                setNotes(event.target.value);
                if (error) setError("");
              }}
              placeholder="Summarize what happened on the call or update..."
              maxLength={500}
              rows={3}
              autoFocus
            />
            {error && <span className="np-error" role="alert">{error}</span>}
          </div>

          <div className="dp-modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Resolving…" : "Mark as resolved"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
