import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  getClinicDoctorId,
  getReportSignedUrl,
  loadPatientRecord,
  createScan,
} from "../../services/clinicService";

function displayDate(value) {
  if (!value) return "Not recorded";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

export default function TaskDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile, role } = useAuth();
  const doctorId = getClinicDoctorId(profile, role);
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [scanName, setScanName] = useState("");
  const [scanReason, setScanReason] = useState("");
  const [scanTime, setScanTime] = useState("");
  const [scanExplanation, setScanExplanation] = useState("");

  useEffect(() => {
    if (!doctorId || !id) return;
    let active = true;
    setLoading(true);
    loadPatientRecord(id, doctorId)
      .then((data) => {
        if (active) setRecord(data);
      })
      .catch((err) => {
        if (active) setError(err.message || "Unable to load patient record.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [doctorId, id]);

  async function openReport(report) {
    try {
      window.open(await getReportSignedUrl(report.storage_path), "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err.message || "Unable to open report.");
    }
  }

  async function handleScan(event) {
    event.preventDefault();
    if (!scanName.trim() || !scanReason.trim() || !scanExplanation.trim()) {
      setError("Enter scan name, reason, and approved explanation.");
      return;
    }
    try {
      await createScan({
        doctorId,
        patientId: id,
        scanName: scanName.trim(),
        reason: scanReason.trim(),
        scheduledAt: scanTime ? new Date(scanTime).toISOString() : null,
        approvedExplanation: scanExplanation.trim(),
      });
      setScanName("");
      setScanReason("");
      setScanTime("");
      setScanExplanation("");
      const nextRecord = await loadPatientRecord(id, doctorId);
      setRecord(nextRecord);
    } catch (err) {
      setError(err.message || "Unable to add scan.");
    }
  }

  return (
    <div className="td-shell">
      <header className="td-header">
        <button className="nfu-back" type="button" onClick={() => navigate("/patients")}>← Patients</button>
        <div className="td-header-patient">
          <div>
            <h1>{record?.patient?.full_name || "Patient record"}</h1>
          </div>
        </div>
      </header>
      <main className="td-main">
        {loading ? <div className="empty-state"><strong>Loading patient record…</strong></div> : error ? (
          <div className="empty-state" role="alert"><strong>Unable to load patient record</strong><p>{error}</p></div>
        ) : record && (
          <div className="td-grid">
            <div className="td-left">
              <section className="td-section">
                <h2 className="td-section-title">Patient</h2>
                <p>{record.patient.full_name}</p>
                <p>{record.patient.phone_number}</p>
                <p>
                  Consent:{" "}
                  {record.patient.consent_status === "consented"
                    ? "Confirmed"
                    : record.patient.consent_status || "Not set"}
                </p>
              </section>
              <section className="td-section">
                <h2 className="td-section-title">Appointments</h2>
                {record.appointments.length ? record.appointments.map((item) => (
                  <p key={item.id}>{displayDate(item.scheduled_at)} · {item.status}</p>
                )) : <p>No appointments.</p>}
              </section>
              <section className="td-section">
                <h2 className="td-section-title">Follow-ups</h2>
                {record.followUps.length ? record.followUps.map((item) => (
                  <p key={item.id}>{displayDate(item.due_date)} · {item.reason} · {item.status}</p>
                )) : <p>No follow-ups.</p>}
              </section>
              <section className="td-section">
                <h2 className="td-section-title">Medication schedules</h2>
                {record.medicationSchedules.length ? record.medicationSchedules.map((item) => (
                  <p key={item.id}>{item.medicine_name} · {item.dose} · {item.active ? "active" : "inactive"}</p>
                )) : <p>No medication schedules.</p>}
              </section>
              <section className="td-section">
                <h2 className="td-section-title">Scans</h2>
                {record.scans.length ? record.scans.map((item) => (
                  <p key={item.id}>{item.scan_name} · {item.status}</p>
                )) : <p>No scans.</p>}
                {role === "doctor" && (
                  <form className="nfu-form" onSubmit={handleScan}>
                    <div className="nfu-field"><label htmlFor="scan-name">Scan name</label><input id="scan-name" value={scanName} onChange={(event) => setScanName(event.target.value)} /></div>
                    <div className="nfu-field"><label htmlFor="scan-reason">Reason</label><input id="scan-reason" value={scanReason} onChange={(event) => setScanReason(event.target.value)} /></div>
                    <div className="nfu-field"><label htmlFor="scan-time">Scheduled time</label><input id="scan-time" type="datetime-local" value={scanTime} onChange={(event) => setScanTime(event.target.value)} /></div>
                    <div className="nfu-field"><label htmlFor="scan-explanation">Approved explanation</label><textarea id="scan-explanation" value={scanExplanation} onChange={(event) => setScanExplanation(event.target.value)} /></div>
                    <button className="nfu-btn nfu-btn-submit" type="submit">Add scan</button>
                  </form>
                )}
              </section>
              <section className="td-section">
                <h2 className="td-section-title">Reports</h2>
                {record.reports.length ? record.reports.map((report) => (
                  <p key={report.id}>
                    {report.title} · {displayDate(report.report_date)}{" "}
                    <button type="button" onClick={() => openReport(report)}>Open</button>
                  </p>
                )) : <p>No reports.</p>}
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
