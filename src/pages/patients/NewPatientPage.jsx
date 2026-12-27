import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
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
  return /^91\d{10}$/.test(digits);
}

function normalizePhone(value) {
  const digits = value.replace(/\D/g, "");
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
  const [createMedication, setCreateMedication] = useState(false);
  const [medications, setMedications] = useState([
    { id: 1, name: "", dose: "", startDate: "", endDate: "", breakfast: false, lunch: false, dinner: false },
  ]);

  function updateMedication(id, field, value) {
    setMedications((current) =>
      current.map((medicine) => medicine.id === id ? { ...medicine, [field]: value } : medicine)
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
    setMedications((current) => current.length === 1
      ? current
      : current.filter((medicine) => medicine.id !== id));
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
    if (!consent) nextErrors.consent = "WhatsApp reminder consent is required.";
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
        consentStatus: "pending",
      });

      if (role === "doctor" && createMedication) {
        await Promise.all(medications.map((medicine) =>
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
        ));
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
      setCreated({ patient, followUp });
    } catch (err) {
      setFormError(err.message || "Unable to save the patient.");
    } finally {
      setSubmitting(false);
    }
  }

  if (created) {
    return (
      <div className="nfu-shell">
        <main className="nfu-main">
          <div className="nfu-success">
            <div className="nfu-success-icon">✓</div>
            <h2>Patient saved</h2>
            <p>
              <strong>{created.patient.full_name}</strong> was saved to your clinic.
              {created.followUp ? " An initial follow-up was added." : ""}
            </p>
            <button className="nfu-btn nfu-btn-submit" type="button" onClick={() => navigate("/patients")}>
              View patient directory
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="nfu-shell">
      <header className="nfu-header">
        <button className="nfu-back" type="button" onClick={() => navigate(returnTo)} aria-label="Back">
          ← Back
        </button>
        <div className="nfu-header-title">
          <span className="nfu-eyebrow">PATIENT RECORDS</span>
          <h1>New patient</h1>
        </div>
      </header>

      <main className="nfu-main">
        <form className="nfu-form" onSubmit={handleSubmit} noValidate>
          <section className="nfu-section">
            <h2 className="nfu-section-title">Patient details</h2>
            <div className="nfu-field">
              <label htmlFor="np-name">Full name</label>
              <input id="np-name" name="name" type="text" maxLength={80} required />
              {errors.name && <span className="np-error">{errors.name}</span>}
            </div>
            <div className="nfu-field">
              <label htmlFor="np-phone">Phone / WhatsApp number</label>
              <input id="np-phone" name="phone" type="tel" inputMode="tel" placeholder="9876543210" required />
              {errors.phone && <span className="np-error">{errors.phone}</span>}
            </div>
            <label className="np-check-row" htmlFor="np-consent">
              <input id="np-consent" name="consent" type="checkbox" />
              <span>
                <strong>WhatsApp reminder consent</strong>
                <small>Confirm the patient has opted in to reminders.</small>
              </span>
            </label>
            {errors.consent && <span className="np-error">{errors.consent}</span>}
          </section>

          <section className="nfu-section">
            <label className="np-check-row" htmlFor="np-create-followup">
              <input
                id="np-create-followup"
                type="checkbox"
                checked={createFollowUp}
                onChange={(event) => setCreateFollowUp(event.target.checked)}
              />
              <span><strong>Create an initial follow-up</strong></span>
            </label>
            {createFollowUp && (
              <>
                <div className="nfu-field">
                  <label htmlFor="np-followup-date">Follow-up date</label>
                  <input id="np-followup-date" name="followUpDate" type="date" />
                  {errors.followUpDate && <span className="np-error">{errors.followUpDate}</span>}
                </div>
                <div className="nfu-field">
                  <label htmlFor="np-followup-reason">Reason</label>
                  <input id="np-followup-reason" name="followUpReason" type="text" maxLength={100} />
                  {errors.followUpReason && <span className="np-error">{errors.followUpReason}</span>}
                </div>
              </>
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
                <span><strong>Add medication schedule</strong></span>
              </label>
              {createMedication && (
                <>
                  {medications.map((medicine, index) => (
                    <div className="nfu-section" key={medicine.id}>
                      <div className="nfu-section-header">
                        <h3>Medicine {index + 1}</h3>
                        {medications.length > 1 && (
                          <button type="button" className="nfu-btn nfu-btn-cancel" onClick={() => removeMedication(medicine.id)}>
                            Remove
                          </button>
                        )}
                      </div>
                      <div className="nfu-field">
                        <label htmlFor={`np-medicine-name-${medicine.id}`}>Tablet / medicine name</label>
                        <input
                          id={`np-medicine-name-${medicine.id}`}
                          type="text"
                          maxLength={120}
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
                        <div className="pf-prefs">
                          {[
                            ["breakfast", "Breakfast"],
                            ["lunch", "Lunch"],
                            ["dinner", "Dinner"],
                          ].map(([field, label]) => (
                            <label className="np-check-row" key={field}>
                              <input
                                type="checkbox"
                                checked={medicine[field]}
                                onChange={(event) => updateMedication(medicine.id, field, event.target.checked)}
                              />
                              <span><strong>{label}</strong></span>
                            </label>
                          ))}
                        </div>
                        {errors[`mealSlots${index}`] && <span className="np-error">{errors[`mealSlots${index}`]}</span>}
                      </div>
                    </div>
                  ))}
                  <button type="button" className="nfu-btn nfu-btn-cancel" onClick={addMedication}>
                    + Add another medicine
                  </button>
                </>
              )}
            </section>
          )}

          {formError && <p className="form-message is-error" role="alert">{formError}</p>}
          <button className="nfu-btn nfu-btn-submit" type="submit" disabled={submitting}>
            {submitting ? "Saving…" : "Save patient"}
          </button>
        </form>
      </main>
    </div>
  );
}
