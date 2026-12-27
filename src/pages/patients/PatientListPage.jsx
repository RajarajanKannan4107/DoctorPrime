import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import logoUrl from "../../assets/doctorprime-logo.png";
import { useAuth } from "../../context/AuthContext";
import { getPatientDoctorId, listPatients } from "../../services/patientService";

function initials(name) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default function PatientListPage() {
  const navigate = useNavigate();
  const { profile, role } = useAuth();
  const doctorId = getPatientDoctorId(profile, role);
  const [patients, setPatients] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!doctorId) {
      setLoading(false);
      setError("No clinic is associated with this account.");
      return;
    }

    let active = true;
    setLoading(true);
    setError("");
    listPatients(doctorId)
      .then((rows) => {
        if (active) setPatients(rows);
      })
      .catch((err) => {
        if (active) setError(err.message || "Unable to load patients.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [doctorId]);

  const visiblePatients = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return patients;
    return patients.filter((patient) =>
      `${patient.full_name} ${patient.id} ${patient.phone_number || ""}`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [patients, query]);

  return (
    <div className={`app-shell patients-page${sidebarOpen ? " patients-sidebar-open" : ""}`}>
      <aside className={`sidebar${sidebarOpen ? " is-open" : ""}`} id="sidebar">
        <Link className="brand" to="/" aria-label="DoctorPrime home">
          <img className="brand-logo" src={logoUrl} alt="DoctorPrime" />
        </Link>
        <p className="nav-label">CLINIC WORKSPACE</p>
        <nav className="main-nav" aria-label="Clinic workspace">
          <Link className="nav-link" to="/dashboard"><span aria-hidden="true">▦</span><span>Dashboard</span></Link>
          <Link aria-current="page" className="nav-link is-active" to="/patients"><span aria-hidden="true">♙</span><span>Patient directory</span></Link>
        </nav>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button
            aria-expanded={sidebarOpen}
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            className="mobile-menu"
            onClick={() => setSidebarOpen((open) => !open)}
            type="button"
          >
            <span /><span /><span />
          </button>
          <div className="breadcrumbs"><span>{role === "staff" ? "Staff workspace" : "Doctor workspace"}</span><span className="crumb-slash">/</span><strong>Patients</strong></div>
          <div className="topbar-actions">
            <button className="new-patient-topbar-btn" type="button" onClick={() => navigate("/patients/new", { state: { from: "/patients" } })}>
              <span>+</span> New patient
            </button>
          </div>
        </header>

        <div className="page-wrap">
          <div className="page-heading">
            <div>
              <p className="eyebrow">PATIENT RECORDS</p>
              <h1>Patient directory</h1>
              <p className="page-subtitle">Search and review clinic patient records.</p>
            </div>
          </div>

          {loading ? (
            <div className="empty-state"><strong>Loading patients…</strong></div>
          ) : error ? (
            <div className="empty-state" role="alert"><strong>Unable to load patients</strong><p>{error}</p></div>
          ) : (
            <>
              <section className="toolbar-card" aria-label="Patient search">
                <label className="search-box">
                  <input
                    aria-label="Search patients"
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search name, patient ID, or phone"
                    type="search"
                    value={query}
                  />
                </label>
                <span className="patients-result-count">{visiblePatients.length} records</span>
              </section>

              {visiblePatients.length ? (
                <section className="patient-grid" aria-label="Patient records">
                  {visiblePatients.map((patient) => (
                    <article
                      className="patient-card"
                      key={patient.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/patient/${patient.id}`)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") navigate(`/patient/${patient.id}`);
                      }}
                    >
                      <div className="patient-card-top">
                        <span className="patient-avatar">{initials(patient.full_name)}</span>
                        <span className="risk-pill risk-normal">
                          {patient.consent_status === "consented"
                            ? "Consent confirmed"
                            : patient.consent_status || "Consent not set"}
                        </span>
                      </div>
                      <h2>{patient.full_name}</h2>
                      <div className="patient-card-detail"><span>Patient ID</span><strong>{patient.id}</strong></div>
                      <small className="patient-phone">{patient.phone_number || "No phone recorded"}</small>
                    </article>
                  ))}
                </section>
              ) : (
                <div className="empty-state"><span>⌕</span><strong>No patients found</strong><p>{query ? "Try another search." : "No patients are recorded for this clinic."}</p></div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
