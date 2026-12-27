import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import logoUrl from "../../assets/doctorprime-logo.png";
import { loadPatients } from "../../services/patientStore.js";
import DoctorSwitcher from "../../components/DoctorSwitcher.jsx";

function initials(name) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function PatientCard({ patient }) {
  const highPriority = patient.risk === "high";
  return (
    <article className="patient-card">
      <div className="patient-card-top">
        <span className={`patient-avatar ${patient.tone || ""}`}>{initials(patient.name)}</span>
        <span className={`risk-pill ${highPriority ? "risk-high" : "risk-normal"}`}>{highPriority ? "High" : "Normal"}</span>
      </div>
      <h2>{patient.name}, {patient.age}</h2>
      <p className="patient-diagnosis">{patient.condition}</p>
      <div className="patient-card-detail"><span>Patient ID</span><strong>{patient.code || patient.id}</strong></div>
      <div className="patient-next">Next visit · {patient.nextVisit || "Not scheduled"}</div>
      <small className="patient-phone">{patient.phone || "No phone recorded"}</small>
    </article>
  );
}

export default function PatientListPage() {
  const navigate = useNavigate();
  const [patients] = useState(loadPatients);
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState("all");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const visiblePatients = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return patients.filter((patient) => (
      (riskFilter === "all" || patient.risk === riskFilter)
      && `${patient.name} ${patient.code || ""} ${patient.id} ${patient.phone || ""} ${patient.condition}`.toLowerCase().includes(normalizedQuery)
    ));
  }, [patients, query, riskFilter]);

  return (
    <div className={`app-shell patients-page${sidebarOpen ? " patients-sidebar-open" : ""}`}>
      <aside className={`sidebar${sidebarOpen ? " is-open" : ""}`} id="sidebar">
        <Link className="brand" to="/" aria-label="DoctorPrime home">
          <img className="brand-logo" src={logoUrl} alt="DoctorPrime Automation Systems" />
        </Link>
        <DoctorSwitcher />
        <p className="nav-label">CLINIC WORKSPACE</p>
        <nav className="main-nav" aria-label="Clinic workspace">
          <Link className="nav-link" to="/dashboard"><span aria-hidden="true">▦</span><span>Dashboard</span></Link>
          <Link className="nav-link" to="/dashboard" state={{ view: "reports" }}><span aria-hidden="true">▤</span><span>Reports</span></Link>
          <Link aria-current="page" className="nav-link is-active" to="/patients"><span aria-hidden="true">♙</span><span>Patient directory</span></Link>
          <Link className="nav-link" to="/patients/import"><span aria-hidden="true">⇧</span><span>Import CSV</span></Link>
          <Link className="nav-link" to="/clinic-demo"><span aria-hidden="true">✦</span><span>Clinic demo</span></Link>
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-note">
            <span className="privacy-icon" aria-hidden="true">✓</span>
            <div><strong>Privacy first</strong><span>Demo records</span></div>
          </div>
        </div>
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
          <div className="breadcrumbs"><span>Demo Clinic</span><span className="crumb-slash">/</span><strong>Patients</strong></div>
          <div className="topbar-actions">
            <button
              className="new-patient-topbar-btn"
              type="button"
              onClick={() => navigate("/patients/new", { state: { from: "/patients" } })}
            >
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

          <div className="metric-grid patients-metrics">
            <article className="metric-card">
              <div className="metric-top"><span>Active records</span><span className="metric-icon icon-purple">P</span></div>
              <div className="metric-value">{patients.length}</div>
              <div className="metric-foot"><span className="status-dot dot-purple" />Demo patients</div>
            </article>
            <article className="metric-card metric-card-tint">
              <div className="metric-top"><span>High priority</span><span className="metric-icon icon-coral">!</span></div>
              <div className="metric-value">{patients.filter((patient) => patient.risk === "high").length}</div>
              <div className="metric-foot"><span className="status-dot dot-coral" />Needs closer follow-up</div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span>Data status</span><span className="metric-icon icon-purple">D</span></div>
              <div className="metric-value">Demo</div>
              <div className="metric-foot"><span className="status-dot dot-purple" />Not saved to a backend</div>
            </article>
          </div>

          <section className="toolbar-card" aria-label="Patient filters">
            <label className="search-box">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
              <input
                aria-label="Search patients"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name, ID, phone, or care type"
                type="search"
                value={query}
              />
            </label>
            <div className="filter-group" aria-label="Filter by priority">
              {["all", "high", "normal"].map((filter) => (
                <button
                  aria-pressed={riskFilter === filter}
                  className={`filter-chip${riskFilter === filter ? " is-selected" : ""}`}
                  key={filter}
                  onClick={() => setRiskFilter(filter)}
                  type="button"
                >
                  {filter === "all" ? "All priorities" : `${filter[0].toUpperCase()}${filter.slice(1)} priority`}
                </button>
              ))}
            </div>
            <span className="patients-result-count">{visiblePatients.length} records</span>
          </section>

          {visiblePatients.length ? (
            <section className="patient-grid" aria-label="Patient records">
              {visiblePatients.map((patient) => <PatientCard key={patient.id} patient={patient} />)}
            </section>
          ) : (
            <div className="empty-state"><span>⌕</span><strong>No patients found</strong><p>Try another name, patient ID, phone number, or priority.</p></div>
          )}

          <p className="patients-disclaimer">Do not enter real patient information.</p>
        </div>
      </main>
    </div>
  );
}
