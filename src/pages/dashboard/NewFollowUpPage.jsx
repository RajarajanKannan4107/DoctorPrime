import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { addTask, generateTaskId } from "../../services/taskStore.js";

const patients = [
  { id: "asha", name: "Asha Verma", risk: "high" },
  { id: "ravi", name: "Ravi Patel", risk: "high" },
  { id: "meena", name: "Meena Rao", risk: "normal" },
  { id: "john", name: "John D'Souza", risk: "normal" },
  { id: "kavya", name: "Kavya Shah", risk: "high" },
  { id: "dev", name: "Dev Menon", risk: "normal" },
];

function displayDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date(year, month - 1, day, 12));
}

export default function NewFollowUpPage() {
  const navigate = useNavigate();
  const [submitted, setSubmitted] = useState(false);

  function dateOffset(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toISOString().slice(0, 10);
  }

  function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const patientId = String(formData.get("patient"));
    const dueDate = String(formData.get("dueDate"));
    const risk = String(formData.get("risk"));
    const reason = String(formData.get("reason")).trim();
    const owner = String(formData.get("owner"));

    const newTask = {
      id: generateTaskId(),
      patientId,
      dueDate,
      reason,
      owner,
      risk,
      status: "pending",
      events: [{
        date: displayDate(dueDate),
        text: `Follow-up created for ${patients.find(p => p.id === patientId)?.name ?? patientId}. Assigned to ${owner}.`,
        open: true,
      }],
    };

    addTask(newTask);

    setSubmitted(true);
    setTimeout(() => navigate("/dashboard"), 1200);
  }

  return (
    <div className="nfu-shell">
      <header className="nfu-header">
        <button className="nfu-back" type="button" onClick={() => navigate("/dashboard")} aria-label="Back to dashboard">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M19 12H5m7-7-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back
        </button>
        <div className="nfu-header-title">
          <span className="nfu-eyebrow">ADD TO THE CARE QUEUE</span>
          <h1>New follow-up</h1>
        </div>
      </header>

      <main className="nfu-main">
        {submitted ? (
          <div className="nfu-success">
            <div className="nfu-success-icon">✓</div>
            <h2>Follow-up created</h2>
            <p>Taking you back to the dashboard…</p>
          </div>
        ) : (
          <form className="nfu-form" onSubmit={handleSubmit} noValidate>
            <div className="nfu-notice">
              <span className="nfu-notice-icon">ℹ</span>
              <p>Demo mode — this creates an internal task only. No message is sent to the patient.</p>
            </div>

            <div className="nfu-section">
              <h2 className="nfu-section-title">Patient details</h2>
              <div className="nfu-field">
                <label htmlFor="nfu-patient">Patient</label>
                <select id="nfu-patient" name="patient" required defaultValue={patients[0].id}>
                  {patients.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name} · {p.risk === "high" ? "High risk" : "Normal risk"}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="nfu-section">
              <h2 className="nfu-section-title">Follow-up details</h2>
              <div className="nfu-row">
                <div className="nfu-field">
                  <label htmlFor="nfu-date">Follow-up date</label>
                  <input id="nfu-date" name="dueDate" type="date" required defaultValue={dateOffset(2)} />
                </div>
                <div className="nfu-field">
                  <label htmlFor="nfu-priority">Priority</label>
                  <select id="nfu-priority" name="risk" defaultValue="normal">
                    <option value="normal">Normal</option>
                    <option value="high">High risk</option>
                  </select>
                </div>
              </div>
              <div className="nfu-field">
                <label htmlFor="nfu-reason">Reason for follow-up</label>
                <input
                  id="nfu-reason"
                  name="reason"
                  type="text"
                  maxLength={100}
                  placeholder="e.g. Routine care check-in"
                  required
                />
              </div>
            </div>

            <div className="nfu-section">
              <h2 className="nfu-section-title">Assignment</h2>
              <div className="nfu-field">
                <label htmlFor="nfu-owner">Assign to</label>
                <select id="nfu-owner" name="owner" defaultValue="Neha">
                  <option>Neha</option>
                  <option>Amit</option>
                  <option>Unassigned</option>
                </select>
              </div>
            </div>

            <div className="nfu-actions">
              <button className="nfu-btn nfu-btn-cancel" type="button" onClick={() => navigate("/dashboard")}>
                Cancel
              </button>
              <button className="nfu-btn nfu-btn-submit" type="submit">
                Create follow-up
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
