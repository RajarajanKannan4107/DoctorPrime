import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import logoUrl from "../../../assets/doctorprime-logo.png";

function PatientIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.7" /><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>;
}

function DoctorIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 3.5v5a4 4 0 0 0 8 0v-5M6 3.5h4M14 3.5h4M12 12.5v2a5 5 0 0 0 10 0v-1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /><circle cx="22" cy="11" r="1.5" fill="currentColor" /><path d="M8 20h8M12 16.5V20" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>;
}

function PhoneIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="6.5" y="2.8" width="11" height="18.4" rx="2" stroke="currentColor" strokeWidth="1.6" /><path d="M10 5.7h4M10.8 18h2.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
}

function EmailIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.6" /><path d="m4 7 8 6 8-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function LockIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2" stroke="currentColor" strokeWidth="1.6" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
}

function VisibilityIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" stroke="currentColor" strokeWidth="1.6" /><circle cx="12" cy="12" r="2.6" stroke="currentColor" strokeWidth="1.6" /></svg>;
}

function ArrowIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export default function LoginPage() {
  const [role, setRole] = useState("patient");
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({ identity: "", password: "" });
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const [toast, setToast] = useState("");
  const identityRef = useRef(null);
  const toastTimeout = useRef(null);
  const isDoctor = role === "doctor";

  useEffect(() => () => window.clearTimeout(toastTimeout.current), []);

  function showToast(text) {
    setToast(text);
    window.clearTimeout(toastTimeout.current);
    toastTimeout.current = window.setTimeout(() => setToast(""), 3000);
  }

  function selectRole(nextRole) {
    setRole(nextRole);
    setIdentity("");
    setPassword("");
    setShowPassword(false);
    setErrors({ identity: "", password: "" });
    setMessage("");
    setMessageIsError(false);
  }

  function handleSubmit(event) {
    event.preventDefault();
    let nextErrors = { identity: "", password: "" };

    if (isDoctor) {
      if (!identity.trim() || !identityRef.current?.validity.valid) {
        nextErrors.identity = "Enter a valid work email address.";
      }
    } else {
      const digits = identity.replace(/\D/g, "");
      if (digits.length < 8 || digits.length > 15) {
        nextErrors.identity = "Enter a valid mobile number, including country code if needed.";
      }
    }

    if (password.length < 6) {
      nextErrors.password = "Enter a password with at least 6 characters.";
    }

    setErrors(nextErrors);
    if (nextErrors.identity || nextErrors.password) {
      setMessage("Check the highlighted fields and try again.");
      setMessageIsError(true);
      if (nextErrors.identity) identityRef.current?.focus();
      else document.querySelector("#password")?.focus();
      return;
    }

    setMessage("This sign-in is a visual prototype. No credentials were sent or saved.");
    setMessageIsError(false);
  }

  function updateIdentity(value) {
    setIdentity(value);
    setErrors((current) => ({ ...current, identity: "" }));
    setMessage("");
  }

  function updatePassword(value) {
    setPassword(value);
    setErrors((current) => ({ ...current, password: "" }));
    setMessage("");
  }

  return (
    <div className="page-shell">
      <header className="site-header">
        <Link className="brand" to="/" aria-label="DoctorPrime home">
          <img src={logoUrl} alt="DoctorPrime Automation Systems" />
        </Link>
        <a className="header-help" href="#" onClick={(event) => { event.preventDefault(); showToast("Please contact your clinic team for help with your account."); }}>Need help?</a>
      </header>

      <main className="login-page">
        <section className="sign-in-card" aria-labelledby="page-title">
          <div className="form-heading">
            <p className="eyebrow">DOCTORPRIME PORTAL</p>
            <h1 id="page-title">Sign in to your account</h1>
            <p>Choose your account type to continue.</p>
          </div>

          <div className="role-picker" role="group" aria-label="Choose your account type">
            <button className={`role-option${!isDoctor ? " is-selected" : ""}`} type="button" data-role="patient" aria-pressed={!isDoctor} onClick={() => selectRole("patient")}>
              <span className="role-icon patient-icon"><PatientIcon /></span>
              <span className="role-copy"><strong>Patient</strong><small>Patient portal</small></span>
              <span className="role-check" aria-hidden="true">✓</span>
            </button>
            <button className={`role-option${isDoctor ? " is-selected" : ""}`} type="button" data-role="doctor" aria-pressed={isDoctor} onClick={() => selectRole("doctor")}>
              <span className="role-icon doctor-icon"><DoctorIcon /></span>
              <span className="role-copy"><strong>Doctor</strong><small>Clinic workspace</small></span>
              <span className="role-check" aria-hidden="true">✓</span>
            </button>
          </div>

          <form id="login-form" noValidate onSubmit={handleSubmit}>
            <label className="field-label" htmlFor="identity" id="identity-label">{isDoctor ? "Work email address" : "Mobile number"}</label>
            <div className={`input-wrap${errors.identity ? " has-error" : ""}`}>
              <span className="input-icon" aria-hidden="true">{isDoctor ? <EmailIcon /> : <PhoneIcon />}</span>
              <input
                id="identity"
                ref={identityRef}
                name="identity"
                type={isDoctor ? "email" : "tel"}
                inputMode={isDoctor ? "email" : "tel"}
                autoComplete={isDoctor ? "username" : "tel"}
                placeholder={isDoctor ? "name@clinic.com" : "Enter your mobile number"}
                value={identity}
                onChange={(event) => updateIdentity(event.target.value)}
                required
              />
            </div>
            <p className="field-error" id="identity-error" aria-live="polite">{errors.identity}</p>

            <div className="password-label-row">
              <label className="field-label" htmlFor="password">Password</label>
              <button className="forgot-link" type="button" onClick={() => showToast(isDoctor
                ? "For this prototype, contact your clinic administrator to reset access."
                : "For this prototype, contact your clinic to reset patient access.")}>Forgot password?</button>
            </div>
            <div className={`input-wrap${errors.password ? " has-error" : ""}`}>
              <span className="input-icon" aria-hidden="true"><LockIcon /></span>
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => updatePassword(event.target.value)}
                required
                minLength={6}
              />
              <button className="password-toggle" type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>
                <VisibilityIcon />
              </button>
            </div>
            <p className="field-error" id="password-error" aria-live="polite">{errors.password}</p>

            <button className="submit-button" type="submit">Sign in</button>
            <p className={`form-message${messageIsError ? " is-error" : ""}`} id="form-message" role="status" aria-live="polite">{message}</p>
          </form>

          <Link className="doctor-preview-link" id="doctor-preview-link" to="/dashboard" hidden={!isDoctor}>
            <span><strong>Preview the clinic workspace</strong><small>View the dashboard with synthetic data</small></span>
            <ArrowIcon />
          </Link>

          <p className="prototype-note">Prototype only. Sign-in is not connected to a live account, and credentials are not sent or saved.</p>
        </section>
      </main>

      <footer className="site-footer">
        <span>© {new Date().getFullYear()} DoctorPrime Automation Systems</span>
        <a href="#" onClick={(event) => { event.preventDefault(); showToast("Prototype mode: sign-in details stay in this page and are not sent or stored."); }}>Privacy</a>
      </footer>
      <div className={`toast${toast ? " is-visible" : ""}`} id="toast" role="status" aria-live="polite">{toast}</div>
    </div>
  );
}
