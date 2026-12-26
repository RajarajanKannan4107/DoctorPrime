import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { loadPatients } from "../../services/patientStore.js";
import { loadSelectedDoctor } from "../../services/doctorStore.js";

const LOG_KEY = "dp_whatsapp_log_v1";

function createDemoPatientId() {
  return `DP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function nowTimeLabel() {
  return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" }).format(new Date());
}

function dateOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function formatReadableDate(dateString) {
  if (!dateString) return "soon";
  const [y, m, d] = dateString.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(
    new Date(y, m - 1, d, 12)
  );
}

function loadLog() {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

function saveLog(entries) {
  try {
    localStorage.setItem(LOG_KEY, JSON.stringify(entries.slice(0, 20)));
  } catch (_) {}
}

const TEMPLATES = [
  {
    id: "followup",
    label: "Follow-up reminder",
    tag: "UTILITY",
    quickReplies: {
      en: ["Confirm visit", "Reschedule", "Call me back"],
      hi: ["विज़िट कन्फर्म करें", "समय बदलें", "मुझे कॉल करें"],
      ta: ["நேரம் உறுதி", "மாற்றி அமை", "அழைக்கவும்"],
    },
    build: {
      en: ({ name, clinic, doctor, date, note }) =>
        `Hello ${name},\n\nThis is a friendly reminder from ${clinic} regarding your pending follow-up with ${doctor} scheduled around ${date}.${note ? `\n\nNote: ${note}` : ""}\n\nPlease reply below to confirm or reschedule. Reply STOP to opt out.`,
      hi: ({ name, clinic, doctor, date, note }) =>
        `नमस्ते ${name},\n\n${clinic} की ओर से ${doctor} के साथ आपकी लंबित फ़ॉलो-अप विज़िट (${date}) के लिए यह एक अनुस्मारक है।${note ? `\n\nनोट: ${note}` : ""}\n\nकृपया नीचे उत्तर दें। बंद करने के लिए STOP लिखें।`,
      ta: ({ name, clinic, doctor, date, note }) =>
        `வணக்கம் ${name},\n\n${clinic} மருத்துவமனையில் ${doctor} அவர்களுடனான உங்கள் பின்தொடர் சந்திப்பு (${date}) பற்றிய நினைவூட்டல்.${note ? `\n\nகுறிப்பு: ${note}` : ""}\n\nஉறுதிப்படுத்த கீழே பதிலளிக்கவும். நிறுத்த STOP என அனுப்பவும்.`,
    },
  },
  {
    id: "medication",
    label: "Medication check-in",
    tag: "UTILITY",
    quickReplies: {
      en: ["Taken today", "Missed a dose", "Need a refill"],
      hi: ["आज ली है", "एक खुराक छूटी", "रीफ़िल चाहिए"],
      ta: ["இன்று எடுத்தேன்", "தவறிவிட்டேன்", "மருந்து தேவை"],
    },
    build: {
      en: ({ name, clinic, doctor, note }) =>
        `Hello ${name},\n\nChecking in from ${clinic} on behalf of ${doctor}. Have you been able to take your prescribed medication today?${note ? `\n\nNote: ${note}` : ""}\n\nThis is a check-in only — contact the clinic directly for urgent symptoms.`,
      hi: ({ name, clinic, doctor, note }) =>
        `नमस्ते ${name},\n\n${clinic} से ${doctor} की ओर से हाल-चाल। क्या आपने आज अपनी निर्धारित दवा ली है?${note ? `\n\nनोट: ${note}` : ""}\n\nआपात स्थिति में कृपया सीधे क्लिनिक से संपर्क करें।`,
      ta: ({ name, clinic, doctor, note }) =>
        `வணக்கம் ${name},\n\n${clinic} சார்பாக ${doctor} கேட்கிறார்: இன்று உங்கள் மருந்தை எடுத்துக்கொண்டீர்களா?${note ? `\n\nகுறிப்பு: ${note}` : ""}\n\nஅவசரத்திற்கு மருத்துவமனையை நேரடியாக தொடர்பு கொள்ளவும்.`,
    },
  },
  {
    id: "confirm",
    label: "Appointment confirmation",
    tag: "UTILITY",
    quickReplies: {
      en: ["I will attend", "Reschedule", "Clinic directions"],
      hi: ["मैं आऊँगा/आऊँगी", "समय बदलें", "क्लिनिक का पता"],
      ta: ["வருவேன்", "நேரம் மாற்று", "வழி காட்டு"],
    },
    build: {
      en: ({ name, clinic, doctor, date, note }) =>
        `Hello ${name},\n\nYour appointment with ${doctor} at ${clinic} is confirmed for ${date}.${note ? `\n\nNote: ${note}` : ""}\n\nPlease arrive 10 minutes early. Let us know if you need to change the time.`,
      hi: ({ name, clinic, doctor, date, note }) =>
        `नमस्ते ${name},\n\n${clinic} में ${doctor} के साथ आपकी अपॉइंटमेंट ${date} को कन्फर्म हो गई है।${note ? `\n\nनोट: ${note}` : ""}\n\nकृपया 10 मिनट पहले पहुँचें।`,
      ta: ({ name, clinic, doctor, date, note }) =>
        `வணக்கம் ${name},\n\n${clinic} இல் ${doctor} உடனான உங்கள் சந்திப்பு ${date} அன்று உறுதி செய்யப்பட்டுள்ளது.${note ? `\n\nகுறிப்பு: ${note}` : ""}\n\n10 நிமிடங்கள் முன்னதாக வரவும்.`,
    },
  },
  {
    id: "custom",
    label: "Custom message",
    tag: "SESSION",
    quickReplies: {
      en: ["Got it, thanks", "Call me back"],
      hi: ["समझ गया, धन्यवाद", "मुझे कॉल करें"],
      ta: ["புரிந்தது, நன்றி", "அழைக்கவும்"],
    },
    build: {
      en: ({ name, clinic, doctor, note }) =>
        `Hello ${name},\n\n${note || `A quick update from ${doctor} at ${clinic}. Please reply if you have any questions.`}`,
      hi: ({ name, clinic, doctor, note }) =>
        `नमस्ते ${name},\n\n${note || `${clinic} में ${doctor} की ओर से एक संदेश। कृपया किसी भी प्रश्न के लिए उत्तर दें।`}`,
      ta: ({ name, clinic, doctor, note }) =>
        `வணக்கம் ${name},\n\n${note || `${clinic} இல் ${doctor} அவர்களிடமிருந்து தகவல். கேள்விகள் இருந்தால் பதிலளிக்கவும்.`}`,
    },
  },
];

const LANGUAGES = [
  { id: "en", label: "English" },
  { id: "hi", label: "हिन्दी" },
  { id: "ta", label: "தமிழ்" },
];

const DELIVERY_STEPS = ["sending", "sent", "delivered", "read"];

export default function WhatsAppPage() {
  const [patients] = useState(loadPatients);
  const [activeDoctor] = useState(loadSelectedDoctor);

  const [recipientMode, setRecipientMode] = useState("patient"); // "patient" | "demo"
  const [selectedPatientId, setSelectedPatientId] = useState(patients[0]?.id || "");
  const [demoPatientId, setDemoPatientId] = useState("");
  const [templateId, setTemplateId] = useState("followup");
  const [language, setLanguage] = useState("en");
  const [visitDate, setVisitDate] = useState(dateOffset(2));
  const [note, setNote] = useState("");
  const [consentChecked, setConsentChecked] = useState(true);
  const [sendMode, setSendMode] = useState("now"); // "now" | "schedule"
  const [scheduleTime, setScheduleTime] = useState("10:00");

  const [messages, setMessages] = useState([]);
  const [deliveryState, setDeliveryState] = useState("");
  const [log, setLog] = useState(loadLog);
  const [activeLogId, setActiveLogId] = useState(null);
  const timersRef = useRef([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) || patients[0],
    [patients, selectedPatientId]
  );

  const currentTemplate = useMemo(
    () => TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0],
    [templateId]
  );

  const recipientLabel = recipientMode === "patient"
    ? selectedPatient?.name || "Patient"
    : demoPatientId || "Demo Patient";

  const recipientPhone = recipientMode === "patient"
    ? selectedPatient?.phone || "+91 98765 00000"
    : "Demo ID (no phone)";

  const previewText = useMemo(
    () =>
      currentTemplate.build[language]({
        name: recipientMode === "patient" ? selectedPatient?.name?.split(" ")[0] || "there" : demoPatientId || "Patient",
        clinic: activeDoctor.clinic || "Demo Clinic",
        doctor: activeDoctor.name,
        date: formatReadableDate(visitDate),
        note: note.trim(),
      }),
    [activeDoctor.clinic, activeDoctor.name, currentTemplate, demoPatientId, language, note, recipientMode, selectedPatient, visitDate]
  );

  function clearTimers() {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }

  function handleGenerateDemoId() {
    const id = createDemoPatientId();
    setDemoPatientId(id);
    toast.success("Demo patient ID generated.");
  }

  function handleSimulateSend(event) {
    event.preventDefault();
    if (recipientMode === "demo" && !demoPatientId) {
      toast.error("Generate a demo patient ID first.");
      return;
    }
    if (!consentChecked) {
      toast.error("Confirm patient opt-in consent before simulating a reminder.");
      return;
    }

    clearTimers();
    const sentAt = nowTimeLabel();
    const entryId = `wa-${Date.now()}`;
    const isScheduled = sendMode === "schedule";

    const newMsg = {
      id: entryId,
      direction: "outbound",
      text: previewText,
      time: isScheduled ? `${formatReadableDate(visitDate)} · ${scheduleTime}` : sentAt,
      templateId,
      replies: currentTemplate.quickReplies[language],
      scheduled: isScheduled,
    };

    setMessages((prev) => [...prev.slice(-4), newMsg]);
    setActiveLogId(entryId);

    const newEntry = {
      id: entryId,
      recipient: recipientLabel,
      template: currentTemplate.label,
      language: LANGUAGES.find((l) => l.id === language)?.label || "English",
      status: isScheduled ? `Scheduled (${formatReadableDate(visitDate)}, ${scheduleTime})` : "Sending…",
      time: sentAt,
    };

    const nextLog = [newEntry, ...log].slice(0, 20);
    setLog(nextLog);
    saveLog(nextLog);

    if (isScheduled) {
      setDeliveryState("scheduled");
      toast.success("Reminder scheduled in demo mode.");
      return;
    }

    setDeliveryState("sending");
    toast("Demo only — simulating WhatsApp delivery.", { icon: "ℹ️" });

    DELIVERY_STEPS.slice(1).forEach((step, idx) => {
      const timer = window.setTimeout(() => {
        setDeliveryState(step);
        setLog((current) => {
          const updated = current.map((item) =>
            item.id === entryId && !item.status.startsWith("Replied")
              ? { ...item, status: step[0].toUpperCase() + step.slice(1) }
              : item
          );
          saveLog(updated);
          return updated;
        });
      }, (idx + 1) * 700);
      timersRef.current.push(timer);
    });
  }

  function handleQuickReply(replyText) {
    const replyMsg = {
      id: `reply-${Date.now()}`,
      direction: "inbound",
      text: replyText,
      time: nowTimeLabel(),
    };
    setMessages((prev) => [...prev.slice(-5), replyMsg]);
    setDeliveryState("read");

    if (activeLogId) {
      setLog((current) => {
        const updated = current.map((item) =>
          item.id === activeLogId ? { ...item, status: `Replied: ${replyText}` } : item
        );
        saveLog(updated);
        return updated;
      });
    }
    toast.success(`Patient reply simulated: "${replyText}"`);
  }

  function handleClearLog() {
    setLog([]);
    saveLog([]);
    setMessages([]);
    setDeliveryState("");
    setActiveLogId(null);
    toast.success("Demo log cleared.");
  }

  function deliveryTick(state) {
    if (state === "sending") return <span className="wa-tick wa-tick-pending">◷</span>;
    if (state === "sent") return <span className="wa-tick">✓</span>;
    if (state === "delivered") return <span className="wa-tick">✓✓</span>;
    if (state === "read") return <span className="wa-tick wa-tick-read">✓✓</span>;
    if (state === "scheduled") return <span className="wa-tick wa-tick-pending">🗓</span>;
    return null;
  }

  const lastOutbound = [...messages].reverse().find((m) => m.direction === "outbound");

  return (
    <div className="whatsapp-page">
      <header className="whatsapp-header">
        <Link className="whatsapp-brand" to="/">DoctorPrime</Link>
        <nav aria-label="Application navigation">
          <Link to="/">Home</Link>
          <Link to="/patients">Patients</Link>
          <Link to="/dashboard">Dashboard</Link>
        </nav>
      </header>

      <main className="whatsapp-content wa-wide">
        <div className="wa-hero">
          <div>
            <p className="whatsapp-eyebrow">FOLLOW-UP WORKFLOW · INTERACTIVE DEMO</p>
            <h1>WhatsApp follow-up studio</h1>
            <p className="whatsapp-intro">
              Preview templates in multiple languages, verify consent, simulate delivery ticks, and test patient quick-replies.
            </p>
          </div>
          <Link className="whatsapp-dashboard-link wa-hero-link" to="/dashboard">
            Open dashboard <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="wa-studio-grid">
          {/* Left: Composer */}
          <section className="whatsapp-card" aria-labelledby="composer-title">
            <div className="whatsapp-card-heading">
              <span className="whatsapp-icon" aria-hidden="true">W</span>
              <div>
                <h2 id="composer-title">Compose reminder</h2>
                <p>Select a recipient, template, and language.</p>
              </div>
            </div>

            <form onSubmit={handleSimulateSend} className="wa-form">
              {/* Recipient Mode Toggle */}
              <div className="wa-field">
                <span className="whatsapp-label">Recipient</span>
                <div className="wa-segment" role="group" aria-label="Recipient type">
                  <button
                    type="button"
                    className={recipientMode === "patient" ? "is-active" : ""}
                    onClick={() => setRecipientMode("patient")}
                  >
                    Clinic patient
                  </button>
                  <button
                    type="button"
                    className={recipientMode === "demo" ? "is-active" : ""}
                    onClick={() => setRecipientMode("demo")}
                  >
                    Demo ID
                  </button>
                </div>

                {recipientMode === "patient" ? (
                  <select
                    className="wa-select"
                    aria-label="Choose patient"
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.code || p.id}) · {p.risk === "high" ? "High risk" : "Normal"}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="patient-id-row">
                    <input
                      id="patient-id"
                      readOnly
                      value={demoPatientId}
                      placeholder="Generate an ID to continue"
                    />
                    <button
                      className="whatsapp-button whatsapp-button-secondary"
                      type="button"
                      onClick={handleGenerateDemoId}
                    >
                      Generate ID
                    </button>
                  </div>
                )}
              </div>

              {/* Template Picker */}
              <div className="wa-field">
                <span className="whatsapp-label">Message template</span>
                <div className="wa-template-grid">
                  {TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      className={`wa-template-chip${templateId === tpl.id ? " is-selected" : ""}`}
                      onClick={() => setTemplateId(tpl.id)}
                    >
                      <strong>{tpl.label}</strong>
                      <span>{tpl.tag}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Language & Date */}
              <div className="wa-row">
                <div className="wa-field">
                  <span className="whatsapp-label">Language</span>
                  <div className="wa-lang-pills" role="group" aria-label="Message language">
                    {LANGUAGES.map((lang) => (
                      <button
                        key={lang.id}
                        type="button"
                        className={language === lang.id ? "is-active" : ""}
                        onClick={() => setLanguage(lang.id)}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="wa-field">
                  <label className="whatsapp-label" htmlFor="wa-date">Visit date</label>
                  <input
                    id="wa-date"
                    className="wa-input"
                    type="date"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                  />
                </div>
              </div>

              {/* Personal Note */}
              <div className="wa-field">
                <label className="whatsapp-label" htmlFor="wa-note">
                  {templateId === "custom" ? "Custom message" : "Optional note"}
                </label>
                <textarea
                  id="wa-note"
                  className="wa-textarea"
                  maxLength={240}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    templateId === "custom"
                      ? "Write your message to the patient..."
                      : "e.g. Please bring your previous lab reports."
                  }
                />
              </div>

              {/* Send Mode */}
              <div className="wa-field">
                <span className="whatsapp-label">Delivery timing</span>
                <div className="wa-timing-row">
                  <div className="wa-segment" role="group" aria-label="Delivery timing">
                    <button type="button" className={sendMode === "now" ? "is-active" : ""} onClick={() => setSendMode("now")}>
                      Send now
                    </button>
                    <button type="button" className={sendMode === "schedule" ? "is-active" : ""} onClick={() => setSendMode("schedule")}>
                      Schedule
                    </button>
                  </div>
                  {sendMode === "schedule" && (
                    <input
                      type="time"
                      className="wa-input wa-time-input"
                      aria-label="Scheduled time"
                      value={scheduleTime}
                      onChange={(e) => setScheduleTime(e.target.value)}
                    />
                  )}
                </div>
              </div>

              {/* Consent Gate */}
              <label className={`wa-consent${consentChecked ? " is-checked" : ""}`} htmlFor="wa-consent">
                <input
                  id="wa-consent"
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                />
                <span>
                  <strong>Patient opt-in verified</strong>
                  <small>Consent recorded for appointment & follow-up reminders.</small>
                </span>
              </label>

              <button
                className="whatsapp-button whatsapp-button-primary"
                type="submit"
                disabled={!consentChecked}
              >
                {sendMode === "schedule" ? "Schedule demo reminder" : "Simulate WhatsApp reminder"}
              </button>
            </form>
          </section>

          {/* Right: Live Phone Preview */}
          <section className="wa-phone-col" aria-label="Live WhatsApp preview">
            <div className="wa-phone">
              <div className="wa-phone-topbar">
                <div className="wa-phone-avatar">D</div>
                <div className="wa-phone-meta">
                  <strong>
                    {activeDoctor.clinic || "Demo Clinic"} <span className="wa-verified" title="Demo verified badge">✓</span>
                  </strong>
                  <small>{recipientLabel} · {recipientPhone}</small>
                </div>
              </div>

              <div className="wa-phone-chat">
                <div className="wa-date-chip">TODAY · DEMO PREVIEW</div>

                {messages.length === 0 ? (
                  <div className="wa-bubble wa-bubble-out wa-bubble-preview">
                    <span className="wa-preview-tag">LIVE DRAFT</span>
                    <p>{previewText}</p>
                    <span className="wa-bubble-meta">{nowTimeLabel()}</span>
                  </div>
                ) : (
                  messages.map((msg, index) => (
                    <div
                      key={msg.id}
                      className={`wa-bubble ${msg.direction === "inbound" ? "wa-bubble-in" : "wa-bubble-out"}`}
                    >
                      <p>{msg.text}</p>
                      <span className="wa-bubble-meta">
                        {msg.time}{" "}
                        {msg.direction === "outbound" && index === messages.length - 1
                          ? deliveryTick(deliveryState)
                          : msg.direction === "outbound"
                            ? deliveryTick("read")
                            : null}
                      </span>
                    </div>
                  ))
                )}

                {lastOutbound && (
                  <div className="wa-quick-replies">
                    <span className="wa-qr-label">Try a simulated patient reply:</span>
                    <div className="wa-qr-buttons">
                      {lastOutbound.replies.map((reply) => (
                        <button
                          key={reply}
                          type="button"
                          className="wa-qr-btn"
                          onClick={() => handleQuickReply(reply)}
                        >
                          {reply}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="wa-phone-status">
                {deliveryState ? (
                  <span>
                    Status: <strong>{deliveryState[0].toUpperCase() + deliveryState.slice(1)}</strong>
                  </span>
                ) : (
                  <span>Hit “Simulate WhatsApp reminder” to send draft</span>
                )}
              </div>
            </div>

            <aside className="whatsapp-disclaimer">
              <strong>WhatsApp is not connected.</strong>
              <span>Real delivery needs clinic setup, patient consent, and Meta-approved message templates.</span>
            </aside>
          </section>
        </div>

        {/* Demo Activity Log */}
        <section className="whatsapp-card wa-log-card" aria-labelledby="wa-log-title">
          <div className="wa-log-header">
            <div>
              <h2 id="wa-log-title">Recent demo activity</h2>
              <p>Saved locally in your browser to preview clinic tracking.</p>
            </div>
            {log.length > 0 && (
              <button type="button" className="whatsapp-button whatsapp-button-secondary wa-clear-btn" onClick={handleClearLog}>
                Clear log
              </button>
            )}
          </div>

          {log.length === 0 ? (
            <p className="wa-log-empty">No reminders simulated yet. Send one above to see it tracked here.</p>
          ) : (
            <div className="wa-log-scroll">
              <table className="wa-log-table">
                <thead>
                  <tr>
                    <th>RECIPIENT</th>
                    <th>TEMPLATE</th>
                    <th>LANGUAGE</th>
                    <th>STATUS</th>
                    <th>TIME</th>
                  </tr>
                </thead>
                <tbody>
                  {log.map((entry) => (
                    <tr key={entry.id}>
                      <td><strong>{entry.recipient}</strong></td>
                      <td>{entry.template}</td>
                      <td>{entry.language}</td>
                      <td>
                        <span className={`wa-status-pill${entry.status.startsWith("Replied") ? " is-replied" : entry.status.startsWith("Scheduled") ? " is-scheduled" : ""}`}>
                          {entry.status}
                        </span>
                      </td>
                      <td>{entry.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
