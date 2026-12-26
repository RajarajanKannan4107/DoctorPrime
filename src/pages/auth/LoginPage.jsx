import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import logoUrl from "../../assets/doctorprime-logo.png";
import { authApi } from "../../services/api/index.js";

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
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || "/dashboard";

  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({ identity: "", password: "" });
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const [toast, setToast] = useState("");
  const identityRef = useRef(null);
  const toastTimeout = useRef(null);

  useEffect(() => () => window.clearTimeout(toastTimeout.current), []);

  function showToast(text) {
    setToast(text);
    window.clearTimeout(toastTimeout.current);
    toastTimeout.current = window.setTimeout(() => setToast(""), 3000);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    let nextErrors = { identity: "", password: "" };

    if (!identity.trim() || !identityRef.current?.validity.valid) {
      nextErrors.identity = "Enter a valid work email address.";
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

    setSubmitting(true);
    setMessage("");
    setMessageIsError(false);
    try {
      await authApi.signIn({ email: identity.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setMessage(err?.message || "Could not sign in. Please try again.");
      setMessageIsError(true);
    } finally {
      setSubmitting(false);
    }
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
            <p>Sign in to your clinic workspace.</p>
          </div>

          <form id="login-form" noValidate onSubmit={handleSubmit}>
            <label className="field-label" htmlFor="identity" id="identity-label">Work email address</label>
            <div className={`input-wrap${errors.identity ? " has-error" : ""}`}>
              <span className="input-icon" aria-hidden="true"><EmailIcon /></span>
              <input
                id="identity"
                ref={identityRef}
                name="identity"
                type="email"
                inputMode="email"
                autoComplete="username"
                placeholder="name@clinic.com"
                value={identity}
                onChange={(event) => updateIdentity(event.target.value)}
                required
              />
            </div>
            <p className="field-error" id="identity-error" aria-live="polite">{errors.identity}</p>

            <div className="password-label-row">
              <label className="field-label" htmlFor="password">Password</label>
              <button className="forgot-link" type="button" onClick={() => showToast("For this prototype, contact your clinic administrator to reset access.")}>Forgot password?</button>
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

            <button className="submit-button" type="submit" disabled={submitting}>
              {submitting ? "Signing in…" : "Sign in"}
            </button>
            <p className={`form-message${messageIsError ? " is-error" : ""}`} id="form-message" role="status" aria-live="polite">{message}</p>
          </form>

          <Link className="doctor-preview-link" id="doctor-preview-link" to="/dashboard">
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
