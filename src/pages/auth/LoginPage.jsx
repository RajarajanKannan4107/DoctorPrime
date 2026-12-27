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
    signInWithGoogle,
    createDoctorProfile,
  } = useAuth();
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
      setFormError(err.message || "Unable to create your doctor profile.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-shell">
      <header className="site-header">
        <Link className="brand" to="/" aria-label="DoctorPrime home">
          <img src={logoUrl} alt="DoctorPrime Automation Systems" />
        </Link>
      </header>

      <main className="login-page">
        <section className="sign-in-card" aria-labelledby="page-title">
          <div className="form-heading">
            <p className="eyebrow">DOCTORPRIME PORTAL</p>
            <h1 id="page-title">Sign in to your account</h1>
            <p>Sign in with your clinic Google account.</p>
          </div>

          {loading ? (
            <p className="form-message" role="status">Checking your account…</p>
          ) : session && role === "unregistered" ? (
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
          ) : (
            <>
              <button className="submit-button" type="button" onClick={signInWithGoogle}>
                Continue with Google
              </button>
              {error && <p className="form-message is-error" role="alert">{error}</p>}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
