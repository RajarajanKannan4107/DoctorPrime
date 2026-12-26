import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  addPatient,
  generatePatientCode,
  generatePatientId,
  loadPatients,
  pickAvatarTone,
} from "../../services/patientStore.js";
import { addTask, generateTaskId } from "../../services/taskStore.js";

const CONDITION_OPTIONS = [
  "Long-term care",
  "Routine follow-up",
  "Post-visit check-in",
  "Medication review",
  "Diabetes care",
  "Hypertension care",
];

function dateOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function displayDate(dateString, options = { day: "numeric", month: "short", year: "numeric" }) {
  if (!dateString) return "";
  const [year, month, day] = dateString.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", options).format(new Date(year, month - 1, day, 12));
}

function validPhone(value) {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
}

export default function NewPatientPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = location.state?.from || "/dashboard";

  const [createFollowUp, setCreateFollowUp] = useState(true);
  const [conditionValue, setConditionValue] = useState("");
  const [conditionOpen, setConditionOpen] = useState(false);
  const [activeOptionIdx, setActiveOptionIdx] = useState(-1);
  const conditionRef = useRef(null);
  const [errors, setErrors] = useState({});
  const [created, setCreated] = useState(null);

  const filteredConditions = CONDITION_OPTIONS.filter((opt) =>
    opt.toLowerCase().includes(conditionValue.trim().toLowerCase())
  );

  useEffect(() => {
    if (!conditionOpen) return;
    function onOutside(e) {
      if (conditionRef.current && !conditionRef.current.contains(e.target)) {
        setConditionOpen(false);
        setActiveOptionIdx(-1);
      }
    }
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [conditionOpen]);

  function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    const name = String(formData.get("name") || "").trim();
    const ageRaw = String(formData.get("age") || "").trim();
    const age = Number(ageRaw);
    const gender = String(formData.get("gender") || "").trim();
    const bloodGroup = String(formData.get("bloodGroup") || "").trim();
    const phone = String(formData.get("phone") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const address = String(formData.get("address") || "").trim();
    const emergencyName = String(formData.get("emergencyName") || "").trim();
    const emergencyPhone = String(formData.get("emergencyPhone") || "").trim();
    const condition = String(formData.get("condition") || "").trim();
    const risk = String(formData.get("risk") || "normal");
    const medication = String(formData.get("medication") || "").trim();
    const nextVisitRaw = String(formData.get("nextVisit") || "").trim();
    const owner = String(formData.get("owner") || "Neha");
    const notes = String(formData.get("notes") || "").trim();
    const reminderConsent = formData.get("reminderConsent") === "on";
    const followUpDate = String(formData.get("followUpDate") || "").trim();
    const followUpReason = String(formData.get("followUpReason") || "").trim();

    const nextErrors = {};
    if (!name) nextErrors.name = "Enter the patient's full name.";
    if (!ageRaw || Number.isNaN(age) || age < 0 || age > 120) {
      nextErrors.age = "Enter a valid age between 0 and 120.";
    }
    if (!validPhone(phone)) {
      nextErrors.phone = "Enter a valid phone number (8–15 digits).";
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (emergencyPhone && !validPhone(emergencyPhone)) {
      nextErrors.emergencyPhone = "Enter a valid emergency contact number.";
    }
    if (!condition) nextErrors.condition = "Enter a care type or primary condition.";
    if (createFollowUp && !followUpDate) {
      nextErrors.followUpDate = "Select a follow-up date.";
    }
    if (createFollowUp && !followUpReason) {
      nextErrors.followUpReason = "Enter a reason for the follow-up.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const existingPatients = loadPatients();
    const patientId = generatePatientId();
    const patientCode = generatePatientCode(existingPatients);

    const newPatient = {
      id: patientId,
      code: patientCode,
      name,
      age,
      gender,
      bloodGroup,
      phone,
      email,
      address,
      emergencyContact: emergencyName || emergencyPhone ? { name: emergencyName, phone: emergencyPhone } : null,
      condition,
      risk,
      medication: medication || "Not recorded",
      medicationStatus: "No reply",
      medicationDate: "Added today",
      nextVisit: nextVisitRaw ? displayDate(nextVisitRaw) : (followUpDate && createFollowUp ? displayDate(followUpDate) : "Not scheduled"),
      owner,
      notes,
      reminderConsent,
      tone: pickAvatarTone(existingPatients.length),
      createdAt: new Date().toISOString(),
    };

    addPatient(newPatient);

    let createdTaskId = null;
    if (createFollowUp) {
      createdTaskId = generateTaskId();
      const shortDate = displayDate(followUpDate, { day: "numeric", month: "short" });
      addTask({
        id: createdTaskId,
        patientId,
        dueDate: followUpDate,
        reason: followUpReason,
        owner,
        risk,
        status: "pending",
        events: [
          {
            date: shortDate,
            text: `Patient ${name} (${patientCode}) added. Initial follow-up assigned to ${owner}.`,
            open: true,
          },
        ],
      });
    }

    setCreated({ patient: newPatient, taskId: createdTaskId });
  }

  return (
    <div className="nfu-shell">
      <header className="nfu-header">
        <button className="nfu-back" type="button" onClick={() => navigate(returnTo)} aria-label="Back">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M19 12H5m7-7-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back
        </button>
        <div className="nfu-header-title">
          <span className="nfu-eyebrow">PATIENT RECORDS</span>
          <h1>New patient</h1>
        </div>
      </header>

      <main className="nfu-main">
        {created ? (
          <div className="nfu-success">
            <div className="nfu-success-icon">✓</div>
            <h2>Patient added</h2>
            <p>
              <strong>{created.patient.name}</strong> ({created.patient.code}) has been saved to your clinic workspace.
              {created.taskId ? " Their initial follow-up is now in the queue." : ""}
            </p>
            <div className="nfu-actions" style={{ justifyContent: "center", marginTop: 12 }}>
              <button className="nfu-btn nfu-btn-cancel" type="button" onClick={() => navigate("/patients")}>
                View patient directory
              </button>
              {created.taskId ? (
                <button className="nfu-btn nfu-btn-submit" type="button" onClick={() => navigate(`/patient/${created.taskId}`)}>
                  Open follow-up
                </button>
              ) : (
                <button className="nfu-btn nfu-btn-submit" type="button" onClick={() => navigate("/dashboard")}>
                  Back to dashboard
                </button>
              )}
            </div>
          </div>
        ) : (
          <form className="nfu-form" onSubmit={handleSubmit} noValidate>
            {/* Basic Information */}
            <div className="nfu-section">
              <h2 className="nfu-section-title">Basic information</h2>
              <div className="nfu-row">
                <div className="nfu-field">
                  <label htmlFor="np-name">Full name <span className="np-req">*</span></label>
                  <input id="np-name" name="name" type="text" maxLength={80} placeholder="e.g. Priya Nair" required />
                  {errors.name && <span className="np-error">{errors.name}</span>}
                </div>
                <div className="nfu-field">
                  <label htmlFor="np-age">Age <span className="np-req">*</span></label>
                  <input id="np-age" name="age" type="number" min={0} max={120} placeholder="e.g. 45" required />
                  {errors.age && <span className="np-error">{errors.age}</span>}
                </div>
              </div>
              <div className="nfu-row">
                <div className="nfu-field">
                  <label htmlFor="np-gender">Gender</label>
                  <select id="np-gender" name="gender" defaultValue="">
                    <option value="">Prefer not to say</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="nfu-field">
                  <label htmlFor="np-blood">Blood group</label>
                  <select id="np-blood" name="bloodGroup" defaultValue="">
                    <option value="">Not specified</option>
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Contact Details */}
            <div className="nfu-section">
              <h2 className="nfu-section-title">Contact details</h2>
              <div className="nfu-row">
                <div className="nfu-field">
                  <label htmlFor="np-phone">Phone / WhatsApp number <span className="np-req">*</span></label>
                  <input id="np-phone" name="phone" type="tel" inputMode="tel" placeholder="+91 98765 43210" required />
                  {errors.phone && <span className="np-error">{errors.phone}</span>}
                </div>
                <div className="nfu-field">
                  <label htmlFor="np-email">Email address</label>
                  <input id="np-email" name="email" type="email" placeholder="patient@example.com" />
                  {errors.email && <span className="np-error">{errors.email}</span>}
                </div>
              </div>
              <div className="nfu-field">
                <label htmlFor="np-address">Address / city</label>
                <input id="np-address" name="address" type="text" maxLength={160} placeholder="Area, city, or street address" />
              </div>
            </div>

            {/* Emergency Contact */}
            <div className="nfu-section">
              <h2 className="nfu-section-title">Emergency contact <span className="np-optional">(optional)</span></h2>
              <div className="nfu-row">
                <div className="nfu-field">
                  <label htmlFor="np-em-name">Contact name & relationship</label>
                  <input id="np-em-name" name="emergencyName" type="text" maxLength={80} placeholder="e.g. Suresh Nair (Spouse)" />
                </div>
                <div className="nfu-field">
                  <label htmlFor="np-em-phone">Emergency phone</label>
                  <input id="np-em-phone" name="emergencyPhone" type="tel" inputMode="tel" placeholder="+91 98765 00000" />
                  {errors.emergencyPhone && <span className="np-error">{errors.emergencyPhone}</span>}
                </div>
              </div>
            </div>

            {/* Care & Risk Profile */}
            <div className="nfu-section">
              <h2 className="nfu-section-title">Care & risk profile</h2>
              <div className="nfu-row">
                <div className="nfu-field">
                  <label htmlFor="np-condition">Care type / condition <span className="np-req">*</span></label>
                  <div className="np-combo" ref={conditionRef}>
                    <input
                      id="np-condition"
                      name="condition"
                      type="text"
                      maxLength={80}
                      autoComplete="off"
                      placeholder="e.g. Long-term care"
                      role="combobox"
                      aria-expanded={conditionOpen}
                      aria-controls="np-condition-listbox"
                      aria-autocomplete="list"
                      value={conditionValue}
                      onFocus={() => setConditionOpen(true)}
                      onChange={(e) => {
                        setConditionValue(e.target.value);
                        setConditionOpen(true);
                        setActiveOptionIdx(-1);
                        if (errors.condition) setErrors((prev) => ({ ...prev, condition: undefined }));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowDown") {
                          e.preventDefault();
                          setConditionOpen(true);
                          setActiveOptionIdx((idx) => Math.min(idx + 1, filteredConditions.length - 1));
                        } else if (e.key === "ArrowUp") {
                          e.preventDefault();
                          setActiveOptionIdx((idx) => Math.max(idx - 1, 0));
                        } else if (e.key === "Enter" && conditionOpen && activeOptionIdx >= 0 && filteredConditions[activeOptionIdx]) {
                          e.preventDefault();
                          setConditionValue(filteredConditions[activeOptionIdx]);
                          setConditionOpen(false);
                          setActiveOptionIdx(-1);
                        } else if (e.key === "Escape") {
                          setConditionOpen(false);
                          setActiveOptionIdx(-1);
                        }
                      }}
                      required
                    />
                    <button
                      type="button"
                      className={`np-combo-toggle${conditionOpen ? " is-open" : ""}`}
                      aria-label="Toggle care type suggestions"
                      tabIndex={-1}
                      onClick={() => setConditionOpen((o) => !o)}
                    >
                      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    {conditionOpen && filteredConditions.length > 0 && (
                      <ul className="np-combo-menu" id="np-condition-listbox" role="listbox">
                        {filteredConditions.map((option, idx) => (
                          <li
                            key={option}
                            role="option"
                            aria-selected={conditionValue === option}
                            className={`np-combo-option${idx === activeOptionIdx ? " is-active" : ""}${conditionValue === option ? " is-selected" : ""}`}
                            onMouseEnter={() => setActiveOptionIdx(idx)}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setConditionValue(option);
                              setConditionOpen(false);
                              setActiveOptionIdx(-1);
                              if (errors.condition) setErrors((prev) => ({ ...prev, condition: undefined }));
                            }}
                          >
                            <span>{option}</span>
                            {conditionValue === option && <span className="np-combo-check">✓</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {errors.condition && <span className="np-error">{errors.condition}</span>}
                </div>
                <div className="nfu-field">
                  <label htmlFor="np-risk">Priority / risk level</label>
                  <select id="np-risk" name="risk" defaultValue="normal">
                    <option value="normal">Normal priority</option>
                    <option value="high">High risk</option>
                  </select>
                </div>
              </div>
              <div className="nfu-row">
                <div className="nfu-field">
                  <label htmlFor="np-medication">Current medication</label>
                  <input id="np-medication" name="medication" type="text" maxLength={120} placeholder="e.g. Metformin 500mg" />
                </div>
                <div className="nfu-field">
                  <label htmlFor="np-owner">Assigned care owner</label>
                  <select id="np-owner" name="owner" defaultValue="Neha">
                    <option>Neha</option>
                    <option>Amit</option>
                    <option>Unassigned</option>
                  </select>
                </div>
              </div>
              <div className="nfu-field">
                <label htmlFor="np-next-visit">Next scheduled visit</label>
                <input id="np-next-visit" name="nextVisit" type="date" defaultValue={dateOffset(7)} />
              </div>
            </div>

            {/* Optional Initial Follow-up */}
            <div className="nfu-section">
              <label className="np-check-row" htmlFor="np-create-followup">
                <input
                  id="np-create-followup"
                  type="checkbox"
                  checked={createFollowUp}
                  onChange={(e) => setCreateFollowUp(e.target.checked)}
                />
                <span>
                  <strong>Schedule an initial follow-up task</strong>
                  <small>Adds this patient straight to your care queue so they show up under Needs your attention.</small>
                </span>
              </label>

              {createFollowUp && (
                <div className="nfu-row" style={{ marginTop: 18 }}>
                  <div className="nfu-field">
                    <label htmlFor="np-fu-date">Follow-up date <span className="np-req">*</span></label>
                    <input id="np-fu-date" name="followUpDate" type="date" defaultValue={dateOffset(2)} required />
                    {errors.followUpDate && <span className="np-error">{errors.followUpDate}</span>}
                  </div>
                  <div className="nfu-field">
                    <label htmlFor="np-fu-reason">Reason <span className="np-req">*</span></label>
                    <input id="np-fu-reason" name="followUpReason" type="text" maxLength={100} defaultValue="Initial care check-in" placeholder="e.g. Lab results review" required />
                    {errors.followUpReason && <span className="np-error">{errors.followUpReason}</span>}
                  </div>
                </div>
              )}
            </div>

            {/* Notes & Consent */}
            <div className="nfu-section">
              <h2 className="nfu-section-title">Notes & consent</h2>
              <div className="nfu-field">
                <label htmlFor="np-notes">Clinical / internal notes <span className="np-optional">(allergies, preferences, etc.)</span></label>
                <textarea
                  id="np-notes"
                  name="notes"
                  maxLength={400}
                  placeholder="Optional notes visible only to clinic staff"
                />
              </div>
              <label className="np-check-row" htmlFor="np-consent">
                <input id="np-consent" name="reminderConsent" type="checkbox" defaultChecked />
                <span>
                  <strong>WhatsApp & follow-up reminder consent</strong>
                  <small>Patient has agreed to receive appointment reminders and care check-ins.</small>
                </span>
              </label>
            </div>

            <div className="nfu-actions">
              <button className="nfu-btn nfu-btn-cancel" type="button" onClick={() => navigate(returnTo)}>
                Cancel
              </button>
              <button className="nfu-btn nfu-btn-submit" type="submit">
                Save patient
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
