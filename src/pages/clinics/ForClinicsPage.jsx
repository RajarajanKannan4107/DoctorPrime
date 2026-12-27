import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import logoUrl from "../../assets/doctorprime-logo.png";
import { loadSelectedDoctor } from "../../services/doctorStore.js";

const initialPatients = [
  {
    id: "DP-1042",
    name: "Asha Verma",
    age: 54,
    condition: "Long-term care follow-up",
    medicine: "Demo medicine A",
    reminderTime: "8:00 AM",
    status: "taken",
    replyTime: "8:05 AM",
    update: "Patient confirmed today's intake. No new concern reported.",
  },
  {
    id: "DP-1058",
    name: "Ravi Patel",
    age: 61,
    condition: "Blood pressure follow-up",
    medicine: "Demo medicine B",
    reminderTime: "8:00 AM",
    status: "concern",
    replyTime: "8:12 AM",
    update: "Patient flagged a concern in the simulated reply. Clinic follow-up needed.",
  },
  {
    id: "DP-1071",
    name: "Meena Rao",
    age: 47,
    condition: "Routine follow-up",
    medicine: "Demo medicine C",
    reminderTime: "9:00 AM",
    status: "waiting",
    replyTime: "",
    update: "Reminder prepared. Waiting for the patient's WhatsApp confirmation.",
  },
  {
    id: "DP-1086",
    name: "John D'Souza",
    age: 58,
    condition: "Long-term care follow-up",
    medicine: "Demo medicine D",
    reminderTime: "8:30 AM",
    status: "taken",
    replyTime: "8:34 AM",
    update: "Patient confirmed today's intake. No new concern reported.",
  },
];

const statusLabels = {
  taken: "Confirmed",
  waiting: "Awaiting reply",
  concern: "Needs follow-up",
};

function initials(name) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function currentTime() {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date());
}

export default function ForClinicsPage() {
  const [doctor] = useState(loadSelectedDoctor);
  const [patients, setPatients] = useState(initialPatients);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [replyPatientId, setReplyPatientId] = useState("");
  const whatsappDigits = (doctor.phone || "").replace(/\D/g, "");
  const whatsappUrl = doctor.phone?.trim().startsWith("+") && whatsappDigits.length >= 8 && whatsappDigits.length <= 15
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent("Hello, I found your clinic on DoctorPrime and would like to connect.")}`
    : "";

  const visiblePatients = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return patients.filter((patient) => (
      (statusFilter === "all" || patient.status === statusFilter)
      && `${patient.name} ${patient.id} ${patient.condition} ${patient.medicine}`.toLowerCase().includes(normalizedQuery)
    ));
  }, [patients, query, statusFilter]);

  const counts = useMemo(() => ({
    taken: patients.filter((patient) => patient.status === "taken").length,
    waiting: patients.filter((patient) => patient.status === "waiting").length,
    concern: patients.filter((patient) => patient.status === "concern").length,
  }), [patients]);

  function simulateReply(patientId, status) {
    const replyTime = currentTime();
    const update = status === "taken"
      ? "Patient confirmed today's intake through a simulated WhatsApp reply."
      : "Patient reported a concern through a simulated WhatsApp reply. Clinic follow-up needed.";

    setPatients((currentPatients) => currentPatients.map((patient) => (
      patient.id === patientId
        ? { ...patient, status, replyTime, update }
        : patient
    )));
    setReplyPatientId("");
  }

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Link className="brand" to="/" aria-label="DoctorPrime home">
            <img src={logoUrl} alt="DoctorPrime Automation Systems" />
          </Link>
          <nav className="main-nav" aria-label="Main navigation">
            <a href="/#clinic-search">Find a clinic</a>
            {whatsappUrl && (
              <a
                aria-label={`Chat with ${doctor.clinic || "the clinic"} on WhatsApp`}
                className="whatsapp-nav-link"
                href={whatsappUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                WhatsApp
              </a>
            )}
            <a href="/#how-it-works">Follow-ups</a>
            <Link aria-current="page" className="is-active" to="/for-clinics">For clinics</Link>
          </nav>
          <div className="header-actions">
            {whatsappUrl && (
              <a
                aria-label={`Chat with ${doctor.clinic || "the clinic"} on WhatsApp`}
                className="button button-small whatsapp-mobile-link"
                href={whatsappUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                WhatsApp
              </a>
            )}
            <Link className="sign-in-link" to="/login">Sign in</Link>
            <Link className="button button-small" to="/dashboard">Clinic demo</Link>
          </div>
        </div>
      </header>

      <main className="for-clinics-page">
        <section className="clinic-workflow-hero">
          <div className="container clinic-page-container">
            <p className="clinic-page-eyebrow">FOR CLINIC TEAMS · INTERACTIVE DEMO</p>
            <div className="clinic-hero-copy">
              <div>
                <h1>Make every medicine reminder a follow-up, not a guess.</h1>
                <p>
                  See a reminder move from scheduled, to a patient's WhatsApp reply, to a clear
                  clinic update when they confirm intake or report a concern.
                </p>
              </div>
              <Link className="button clinic-workflow-link" to="/dashboard">Explore clinic dashboard</Link>
            </div>
            <div className="clinic-workflow-steps" aria-label="Reminder workflow">
              <article className="clinic-workflow-step">
                <span>01</span>
                <div><strong>Reminder due</strong><small>Clinic schedules a medicine check-in</small></div>
              </article>
              <span className="clinic-workflow-arrow" aria-hidden="true">→</span>
              <article className="clinic-workflow-step">
                <span>02</span>
                <div><strong>Patient replies</strong><small>Confirms intake or shares a concern</small></div>
              </article>
              <span className="clinic-workflow-arrow" aria-hidden="true">→</span>
              <article className="clinic-workflow-step">
                <span>03</span>
                <div><strong>Clinic follows up</strong><small>Updates the record and sees who needs attention</small></div>
              </article>
            </div>
          </div>
        </section>

        <section className="clinic-patient-section">
          <div className="container clinic-page-container">
            <div className="clinic-patient-heading">
              <div>
                <p className="clinic-page-eyebrow">MEDICINE REMINDERS</p>
                <h2>Patient check-ins</h2>
                <p>Review intake confirmations and concerns reported in the demo workflow.</p>
              </div>
              <span className="clinic-demo-badge">SYNTHETIC DEMO DATA</span>
            </div>

            <div className="clinic-summary-grid" aria-label="Reminder summary">
              <article className="clinic-summary-card">
                <span>Demo patients</span>
                <strong>{patients.length}</strong>
                <small>In today's reminder list</small>
              </article>
              <article className="clinic-summary-card clinic-summary-confirmed">
                <span>Intake confirmed</span>
                <strong>{counts.taken}</strong>
                <small>Patient replies recorded</small>
              </article>
              <article className="clinic-summary-card clinic-summary-waiting">
                <span>Awaiting reply</span>
                <strong>{counts.waiting}</strong>
                <small>No confirmation yet</small>
              </article>
              <article className="clinic-summary-card clinic-summary-attention">
                <span>Needs follow-up</span>
                <strong>{counts.concern}</strong>
                <small>Patient reported a concern</small>
              </article>
            </div>

            <div className="clinic-patient-toolbar">
              <label className="clinic-patient-search">
                <input
                  aria-label="Search demo patients"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search patient, care focus, or medicine"
                  type="search"
                  value={query}
                />
              </label>
              <div className="clinic-status-filters" aria-label="Filter patients by reminder status">
                {[
                  ["all", "All"],
                  ["waiting", "Awaiting reply"],
                  ["concern", "Needs follow-up"],
                  ["taken", "Confirmed"],
                ].map(([status, label]) => (
                  <button
                    aria-pressed={statusFilter === status}
                    className={statusFilter === status ? "is-selected" : ""}
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="clinic-patient-list" aria-live="polite">
              {visiblePatients.map((patient) => (
                <article className="clinic-patient-card" key={patient.id}>
                  <div className="clinic-patient-card-header">
                    <div className="clinic-patient-identity">
                      <span className="clinic-patient-avatar">{initials(patient.name)}</span>
                      <div>
                        <h3>{patient.name}</h3>
                        <span>{patient.age} years · {patient.id}</span>
                      </div>
                    </div>
                    <span className={`clinic-patient-status status-${patient.status}`}>
                      {statusLabels[patient.status]}
                    </span>
                  </div>

                  <div className="clinic-patient-details">
                    <div><span>Care focus</span><strong>{patient.condition}</strong></div>
                    <div><span>Medicine reminder</span><strong>{patient.medicine}</strong></div>
                    <div><span>Reminder time</span><strong>{patient.reminderTime}</strong></div>
                  </div>

                  <div className={`clinic-patient-update update-${patient.status}`}>
                    <div>
                      <span>Latest patient update</span>
                      <p>{patient.update}</p>
                    </div>
                    <small>{patient.replyTime ? `WhatsApp reply · ${patient.replyTime}` : "No reply recorded"}</small>
                  </div>

                  {replyPatientId === patient.id && (
                    <div className="clinic-reply-options" aria-label={`Simulate a WhatsApp reply from ${patient.name}`}>
                      <strong>Choose a simulated patient reply</strong>
                      <button type="button" onClick={() => simulateReply(patient.id, "taken")}>
                        “I took today's medicine”
                      </button>
                      <button type="button" onClick={() => simulateReply(patient.id, "concern")}>
                        “I have a concern”
                      </button>
                    </div>
                  )}

                  <div className="clinic-patient-card-footer">
                    <small>Reply workflow is simulated; nothing is sent to WhatsApp.</small>
                    <button
                      aria-expanded={replyPatientId === patient.id}
                      className="clinic-simulate-button"
                      onClick={() => setReplyPatientId((activeId) => activeId === patient.id ? "" : patient.id)}
                      type="button"
                    >
                      {replyPatientId === patient.id ? "Cancel reply" : "Simulate WhatsApp reply"}
                    </button>
                  </div>
                </article>
              ))}
              {!visiblePatients.length && (
                <div className="clinic-empty-state">
                  <strong>No patients match this filter</strong>
                  <p>Try another search or choose a different reminder status.</p>
                </div>
              )}
            </div>

            <p className="clinic-safety-note">
              Demo only: patient names and records are fictional. WhatsApp replies are simulated in
              this page, are not sent or received, and do not persist after refresh. This is not
              medical advice.
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
