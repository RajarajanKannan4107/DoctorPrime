import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  FileSpreadsheet,
  Phone,
  Search,
  Send,
  UserPlus,
  Users,
} from "lucide-react";
import ClinicShell from "../../components/ClinicShell.jsx";
import TelegramJoinModal from "../../components/TelegramJoinModal.jsx";
import { useAuth } from "../../context/AuthContext";
import { getPatientDoctorId, listPatients } from "../../services/patientService";
import { getTelegramStatusInfo } from "../../services/telegramService";

function initials(name = "") {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "PT";
}

function displayDate(value) {
  if (!value) return "Recently added";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

export default function PatientListPage() {
  const navigate = useNavigate();
  const { profile, role } = useAuth();
  const doctorId = getPatientDoctorId(profile, role);
  const [patients, setPatients] = useState([]);
  const [query, setQuery] = useState("");
  const [consentFilter, setConsentFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [telegramPatient, setTelegramPatient] = useState(null);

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

  const counts = useMemo(() => {
    const granted = patients.filter((p) => p.consent_status === "granted").length;
    const optedOut = patients.filter((p) => p.consent_status === "opted_out").length;
    const pending = patients.length - granted - optedOut;
    return { all: patients.length, granted, pending, opted_out: optedOut };
  }, [patients]);

  const visiblePatients = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return patients
      .filter((patient) => {
        if (consentFilter === "granted") return patient.consent_status === "granted";
        if (consentFilter === "opted_out") return patient.consent_status === "opted_out";
        if (consentFilter === "pending") {
          return patient.consent_status !== "granted" && patient.consent_status !== "opted_out";
        }
        return true;
      })
      .filter((patient) =>
        !normalizedQuery
        || `${patient.full_name} ${patient.id} ${patient.phone_number || ""}`
          .toLowerCase()
          .includes(normalizedQuery)
      );
  }, [patients, query, consentFilter]);

  return (
    <ClinicShell section="Patients" title="Patient directory" activeNav="patients">
      <div className="patients-page">
        <div className="page-heading">
          <div>
            <p className="eyebrow">PATIENT RECORDS</p>
            <h1>Patient directory</h1>
            <p className="page-subtitle">Search, review consent status, and open individual clinical records.</p>
          </div>
          <div className="page-heading-actions">
            <Link className="btn btn-secondary btn-sm" to="/patients/import">
              <FileSpreadsheet size={15} />
              <span>Import CSV</span>
            </Link>
            <Link className="btn btn-primary btn-sm" to="/patients/new" state={{ from: "/patients" }}>
              <UserPlus size={15} />
              <span>New patient</span>
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="content-card">
            <div className="empty-state">
              <span className="dp-auth-spinner" aria-hidden="true" />
              <strong>Loading patients…</strong>
            </div>
          </div>
        ) : error ? (
          <div className="content-card">
            <div className="empty-state" role="alert">
              <span className="empty-state-icon"><AlertTriangle size={20} /></span>
              <strong>Unable to load patients</strong>
              <p>{error}</p>
            </div>
          </div>
        ) : (
          <>
            <section className="toolbar-card" aria-label="Patient search and filters">
              <label className="search-box">
                <Search size={16} aria-hidden="true" />
                <input
                  aria-label="Search patients"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search name, phone, or ID"
                  type="search"
                  value={query}
                />
              </label>

              <div className="filter-group">
                {[
                  ["all", "All", counts.all],
                  ["granted", "Granted", counts.granted],
                  ["pending", "Pending", counts.pending],
                  ["opted_out", "Opted out", counts.opted_out],
                ].map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    className={`filter-chip${consentFilter === key ? " is-selected" : ""}`}
                    onClick={() => setConsentFilter(key)}
                  >
                    {label} <span>{count}</span>
                  </button>
                ))}
              </div>
            </section>

            {visiblePatients.length ? (
              <section className="patient-grid" aria-label="Patient records">
                {visiblePatients.map((patient) => {
                  const status = patient.consent_status || "pending";
                  const badgeClass = status === "granted"
                    ? "badge-emerald"
                    : status === "opted_out"
                      ? "badge-rose"
                      : "badge-amber";
                  const label = status === "granted"
                    ? "Consent granted"
                    : status === "opted_out"
                      ? "Opted out"
                      : "Consent pending";
                  const tgStatus = getTelegramStatusInfo(patient);
                  return (
                    <article
                      className="patient-card"
                      key={patient.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/patient/${patient.id}`)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          navigate(`/patient/${patient.id}`);
                        }
                      }}
                    >
                      <div className="patient-card-top">
                        <span className="patient-avatar">{initials(patient.full_name)}</span>
                        <div className="patient-badges-stack">
                          <span className={`badge badge-dot ${tgStatus.badgeClass}`}>
                            Telegram: {tgStatus.label}
                          </span>
                          <span className={`badge badge-dot ${badgeClass}`}>
                            {label}
                          </span>
                        </div>
                      </div>

                      <h2>{patient.full_name}</h2>
                      <small className="patient-phone" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <Phone size={12} aria-hidden="true" />
                        <span>{patient.phone_number || "No phone recorded"}</span>
                      </small>

                      <div className="patients-card-footer">
                        <button
                          type="button"
                          className="btn btn-tint btn-xs"
                          onClick={(event) => {
                            event.stopPropagation();
                            setTelegramPatient(patient);
                          }}
                        >
                          <Send size={12} aria-hidden="true" />
                          <span>Telegram link</span>
                        </button>
                        <span className="patients-card-link">
                          <span>View record</span>
                          <ArrowRight size={13} aria-hidden="true" />
                        </span>
                      </div>
                    </article>
                  );
                })}
              </section>
            ) : (
              <div className="content-card">
                <div className="empty-state">
                  <span className="empty-state-icon"><Users size={20} /></span>
                  <strong>No patients found</strong>
                  <p>{query ? "Try another name or phone number." : "Add your first patient to get started."}</p>
                  {!query && (
                    <Link className="btn btn-primary btn-sm" to="/patients/new" state={{ from: "/patients" }}>
                      <UserPlus size={14} /> Add patient
                    </Link>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <TelegramJoinModal
        patient={telegramPatient}
        onClose={() => setTelegramPatient(null)}
        onPatientUpdated={(updated) => {
          setPatients((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
          setTelegramPatient((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
        }}
      />
    </ClinicShell>
  );
}
