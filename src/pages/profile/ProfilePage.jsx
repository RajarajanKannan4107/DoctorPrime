import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, LogOut, Save } from "lucide-react";
import toast from "react-hot-toast";
import ClinicShell from "../../components/ClinicShell.jsx";
import { useAuth } from "../../context/AuthContext";

function initials(name = "") {
  const cleaned = name.replace(/^\s*dr\.?\s+/i, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (!parts.length) return "DP";
  return parts.slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = location.state?.from || "/dashboard";
  const { profile, role, user, updateClinicProfile, signOut } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name || "");
  const [clinicName, setClinicName] = useState(profile?.clinic_name || "");
  const [whatsappNumber, setWhatsappNumber] = useState(profile?.whatsapp_number || "");
  const [breakfastTime, setBreakfastTime] = useState(profile?.breakfast_time || "08:00");
  const [lunchTime, setLunchTime] = useState(profile?.lunch_time || "13:00");
  const [dinnerTime, setDinnerTime] = useState(profile?.dinner_time || "20:00");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name || "");
    setClinicName(profile?.clinic_name || "");
    setWhatsappNumber(profile?.whatsapp_number || "");
    if (profile?.breakfast_time) setBreakfastTime(profile.breakfast_time.slice(0, 5));
    if (profile?.lunch_time) setLunchTime(profile.lunch_time.slice(0, 5));
    if (profile?.dinner_time) setDinnerTime(profile.dinner_time.slice(0, 5));
  }, [profile]);

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!fullName.trim()) nextErrors.fullName = "Enter your display name.";
    if (role === "doctor" && !clinicName.trim()) nextErrors.clinicName = "Enter your clinic name.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSaving(true);
    try {
      await updateClinicProfile({
        full_name: fullName.trim(),
        ...(role === "doctor"
          ? {
              clinic_name: clinicName.trim(),
              whatsapp_number: whatsappNumber.trim() || null,
              breakfast_time: breakfastTime,
              lunch_time: lunchTime,
              dinner_time: dinnerTime,
            }
          : {}),
      });
      toast.success("Clinic profile updated");
    } catch (err) {
      toast.error(err.message || "Unable to save profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    toast.success("Signed out");
    navigate("/login", { replace: true });
  }

  return (
    <ClinicShell
      section="Account"
      title="Profile & settings"
      activeNav="profile"
      actions={
        <button className="btn btn-secondary btn-sm" type="button" onClick={() => navigate(returnTo)}>
          <ArrowLeft size={15} />
          <span>Back</span>
        </button>
      }
    >
      <div className="nfu-main">
        <div className="page-heading">
          <div>
            <p className="eyebrow">ACCOUNT & CLINIC SETTINGS</p>
            <h1>Edit profile</h1>
            <p className="page-subtitle">Manage your display name, clinic details, and default meal reminder timings.</p>
          </div>
        </div>

        <form className="nfu-form" onSubmit={handleSubmit} noValidate>
          <section className="nfu-section">
            <div className="pf-hero">
              <span className="pf-avatar-lg" aria-hidden="true">{initials(fullName || user?.email)}</span>
              <div className="pf-hero-copy">
                <strong>{fullName || "Clinic account"}</strong>
                <span>{user?.email || "Signed in"} · {role === "staff" ? "Staff member" : "Doctor"}</span>
                {clinicName && <span>{clinicName}</span>}
              </div>
            </div>
          </section>

          <section className="nfu-section">
            <h2 className="nfu-section-title">Basic details</h2>
            <div className="nfu-row">
              <div className="nfu-field">
                <label htmlFor="pf-name">Full name <span className="np-req">*</span></label>
                <input
                  id="pf-name"
                  type="text"
                  maxLength={80}
                  value={fullName}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
                  }}
                  placeholder="e.g. Dr. Neha Sharma"
                />
                {errors.fullName && <span className="np-error">{errors.fullName}</span>}
              </div>

              {role === "doctor" && (
                <div className="nfu-field">
                  <label htmlFor="pf-clinic">Clinic name <span className="np-req">*</span></label>
                  <input
                    id="pf-clinic"
                    type="text"
                    maxLength={80}
                    value={clinicName}
                    onChange={(event) => {
                      setClinicName(event.target.value);
                      if (errors.clinicName) setErrors((prev) => ({ ...prev, clinicName: undefined }));
                    }}
                    placeholder="e.g. Sunrise Care Clinic"
                  />
                  {errors.clinicName && <span className="np-error">{errors.clinicName}</span>}
                </div>
              )}
            </div>

            {role === "doctor" && (
              <div className="nfu-field" style={{ marginTop: 14 }}>
                <label htmlFor="pf-wa">Clinic WhatsApp number <span className="np-optional">(optional)</span></label>
                <input
                  id="pf-wa"
                  type="tel"
                  value={whatsappNumber}
                  onChange={(event) => setWhatsappNumber(event.target.value)}
                  placeholder="e.g. 919876543210"
                />
              </div>
            )}
          </section>

          {role === "doctor" && (
            <section className="nfu-section">
              <h2 className="nfu-section-title">Default medication reminder times</h2>
              <p className="card-description" style={{ marginBottom: 16 }}>
                Used when scheduling breakfast, lunch, and dinner reminders for patients.
              </p>
              <div className="nfu-row-3">
                <div className="nfu-field">
                  <label htmlFor="pf-breakfast">Breakfast</label>
                  <input
                    id="pf-breakfast"
                    type="time"
                    value={breakfastTime}
                    onChange={(event) => setBreakfastTime(event.target.value)}
                  />
                </div>
                <div className="nfu-field">
                  <label htmlFor="pf-lunch">Lunch</label>
                  <input
                    id="pf-lunch"
                    type="time"
                    value={lunchTime}
                    onChange={(event) => setLunchTime(event.target.value)}
                  />
                </div>
                <div className="nfu-field">
                  <label htmlFor="pf-dinner">Dinner</label>
                  <input
                    id="pf-dinner"
                    type="time"
                    value={dinnerTime}
                    onChange={(event) => setDinnerTime(event.target.value)}
                  />
                </div>
              </div>
            </section>
          )}

          <div className="pf-actions">
            <button type="button" className="btn btn-danger" onClick={handleSignOut}>
              <LogOut size={15} />
              <span>Sign out</span>
            </button>
            <div className="nfu-actions" style={{ marginTop: 0 }}>
              <button className="nfu-btn nfu-btn-cancel" type="button" onClick={() => navigate(returnTo)}>
                Cancel
              </button>
              <button className="nfu-btn nfu-btn-submit" type="submit" disabled={saving}>
                <Save size={15} />
                <span>{saving ? "Saving…" : "Save changes"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </ClinicShell>
  );
}
