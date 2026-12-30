import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Info,
  QrCode,
  RefreshCw,
  Send,
  Trash2,
  UserPlus,
} from "lucide-react";
import toast from "react-hot-toast";
import brandMarkUrl from "../../assets/doctorprime-mark.png";
import TelegramJoinModal from "../../components/TelegramJoinModal.jsx";
import {
  DEMO_SAMPLE_PATIENTS,
  createDemoPatient,
  deleteDemoPatient,
  ensureDemoVisitorSession,
  listDemoPatients,
  listDemoReminders,
  subscribeDemoUpdates,
} from "../../services/demoService";
import { getBotUsername, getTelegramStatusInfo } from "../../services/telegramService";

function formatDateTime(value) {
  if (!value) return "Not recorded";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function ClinicDemoPage() {
  const [visitorId, setVisitorId] = useState("");
  const [patients, setPatients] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [setupError, setSetupError] = useState("");

  // Add test patient form
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [careNote, setCareNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [telegramPatientId, setTelegramPatientId] = useState(null);

  const loadVisitorData = useCallback(async (uid, { silent = false } = {}) => {
    if (!uid) return;
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const [rows, reminderRows] = await Promise.all([
        listDemoPatients(uid),
        listDemoReminders(uid),
      ]);
      setPatients(rows);
      setReminders(reminderRows);
      setSetupError("");
    } catch (err) {
      setSetupError(err.message || "Unable to load demo data from database.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    ensureDemoVisitorSession()
      .then((user) => {
        if (!active) return;
        setVisitorId(user.id);
        return loadVisitorData(user.id);
      })
      .catch((err) => {
        if (!active) return;
        setSetupError(err.message || "Unable to initialize your private demo session.");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadVisitorData]);

  useEffect(() => {
    if (!visitorId) return undefined;
    const unsubscribe = subscribeDemoUpdates(visitorId, () => loadVisitorData(visitorId, { silent: true }));
    const onFocus = () => loadVisitorData(visitorId, { silent: true });
    window.addEventListener("focus", onFocus);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") loadVisitorData(visitorId, { silent: true });
    }, 15000);
    return () => {
      unsubscribe();
      window.removeEventListener("focus", onFocus);
      window.clearInterval(interval);
    };
  }, [visitorId, loadVisitorData]);

  async function handleAddPatient(event) {
    event.preventDefault();
    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setFormError("Enter a name for your test patient.");
      return;
    }
    if (!visitorId) {
      setFormError("Your private demo session is not ready yet.");
      return;
    }

    setFormError("");
    setSubmitting(true);
    try {
      const created = await createDemoPatient({
        visitorId,
        fullName: trimmedName,
        phoneNumber: phoneNumber.trim() || null,
        careNote: careNote.trim() || null,
      });
      setPatients((prev) => [created, ...prev]);
      setFullName("");
      setPhoneNumber("");
      setCareNote("");
      toast.success("Test patient added. Scan the Telegram QR to connect.");
      setTelegramPatientId(created.id);
    } catch (err) {
      setFormError(err.message || "Unable to save test patient.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(patient) {
    if (!visitorId) return;
    try {
      await deleteDemoPatient(visitorId, patient.id);
      setPatients((prev) => prev.filter((item) => item.id !== patient.id));
      toast.success("Removed test patient");
    } catch (err) {
      toast.error(err.message || "Unable to remove test patient.");
    }
  }

  const patientNameById = new Map(patients.map((item) => [item.id, item.full_name]));
  const botUsername = getBotUsername() || "doctorprime4107bot";

  return (
    <div className="dp-home">
      <header className="dp-home-header">
        <div className="dp-home-container dp-home-nav-inner">
          <Link className="dp-home-brand" to="/" aria-label="DoctorPrime home">
            <img className="dp-home-brand-mark" src={brandMarkUrl} alt="" width={36} height={36} />
            <span className="dp-home-brand-text">
              <strong>DoctorPrime</strong>
              <small>Clinic Follow-ups</small>
            </span>
          </Link>
          <nav className="dp-home-nav" aria-label="Demo navigation">
            <Link to="/">Home</Link>
            <Link to="/for-clinics">Workflow guide</Link>
            <Link className="is-active" to="/clinic-demo">Clinic demo</Link>
          </nav>
          <div className="dp-home-actions">
            <Link className="dp-home-signin" to="/login">Sign in</Link>
          </div>
        </div>
      </header>

      <main className="clinic-demo-page">
        <div className="dp-home-container">
          <section className="clinic-demo-intro-card">
            <div>
              <span className="dp-home-eyebrow">SELF-GUIDED TELEGRAM CLINIC DEMO</span>
              <h1>Try onboarding a patient to Telegram</h1>
              <p>
                Follow the three steps below to see how your clinic connects patients without needing
                anyone else to run it. Every patient you add here stays isolated to your private
                browser session, so other visitors cannot see your names, numbers, or messages.
              </p>
            </div>
            <div className="clinic-demo-steps-mini">
              <div>
                <UserPlus size={16} aria-hidden="true" />
                <span><strong>1. Add test patient</strong> below</span>
              </div>
              <div>
                <QrCode size={16} aria-hidden="true" />
                <span><strong>2. Scan QR</strong> for <code>@{botUsername}</code></span>
              </div>
              <div>
                <CheckCircle2 size={16} aria-hidden="true" />
                <span><strong>3. Run /start</strong> in Telegram (<code>/stop</code> to opt out)</span>
              </div>
            </div>
          </section>

          {setupError && (
            <div className="demo-banner is-error" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <div style={{ flex: 1 }}>
                <strong>Demo database setup required</strong>
                <p>{setupError}</p>
                <p style={{ marginTop: 6 }}>
                  Run <code>supabase/migrations/20261228000000_telegram_join_and_demo.sql</code> in
                  your Supabase SQL Editor, then click Retry.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => loadVisitorData(visitorId)}
                disabled={!visitorId || loading}
              >
                <RefreshCw size={14} />
                <span>Retry</span>
              </button>
            </div>
          )}

          <div className="clinic-demo-layout">
            <section className="content-card card-pad">
              <h2>Add your own test patient</h2>
              <p className="card-description">
                Stored separately from real clinics in <code>demo_patients</code> under your private
                session.
              </p>
              <form className="demo-form" onSubmit={handleAddPatient} noValidate>
                <div className="nfu-field">
                  <label htmlFor="demo-name">Patient or your test name <span className="np-req">*</span></label>
                  <input
                    id="demo-name"
                    type="text"
                    maxLength={80}
                    placeholder="e.g. Dr. Priya (Phone Test)"
                    value={fullName}
                    onChange={(event) => {
                      setFullName(event.target.value);
                      if (formError) setFormError("");
                    }}
                    disabled={Boolean(setupError) || loading}
                  />
                </div>
                <div className="nfu-row">
                  <div className="nfu-field">
                    <label htmlFor="demo-phone">Phone label <span className="np-optional">(optional)</span></label>
                    <input
                      id="demo-phone"
                      type="tel"
                      maxLength={20}
                      placeholder="Optional reference number"
                      value={phoneNumber}
                      onChange={(event) => setPhoneNumber(event.target.value)}
                      disabled={Boolean(setupError) || loading}
                    />
                  </div>
                  <div className="nfu-field">
                    <label htmlFor="demo-note">Reminder note <span className="np-optional">(optional)</span></label>
                    <input
                      id="demo-note"
                      type="text"
                      maxLength={100}
                      placeholder="e.g. Morning medication check-in"
                      value={careNote}
                      onChange={(event) => setCareNote(event.target.value)}
                      disabled={Boolean(setupError) || loading}
                    />
                  </div>
                </div>
                {formError && <p className="np-error" role="alert">{formError}</p>}
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting || Boolean(setupError) || loading}
                >
                  <UserPlus size={15} />
                  <span>{submitting ? "Adding…" : "Add patient & get Telegram QR"}</span>
                </button>
              </form>
            </section>

            <section className="content-card card-pad">
              <div className="demo-card-header">
                <div>
                  <h2>Your demo patients</h2>
                  <p className="card-description">Real join tokens & statuses read from Supabase.</p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => loadVisitorData(visitorId, { silent: true })}
                  disabled={!visitorId || refreshing || loading}
                >
                  <RefreshCw size={14} />
                  <span>{refreshing ? "Refreshing…" : "Refresh"}</span>
                </button>
              </div>

              {loading ? (
                <div className="demo-empty" role="status">
                  <span className="dp-auth-spinner" aria-hidden="true" />
                  <span>Starting your private demo session…</span>
                </div>
              ) : patients.length === 0 ? (
                <div className="demo-empty">
                  <Send size={20} aria-hidden="true" />
                  <strong>No test patients added yet</strong>
                  <p>Add a patient on the left to generate a real Telegram join link and QR code.</p>
                </div>
              ) : (
                <div className="demo-patient-list">
                  {patients.map((patient) => {
                    const tgStatus = getTelegramStatusInfo(patient);
                    return (
                      <article className="demo-patient-item" key={patient.id}>
                        <div className="demo-patient-main">
                          <div>
                            <div className="demo-patient-title">
                              <strong>{patient.full_name}</strong>
                              <span className={`badge badge-dot ${tgStatus.badgeClass}`}>
                                {tgStatus.label}
                              </span>
                            </div>
                            <small>
                              {[
                                patient.phone_number,
                                patient.care_note,
                                patient.telegram_username ? `@${patient.telegram_username.replace(/^@/, "")}` : null,
                              ]
                                .filter(Boolean)
                                .join(" · ") || "Ready to link via Telegram"}
                            </small>
                          </div>
                          <div className="demo-patient-actions">
                            <button
                              type="button"
                              className="btn btn-primary btn-xs"
                              onClick={() => setTelegramPatientId(patient.id)}
                            >
                              <Send size={13} />
                              <span>Telegram link</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              aria-label={`Remove ${patient.full_name}`}
                              onClick={() => handleDelete(patient)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <section className="content-card card-pad" style={{ marginTop: 18 }}>
            <div className="demo-card-header">
              <div>
                <h2>Bot reminder activity</h2>
                <p className="card-description">
                  Real reminders and replies logged by the Telegram bot for your session. Nothing is simulated here.
                </p>
              </div>
              <span className="badge badge-purple">{reminders.length} recorded</span>
            </div>

            {reminders.length === 0 ? (
              <div className="demo-bot-notice">
                <Info size={16} aria-hidden="true" />
                <div>
                  <strong>Waiting for the Telegram bot</strong>
                  <p>
                    No messages have been recorded yet. Once your patient scans the QR code and the
                    Telegram bot service sends a reminder, delivery and reply statuses appear here
                    directly from <code>demo_reminders</code>.
                  </p>
                </div>
              </div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>PATIENT</th>
                      <th>MESSAGE</th>
                      <th>DELIVERY</th>
                      <th>REPLY</th>
                      <th>TIME</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reminders.map((item) => (
                      <tr key={item.id}>
                        <td><strong>{patientNameById.get(item.demo_patient_id) || "Demo patient"}</strong></td>
                        <td>{item.message_text}</td>
                        <td><span className="badge badge-purple">{item.delivery_status}</span></td>
                        <td><span className="badge badge-neutral">{item.reply_status}</span></td>
                        <td className="cell-muted">{formatDateTime(item.sent_at || item.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="content-card card-pad" style={{ marginTop: 18 }}>
            <div className="demo-card-header">
              <div>
                <h2>Sample reference records</h2>
                <p className="card-description">
                  Read-only examples showing the three Telegram connection states. Samples are never messaged.
                </p>
              </div>
              <span className="badge badge-neutral">Sample · Never messaged</span>
            </div>

            <div className="demo-samples-grid">
              {DEMO_SAMPLE_PATIENTS.map((sample) => {
                const tgStatus = getTelegramStatusInfo(sample);
                return (
                  <article className="demo-sample-card" key={sample.id}>
                    <div className="demo-sample-top">
                      <span className="badge badge-neutral">SAMPLE</span>
                      <span className={`badge badge-dot ${tgStatus.badgeClass}`}>{tgStatus.label}</span>
                    </div>
                    <h3>{sample.full_name}</h3>
                    <p>{sample.sampleHint}</p>
                    <small>{sample.care_note} · Never messaged</small>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      <TelegramJoinModal
        patient={patients.find((p) => p.id === telegramPatientId) || null}
        isDemo
        onClose={() => setTelegramPatientId(null)}
        onPatientUpdated={(updated) => {
          setPatients((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
        }}
      />
    </div>
  );
}
