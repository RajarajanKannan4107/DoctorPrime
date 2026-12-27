import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getPatientDoctorId, listPatients } from "../../services/patientService";
import { createInitialFollowUp } from "../../services/patientService";

export default function NewFollowUpPage() {
  const navigate = useNavigate();
  const { profile, role } = useAuth();
  const doctorId = getPatientDoctorId(profile, role);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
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
      setError("Choose a patient, date, and reason.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      await createInitialFollowUp({ doctorId, patientId, dueDate, reason });
      setSubmitted(true);
    } catch (err) {
      setError(err.message || "Unable to create the follow-up.");
      setLoading(false);
    }
  }

  return (
    <div className="nfu-shell">
      <header className="nfu-header">
        <button className="nfu-back" type="button" onClick={() => navigate("/dashboard")}>← Back</button>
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
            <button className="nfu-btn nfu-btn-submit" type="button" onClick={() => navigate("/followups")}>View follow-ups</button>
          </div>
        ) : (
          <form className="nfu-form" onSubmit={handleSubmit}>
            {loading ? <p role="status">Loading patients…</p> : (
              <>
                {patients.length === 0 ? (
                  <div className="empty-state"><strong>No patients</strong><p>Add a patient before creating a follow-up.</p></div>
                ) : (
                  <>
                    <section className="nfu-section">
                      <h2 className="nfu-section-title">Follow-up details</h2>
                      <div className="nfu-field">
                        <label htmlFor="nfu-patient">Patient</label>
                        <select id="nfu-patient" name="patient" required>
                          <option value="">Choose patient</option>
                          {patients.map((patient) => (
                            <option key={patient.id} value={patient.id}>{patient.full_name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="nfu-field">
                        <label htmlFor="nfu-date">Follow-up date</label>
                        <input id="nfu-date" name="dueDate" type="date" required />
                      </div>
                      <div className="nfu-field">
                        <label htmlFor="nfu-reason">Reason</label>
                        <input id="nfu-reason" name="reason" type="text" maxLength={100} required />
                      </div>
                    </section>
                    {error && <p className="form-message is-error" role="alert">{error}</p>}
                    <button className="nfu-btn nfu-btn-submit" type="submit">Create follow-up</button>
                  </>
                )}
              </>
            )}
            {error && loading === false && <p className="form-message is-error" role="alert">{error}</p>}
          </form>
        )}
      </main>
    </div>
  );
}
