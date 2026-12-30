import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Send, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import ClinicShell from "../../components/ClinicShell.jsx";
import TelegramJoinModal from "../../components/TelegramJoinModal.jsx";
import { useAuth } from "../../context/AuthContext";
import {
  createInitialFollowUp,
  createPatient,
  getPatientDoctorId,
} from "../../services/patientService";
import { createMedicationSchedule } from "../../services/clinicService";

function validPhone(value) {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10) return true;
  if (digits.length === 11 && digits.startsWith("0")) return true;
  return /^91\d{10}$/.test(digits);
}

function normalizePhone(value) {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return digits.length === 10 ? `91${digits}` : digits;
}

export default function NewPatientPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, role } = useAuth();
  const doctorId = getPatientDoctorId(profile, role);
  const returnTo = location.state?.from || "/patients";
  const [createFollowUp, setCreateFollowUp] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(null);
  const [telegramModalPatient, setTelegramModalPatient] = useState(null);
  const [createMedication, setCreateMedication] = useState(false);
  const [medications, setMedications] = useState([
    { id: 1, name: "", dose: "", startDate: "", endDate: "", breakfast: false, lunch: false, dinner: false },
  ]);

  function updateMedication(id, field, value) {
    setMedications((current) =>
      current.map((medicine) => (medicine.id === id ? { ...medicine, [field]: value } : medicine))
    );
  }

  function addMedication() {
    setMedications((current) => [
      ...current,
      {
        id: Date.now(),
        name: "",
        dose: "",
        startDate: "",
        endDate: "",
        breakfast: false,
        lunch: false,
        dinner: false,
      },
    ]);
  }

  function removeMedication(id) {
    setMedications((current) =>
      current.length === 1 ? current : current.filter((medicine) => medicine.id !== id)
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") || "").trim();
    const phone = normalizePhone(String(formData.get("phone") || ""));
    const consent = formData.get("consent") === "on";
    const followUpDate = String(formData.get("followUpDate") || "").trim();
    const followUpReason = String(formData.get("followUpReason") || "").trim();
    const nextErrors = {};
    if (!name) nextErrors.name = "Enter the patient's full name.";
    if (!validPhone(phone)) nextErrors.phone = "Enter a 10-digit Indian mobile number or 91 followed by 10 digits.";
    if (createFollowUp && !followUpDate) nextErrors.followUpDate = "Select a follow-up date.";
    if (createFollowUp && !followUpReason) nextErrors.followUpReason = "Enter a reason for the follow-up.";
    if (role === "doctor" && createMedication) {
      medications.forEach((medicine, index) => {
        if (!medicine.name.trim()) nextErrors[`medicineName${index}`] = "Enter the medicine name.";
        if (!medicine.dose.trim()) nextErrors[`medicineDose${index}`] = "Enter the dose.";
        if (!medicine.startDate) nextErrors[`medicineStart${index}`] = "Select a start date.";
        if (!medicine.breakfast && !medicine.lunch && !medicine.dinner) {
          nextErrors[`mealSlots${index}`] = "Select at least one meal time.";
        }
      });
    }

    setErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length || !doctorId) {
      if (!doctorId) setFormError("No clinic is associated with this account.");
      return;
    }

    setSubmitting(true);
    try {
      const patient = await createPatient({
        doctorId,
        fullName: name,
        phoneNumber: phone,
        consentStatus: consent ? "granted" : "pending",
      });

      if (role === "doctor" && createMedication) {
        await Promise.all(
          medications.map((medicine) =>
            createMedicationSchedule({
              doctorId,
              patientId: patient.id,
              medicineName: medicine.name.trim(),
              dose: medicine.dose.trim(),
              startDate: medicine.startDate,
              endDate: medicine.endDate || null,
              breakfast: medicine.breakfast,
              lunch: medicine.lunch,
              dinner: medicine.dinner,
            })
          )
        );
      }

      let followUp = null;
      if (createFollowUp) {
        followUp = await createInitialFollowUp({
          doctorId,
          patientId: patient.id,
          dueDate: followUpDate,
          reason: followUpReason,
        });
      }
      toast.success("Patient saved");
      setCreated({ patient, followUp });
    } catch (err) {
      setFormError(err.message || "Unable to save the patient.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ClinicShell
      section="Patients"
      title="New patient"
      activeNav="patients-new"
      actions={
        <button className="btn btn-secondary btn-sm" type="button" onClick={() => navigate(returnTo)}>
          <ArrowLeft size={15} />
          <span>Back</span>
        </button>
      }
    >
      <div className="nfu-main">
        {created ? (
          <div className="nfu-success">
            <div className="nfu-success-icon">✓</div>
            <h2>Patient saved</h2>
            <p>
              <strong>{created.patient.full_name}</strong> was added to your clinic directory.
              {created.followUp ? " An initial follow-up was scheduled." : ""}
            </p>
            <div className="tg-offer-card">
              <div>
                <strong>Connect {created.patient.full_name} on Telegram</strong>
                <p>Share their QR code or join link now so they can start receiving clinic reminders.</p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setTelegramModalPatient(created.patient)}
              >
                <Send size={15} />
                <span>Telegram link</span>
              </button>
            </div>
            <div className="tg-success-actions">
              <Link className="btn btn-secondary" to="/patients">
                Patient directory
              </Link>
              <Link className="btn btn-tint" to={`/patient/${created.patient.id}`}>
                Open patient record
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="page-heading">
              <div>
                <p className="eyebrow">PATIENT RECORDS</p>
                <h1>Register new patient</h1>
                <p className="page-subtitle">Add contact details, reminder consent, and optional initial care plans.</p>
              </div>
            </div>

            <form className="nfu-form" onSubmit={handleSubmit} noValidate>
              <section className="nfu-section">
                <h2 className="nfu-section-title">Patient details</h2>
                <div className="nfu-row">
                  <div className="nfu-field">
                    <label htmlFor="np-name">Full name <span className="np-req">*</span></label>
                    <input id="np-name" name="name" type="text" maxLength={80} placeholder="e.g. Aarav Mehta" required />
                    {errors.name && <span className="np-error">{errors.name}</span>}
                  </div>
                  <div className="nfu-field">
                    <label htmlFor="np-phone">Phone number <span className="np-req">*</span></label>
                    <input id="np-phone" name="phone" type="tel" inputMode="tel" placeholder="9876543210" required />
                    {errors.phone && <span className="np-error">{errors.phone}</span>}
                  </div>
                </div>
                <label className="np-check-row" htmlFor="np-consent">
                  <input id="np-consent" name="consent" type="checkbox" defaultChecked={false} />
                  <span>
                    <strong>Telegram reminder consent</strong>
                    <small>Check only if the patient has granted consent now (saved as granted); otherwise saved as pending.</small>
                  </span>
                </label>
              </section>

              <section className="nfu-section">
                <label className="np-check-row" htmlFor="np-create-followup">
                  <input
                    id="np-create-followup"
                    type="checkbox"
                    checked={createFollowUp}
                    onChange={(event) => setCreateFollowUp(event.target.checked)}
                  />
                  <span>
                    <strong>Create an initial follow-up</strong>
                    <small>Schedule a return visit or check-in right away.</small>
                  </span>
                </label>
                {createFollowUp && (
                  <div className="nfu-row" style={{ marginTop: 16 }}>
                    <div className="nfu-field">
                      <label htmlFor="np-followup-date">Follow-up date</label>
                      <input id="np-followup-date" name="followUpDate" type="date" />
                      {errors.followUpDate && <span className="np-error">{errors.followUpDate}</span>}
                    </div>
                    <div className="nfu-field">
                      <label htmlFor="np-followup-reason">Reason</label>
                      <input id="np-followup-reason" name="followUpReason" type="text" maxLength={100} placeholder="e.g. Post-op wound check" />
                      {errors.followUpReason && <span className="np-error">{errors.followUpReason}</span>}
                    </div>
                  </div>
                )}
              </section>

              {role === "doctor" && (
                <section className="nfu-section">
                  <label className="np-check-row" htmlFor="np-create-medication">
                    <input
                      id="np-create-medication"
                      type="checkbox"
                      checked={createMedication}
                      onChange={(event) => setCreateMedication(event.target.checked)}
                    />
                    <span>
                      <strong>Add medication schedule</strong>
                      <small>Set daily meal-time reminders for prescribed medicines.</small>
                    </span>
                  </label>
                  {createMedication && (
                    <div style={{ display: "grid", gap: 14, marginTop: 16 }}>
                      {medications.map((medicine, index) => (
                        <div
                          key={medicine.id}
                          style={{
                            border: "1px solid var(--line)",
                            borderRadius: 12,
                            padding: 18,
                            background: "var(--purple-pale)",
                          }}
                        >
                          <div className="nfu-section-header">
                            <h3>Medicine {index + 1}</h3>
                            {medications.length > 1 && (
                              <button
                                type="button"
                                className="btn btn-danger btn-xs"
                                onClick={() => removeMedication(medicine.id)}
                              >
                                <Trash2 size={13} />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>
                          <div className="nfu-row">
                            <div className="nfu-field">
                              <label htmlFor={`np-medicine-name-${medicine.id}`}>Tablet / medicine name</label>
                              <input
                                id={`np-medicine-name-${medicine.id}`}
                                type="text"
                                maxLength={120}
                                placeholder="e.g. Amoxicillin"
                                value={medicine.name}
                                onChange={(event) => updateMedication(medicine.id, "name", event.target.value)}
                              />
                              {errors[`medicineName${index}`] && <span className="np-error">{errors[`medicineName${index}`]}</span>}
                            </div>
                            <div className="nfu-field">
                              <label htmlFor={`np-medicine-dose-${medicine.id}`}>Dose</label>
                              <input
                                id={`np-medicine-dose-${medicine.id}`}
                                type="text"
                                maxLength={120}
                                placeholder="e.g. 500mg"
                                value={medicine.dose}
                                onChange={(event) => updateMedication(medicine.id, "dose", event.target.value)}
                              />
                              {errors[`medicineDose${index}`] && <span className="np-error">{errors[`medicineDose${index}`]}</span>}
                            </div>
                          </div>
                          <div className="nfu-row">
                            <div className="nfu-field">
                              <label htmlFor={`np-medicine-start-${medicine.id}`}>Start date</label>
                              <input
                                id={`np-medicine-start-${medicine.id}`}
                                type="date"
                                value={medicine.startDate}
                                onChange={(event) => updateMedication(medicine.id, "startDate", event.target.value)}
                              />
                              {errors[`medicineStart${index}`] && <span className="np-error">{errors[`medicineStart${index}`]}</span>}
                            </div>
                            <div className="nfu-field">
                              <label htmlFor={`np-medicine-end-${medicine.id}`}>End date <span className="np-optional">(optional)</span></label>
                              <input
                                id={`np-medicine-end-${medicine.id}`}
                                type="date"
                                value={medicine.endDate}
                                onChange={(event) => updateMedication(medicine.id, "endDate", event.target.value)}
                              />
                            </div>
                          </div>
                          <div className="nfu-field">
                            <label>Meal times</label>
                            <div className="meal-toggle-row">
                              {[
                                ["breakfast", "Breakfast"],
                                ["lunch", "Lunch"],
                                ["dinner", "Dinner"],
                              ].map(([field, label]) => (
                                <button
                                  key={field}
                                  type="button"
                                  className={`meal-pill-btn${medicine[field] ? " is-active" : ""}`}
                                  onClick={() => updateMedication(medicine.id, field, !medicine[field])}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                            {errors[`mealSlots${index}`] && <span className="np-error">{errors[`mealSlots${index}`]}</span>}
                          </div>
                        </div>
                      ))}
                      <div>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={addMedication}>
                          <Plus size={15} />
                          <span>Add another medicine</span>
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {formError && <p className="form-message is-error" role="alert">{formError}</p>}
              <div className="nfu-actions">
                <button className="nfu-btn nfu-btn-cancel" type="button" onClick={() => navigate(returnTo)}>
                  Cancel
                </button>
                <button className="nfu-btn nfu-btn-submit" type="submit" disabled={submitting}>
                  {submitting ? "Saving…" : "Save patient"}
                </button>
              </div>
            </form>
          </>
        )}
      </div>

      <TelegramJoinModal
        patient={telegramModalPatient}
        onClose={() => setTelegramModalPatient(null)}
        onPatientUpdated={(updated) => {
          setCreated((prev) => (prev ? { ...prev, patient: { ...prev.patient, ...updated } } : prev));
          setTelegramModalPatient((prev) => (prev ? { ...prev, ...updated } : prev));
        }}
      />
    </ClinicShell>
  );
}
