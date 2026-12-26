import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../../components/AppLayout.jsx";
import { patientsApi } from "../../services/api/index.js";

function initials(name = "") {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function PatientCard({ patient, onOpen }) {
  const highPriority = patient.risk === "high";
  return (
    <article
      className={`patient-card patient-card-clickable${patient.archived ? " is-archived" : ""}`}
      role="button"
      tabIndex={0}
      aria-label={`Open ${patient.name} profile`}
      onClick={() => onOpen(patient.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(patient.id);
        }
      }}
    >
      <div className="patient-card-top">
        <span className={`patient-avatar ${patient.tone || ""}`}>{initials(patient.name)}</span>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {patient.archived && <span className="status-pill status-archived">Archived</span>}
          <span className={`risk-pill ${highPriority ? "risk-high" : "risk-normal"}`}>{highPriority ? "High" : "Normal"}</span>
        </div>
      </div>
      <h2>{patient.name}, {patient.age}</h2>
      <p className="patient-diagnosis">{patient.condition}</p>
      <div className="patient-card-detail"><span>Patient ID</span><strong>{patient.code || patient.id}</strong></div>
      <div className="patient-next">Next visit · {patient.nextVisit || "Not scheduled"}</div>
      <div className="patient-card-foot">
        <small className="patient-phone">{patient.phone || "No phone recorded"}</small>
        <span className="patient-card-cta">View profile →</span>
      </div>
    </article>
  );
}

export default function PatientListPage() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState(() => patientsApi.listSync({ includeArchived: true }));
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("active"); // "active" | "archived"

  useEffect(() => {
    const unsub = patientsApi.onChange(() => {
      setPatients(patientsApi.listSync({ includeArchived: true }));
    });
    function onFocus() {
      setPatients(patientsApi.listSync({ includeArchived: true }));
    }
    window.addEventListener("focus", onFocus);
    return () => {
      unsub();
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const activePatients = useMemo(() => patients.filter((p) => !p.archived), [patients]);
  const archivedCount = useMemo(() => patients.filter((p) => p.archived).length, [patients]);

  const visiblePatients = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return patients.filter((patient) => {
      const matchesStatus = statusFilter === "archived" ? Boolean(patient.archived) : !patient.archived;
      const matchesRisk = riskFilter === "all" || patient.risk === riskFilter;
      const matchesQuery = `${patient.name} ${patient.code || ""} ${patient.id} ${patient.phone || ""} ${patient.condition}`
        .toLowerCase()
        .includes(normalizedQuery);
      return matchesStatus && matchesRisk && matchesQuery;
    });
  }, [patients, query, riskFilter, statusFilter]);

  return (
    <AppLayout breadcrumb="Patients" activeNav="patients" wrapperClassName="patients-page">
      <div className="page-wrap">
        <div className="page-heading">
          <div>
            <p className="eyebrow">PATIENT RECORDS</p>
            <h1>Patient directory</h1>
            <p className="page-subtitle">Click any patient to view their timeline, edit details, archive, or manage follow-ups.</p>
          </div>
          <button
            className="button button-primary"
            type="button"
            onClick={() => navigate("/patients/new", { state: { from: "/patients" } })}
          >
            <span className="button-plus">+</span> New patient
          </button>
        </div>

        <div className="metric-grid patients-metrics">
          <article className="metric-card">
            <div className="metric-top"><span>Active records</span><span className="metric-icon icon-purple">P</span></div>
            <div className="metric-value">{activePatients.length}</div>
            <div className="metric-foot"><span className="status-dot dot-purple" />In clinic directory</div>
          </article>
          <article className="metric-card metric-card-tint">
            <div className="metric-top"><span>High priority</span><span className="metric-icon icon-coral">!</span></div>
            <div className="metric-value">{activePatients.filter((p) => p.risk === "high").length}</div>
            <div className="metric-foot"><span className="status-dot dot-coral" />Needs closer follow-up</div>
          </article>
          <article className="metric-card">
            <div className="metric-top"><span>Archived</span><span className="metric-icon icon-blue">A</span></div>
            <div className="metric-value">{archivedCount}</div>
            <div className="metric-foot"><span className="status-dot dot-purple" />Kept for record history</div>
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
                {filter === "all" ? "All" : `${filter[0].toUpperCase()}${filter.slice(1)}`}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={statusFilter === "archived"}
              className={`filter-chip${statusFilter === "archived" ? " is-selected" : ""}`}
              onClick={() => setStatusFilter((s) => (s === "archived" ? "active" : "archived"))}
            >
              Archived ({archivedCount})
            </button>
          </div>
          <span className="patients-result-count">{visiblePatients.length} records</span>
        </section>

        {visiblePatients.length ? (
          <section className="patient-grid" aria-label="Patient records">
            {visiblePatients.map((patient) => (
              <PatientCard
                key={patient.id}
                patient={patient}
                onOpen={(patientId) => navigate(`/patient/${patientId}`, { state: { from: "/patients" } })}
              />
            ))}
          </section>
        ) : (
          <div className="empty-state">
            <span>⌕</span>
            <strong>{statusFilter === "archived" ? "No archived patients" : "No patients found"}</strong>
            <p>{statusFilter === "archived" ? "Archived records will appear here." : "Try another name, patient ID, phone number, or priority."}</p>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
