import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";

function createDemoPatientId() {
  return `DP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export default function WhatsAppPage() {
  const [lastReminderId, setLastReminderId] = useState("");
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({ defaultValues: { patientId: "" } });

  function generatePatientId() {
    setValue("patientId", createDemoPatientId(), { shouldValidate: true });
    setLastReminderId("");
    toast.success("Demo patient ID generated.");
  }

  function simulateReminder({ patientId }) {
    setLastReminderId(patientId);
    toast("Demo only — no WhatsApp message was sent.", { icon: "ℹ️" });
  }

  return (
    <div className="whatsapp-page">
      <header className="whatsapp-header">
        <Link className="whatsapp-brand" to="/">DoctorPrime</Link>
        <nav aria-label="Application navigation">
          <Link to="/">Home</Link>
          <Link to="/login">Sign in</Link>
          <Link to="/dashboard">Dashboard</Link>
        </nav>
      </header>

      <main className="whatsapp-content">
        <p className="whatsapp-eyebrow">FOLLOW-UP WORKFLOW · DEMO</p>
        <h1>WhatsApp follow-up</h1>
        <p className="whatsapp-intro">
          Generate a demo patient ID and preview the follow-up flow a clinic could use.
        </p>

        <section className="whatsapp-card" aria-labelledby="patient-id-title">
          <div className="whatsapp-card-heading">
            <span className="whatsapp-icon" aria-hidden="true">W</span>
            <div>
              <h2 id="patient-id-title">Patient ID</h2>
              <p>Generate a temporary ID for this demo.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit(simulateReminder)}>
            <label className="whatsapp-label" htmlFor="patient-id">Demo patient ID</label>
            <div className="patient-id-row">
              <input
                id="patient-id"
                aria-invalid={Boolean(errors.patientId)}
                aria-describedby={errors.patientId ? "patient-id-error" : undefined}
                readOnly
                placeholder="Generate an ID to continue"
                {...register("patientId", { required: "Generate a demo patient ID first." })}
              />
              <button className="whatsapp-button whatsapp-button-secondary" type="button" onClick={generatePatientId}>
                Generate ID
              </button>
            </div>
            {errors.patientId && <p className="whatsapp-error" id="patient-id-error" role="alert">{errors.patientId.message}</p>}
            <button className="whatsapp-button whatsapp-button-primary" type="submit">Simulate WhatsApp reminder</button>
          </form>

          {lastReminderId && (
            <p className="whatsapp-result" role="status">
              Demo reminder prepared for <strong>{lastReminderId}</strong>. No message was sent.
            </p>
          )}
          <p className="whatsapp-note">Demo IDs are generated in this browser and are not saved to patient records.</p>
        </section>

        <aside className="whatsapp-disclaimer">
          <strong>WhatsApp is not connected.</strong>
          <span>Real delivery needs clinic setup, patient consent, and Meta-approved message templates.</span>
        </aside>

        <Link className="whatsapp-dashboard-link" to="/dashboard">Open the clinic dashboard <span aria-hidden="true">→</span></Link>
      </main>
    </div>
  );
}
