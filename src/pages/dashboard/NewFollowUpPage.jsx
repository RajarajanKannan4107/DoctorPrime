import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import toast from "react-hot-toast";
import ClinicShell from "../../components/ClinicShell.jsx";
import { useAuth } from "../../context/AuthContext";
import { createInitialFollowUp, getPatientDoctorId, listPatients } from "../../services/patientService";

export default function NewFollowUpPage() {
  const navigate = useNavigate();
  const { profile, role } = useAuth();
  const doctorId = getPatientDoctorId(profile, role);
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!doctorId) {
      setLoading(false);
      setError("No clinic is associated with this account.");
      return;
    }
    listPatients(doctorId)
      .then(setPatients)
      .catch((err) => setError(err.message || "Unable to load patients."))
      .finally(() => setLoading(false));
  }, [doctorId]);

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const patientId = String(formData.get("patient") || "");
    const dueDate = String(formData.get("dueDate") || "");
    const reason = String(formData.get("reason") || "").trim();
    if (!patientId || !dueDate || !reason) {
      setError("Choose a patient, follow-up date, and reason.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await createInitialFollowUp({ doctorId, patientId, dueDate, reason });
      toast.success("Follow-up scheduled");
      setSubmitted(true);
    } catch (err) {
      setError(err.message || "Unable to create the follow-up.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ClinicShell
      section="Workspace"
      title="New follow-up"
      activeNav="followups"
      actions={
        <button className="btn btn-secondary btn-sm" type="button" onClick={() => navigate("/followups")}>
          <ArrowLeft size={15} />
          <span>Back to queue</span>
        </button>
      }
    >
      <div className="nfu-main">
        {submitted ? (
          <div className="nfu-success">
            <div className="nfu-success-icon">✓</div>
            <h2>Follow-up created</h2>
            <p>The follow-up has been added to your clinic recovery queue.</p>
            <div className="tg-success-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSubmitted(false)}
              >
                Create another
              </button>
              <button className="btn btn-primary" type="button" onClick={() => navigate("/followups")}>
                View follow-ups
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="page-heading">
              <div>
                <p className="eyebrow">CARE QUEUE</p>
                <h1>Schedule follow-up</h1>
                <p className="page-subtitle">Set a due date and clinical reason for the patient's next check-in.</p>
              </div>
            </div>

            {loading ? (
              <div className="content-card">
                <div className="empty-state" role="status">
                  <span className="dp-auth-spinner" aria-hidden="true" />
                  <strong>Loading patients…</strong>
                </div>
              </div>
            ) : patients.length === 0 ? (
              <div className="content-card">
                <div className="empty-state">
                  <strong>No patients found</strong>
                  <p>Add a patient to your directory before scheduling a follow-up.</p>
                  <Link className="btn btn-primary btn-sm" to="/patients/new">
                    Add first patient
                  </Link>
                </div>
              </div>
            ) : (
              <form className="nfu-form" onSubmit={handleSubmit}>
                <section className="nfu-section">
                  <h2 className="nfu-section-title">Follow-up details</h2>
                  <div className="nfu-field">
                    <label htmlFor="nfu-patient">Patient</label>
                    <select
                      id="nfu-patient"
                      name="patient"
                      value={selectedPatientId}
                      onChange={(event) => setSelectedPatientId(event.target.value)}
                      required
                    >
                      <option value="">Choose patient</option>
                      {patients.map((patient) => (
                        <option key={patient.id} value={patient.id}>{patient.full_name}</option>
                      ))}
                    </select>
                  </div>
                  {(() => {
                    const chosen = patients.find((p) => p.id === selectedPatientId);
                    if (!chosen || chosen.consent_status === "granted") return null;
                    return (
                      <p className="form-message" role="status" style={{ marginBottom: 16 }}>
                        Warning: This patient&apos;s consent_status is &ldquo;{chosen.consent_status || "pending"}&rdquo; (not granted). No Telegram reminder will be created.
                      </p>
                    );
                  })()}
                  <div className="nfu-row">
                    <div className="nfu-field">
                      <label htmlFor="nfu-date">Follow-up date</label>
                      <input id="nfu-date" name="dueDate" type="date" required />
                    </div>
                    <div className="nfu-field">
                      <label htmlFor="nfu-reason">Reason</label>
                      <input
                        id="nfu-reason"
                        name="reason"
                        type="text"
                        maxLength={100}
                        placeholder="e.g. Blood sugar review"
                        required
                      />
                    </div>
                  </div>
                </section>
                {error && <p className="form-message is-error" role="alert">{error}</p>}
                <div className="nfu-actions">
                  <button className="nfu-btn nfu-btn-cancel" type="button" onClick={() => navigate("/followups")}>
                    Cancel
                  </button>
                  <button className="nfu-btn nfu-btn-submit" type="submit" disabled={submitting}>
                    {submitting ? "Creating…" : "Create follow-up"}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </ClinicShell>
  );
}
