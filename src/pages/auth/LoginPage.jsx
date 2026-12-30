import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import logoUrl from "../../assets/doctorprime-logo.png";
import { useAuth } from "../../context/AuthContext";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    session,
    role,
    loading,
    error,
    signInWithEmailPassword,
    signUpWithEmailPassword,
    createDoctorProfile,
    signOut,
  } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState("sign-in");
  const [fullName, setFullName] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (role === "doctor" || role === "staff") {
      navigate(location.state?.from || "/dashboard", { replace: true });
    }
  }, [role, navigate, location.state]);

  async function handleCreateDoctor(event) {
    event.preventDefault();
    const name = fullName.trim();
    const clinic = clinicName.trim();
    if (!name || !clinic) {
      setFormError("Enter your full name and clinic name.");
      return;
    }
    setSubmitting(true);
    setFormError("");
    try {
      await createDoctorProfile(name, clinic);
    } catch (err) {
      const msg = String(err?.message || "");
      if (msg.includes("dp_guard") || msg.toLowerCase().includes("row-level security")) {
        setFormError(
          "Your Supabase doctors table RLS policy (dp_guard) blocked creating a new doctor profile from this account. Sign in with an authorized doctor/staff account, or update the dp_guard policy in Supabase."
        );
      } else {
        setFormError(msg || "Unable to create your doctor profile.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEmailSubmit(event) {
    event.preventDefault();
    setFormError("");
    const normalizedEmail = email.trim();
    if (!normalizedEmail || password.length < 6) {
      setFormError("Enter a valid email and a password of at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "sign-up") {
        await signUpWithEmailPassword(normalizedEmail, password);
        setFormError("Check your email to confirm the account, then sign in.");
      } else {
        await signInWithEmailPassword(normalizedEmail, password);
      }
    } catch (err) {
      setFormError(err.message || "Unable to authenticate.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-shell">
      <header className="site-header">
        <Link className="brand" to="/" aria-label="DoctorPrime home">
          <img src={logoUrl} alt="DoctorPrime Automation Systems" width={196} height={52} />
        </Link>
      </header>

      <main className="login-page">
        <section className="sign-in-card" aria-labelledby="page-title">
          <div className="form-heading">
            <p className="eyebrow">DOCTORPRIME PORTAL</p>
            <h1 id="page-title">Sign in to your account</h1>
            <p>Sign in with your clinic account.</p>
          </div>

          {loading ? (
            <p className="form-message" role="status">Checking your account…</p>
          ) : session && !session.user?.is_anonymous && role === "unregistered" ? (
            <>
              <form onSubmit={handleCreateDoctor} noValidate>
                <div className="nfu-field">
                  <label htmlFor="doctor-name">Full name</label>
                  <input
                    id="doctor-name"
                    type="text"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Dr. Name"
                    required
                  />
                </div>
                <div className="nfu-field">
                  <label htmlFor="clinic-name">Clinic name</label>
                  <input
                    id="clinic-name"
                    type="text"
                    value={clinicName}
                    onChange={(event) => setClinicName(event.target.value)}
                    placeholder="Clinic name"
                    required
                  />
                </div>
                <button className="submit-button" type="submit" disabled={submitting}>
                  {submitting ? "Creating profile…" : "Create doctor profile"}
                </button>
                {(formError || error) && (
                  <p className="form-message is-error" role="alert">{formError || error}</p>
                )}
              </form>
              <button
                className="forgot-link"
                type="button"
                onClick={async () => {
                  setFormError("");
                  await signOut();
                }}
              >
                Use a different clinic account
              </button>
            </>
          ) : (
            <>
              <form onSubmit={handleEmailSubmit} noValidate>
                <div className="nfu-field">
                  <label htmlFor="login-email">Email address</label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </div>
                <div className="nfu-field">
                  <label htmlFor="login-password">Password</label>
                  <input
                    id="login-password"
                    type="password"
                    autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                    minLength={6}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                </div>
                <button className="submit-button" type="submit" disabled={submitting}>
                  {submitting ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}
                </button>
              </form>
              <button
                className="forgot-link"
                type="button"
                onClick={() => {
                  setMode((current) => current === "sign-in" ? "sign-up" : "sign-in");
                  setFormError("");
                }}
              >
                {mode === "sign-in" ? "Create an account" : "Already have an account? Sign in"}
              </button>
              {(formError || error) && (
                <p className="form-message is-error" role="alert">{formError || error}</p>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
