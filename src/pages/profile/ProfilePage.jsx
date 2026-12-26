import React, { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import DoctorAvatar from "../../components/DoctorAvatar.jsx";
import {
  AVATAR_COLOR_OPTIONS,
  computeInitials,
  loadSelectedDoctor,
  resetDoctorProfile,
  updateDoctorProfile,
} from "../../services/doctorStore.js";
import { authApi } from "../../services/api/index.js";

function resizeImageToDataUrl(file, maxSize = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = location.state?.from || "/dashboard";
  const fileInputRef = useRef(null);

  const [initialDoctor] = useState(loadSelectedDoctor);
  const [form, setForm] = useState(() => ({
    name: initialDoctor.name || "",
    specialty: initialDoctor.specialty || "",
    email: initialDoctor.email || "",
    phone: initialDoctor.phone || "",
    clinic: initialDoctor.clinic || "",
    regNumber: initialDoctor.regNumber || "",
    hours: initialDoctor.hours || "",
    bio: initialDoctor.bio || "",
    avatarColor: initialDoctor.avatarColor || "purple",
    avatarUrl: initialDoctor.avatarUrl || "",
    emailDigest: initialDoctor.prefs?.emailDigest ?? true,
    prioritizeHighRisk: initialDoctor.prefs?.prioritizeHighRisk ?? true,
  }));
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState("");
  const [photoError, setPhotoError] = useState("");

  const previewDoctor = {
    ...initialDoctor,
    name: form.name || initialDoctor.name,
    specialty: form.specialty || initialDoctor.specialty,
    initials: computeInitials(form.name || initialDoctor.name),
    avatarColor: form.avatarColor,
    avatarUrl: form.avatarUrl,
  };

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setStatusMessage("");
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  async function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Please select an image file (PNG, JPG, or WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Image must be smaller than 5 MB.");
      return;
    }
    setPhotoError("");
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      updateField("avatarUrl", dataUrl);
    } catch (_) {
      setPhotoError("Could not read that image. Please try another file.");
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = "Enter your display name.";
    if (!form.specialty.trim()) nextErrors.specialty = "Enter your title or specialty.";
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    updateDoctorProfile(initialDoctor.id, {
      name: form.name.trim(),
      specialty: form.specialty.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      clinic: form.clinic.trim(),
      regNumber: form.regNumber.trim(),
      hours: form.hours.trim(),
      bio: form.bio.trim(),
      avatarColor: form.avatarColor,
      avatarUrl: form.avatarUrl,
      prefs: {
        emailDigest: form.emailDigest,
        prioritizeHighRisk: form.prioritizeHighRisk,
      },
    });
    setStatusMessage("Profile updated. Changes are live across your workspace.");
  }

  function handleReset() {
    const restored = resetDoctorProfile(initialDoctor.id);
    setForm({
      name: restored.name || "",
      specialty: restored.specialty || "",
      email: restored.email || "",
      phone: restored.phone || "",
      clinic: restored.clinic || "",
      regNumber: restored.regNumber || "",
      hours: restored.hours || "",
      bio: restored.bio || "",
      avatarColor: restored.avatarColor || "purple",
      avatarUrl: restored.avatarUrl || "",
      emailDigest: restored.prefs?.emailDigest ?? true,
      prioritizeHighRisk: restored.prefs?.prioritizeHighRisk ?? true,
    });
    setErrors({});
    setPhotoError("");
    setStatusMessage("Profile restored to defaults.");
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
          <span className="nfu-eyebrow">DOCTOR PROFILE</span>
          <h1>Edit profile</h1>
        </div>
      </header>

      <main className="nfu-main">
        {statusMessage && (
          <div className="pf-saved-banner" role="status" aria-live="polite">
            <span className="pf-saved-icon">✓</span>
            <span>{statusMessage}</span>
            <button type="button" className="pf-saved-back" onClick={() => navigate(returnTo)}>
              Go back
            </button>
          </div>
        )}

        <form className="nfu-form" onSubmit={handleSubmit} noValidate>
          {/* Profile Icon & Live Preview */}
          <div className="nfu-section">
            <h2 className="nfu-section-title">Profile icon & preview</h2>
            <div className="pf-hero">
              <DoctorAvatar doctor={previewDoctor} className="pf-avatar-lg" size={84} />
              <div className="pf-hero-copy">
                <strong>{previewDoctor.name}</strong>
                <span>{previewDoctor.specialty}{form.clinic ? ` · ${form.clinic}` : ""}</span>
                <div className="pf-avatar-actions">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    hidden
                    onChange={handlePhotoChange}
                  />
                  <button
                    type="button"
                    className="pf-action-btn pf-action-primary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {form.avatarUrl ? "Change photo" : "Upload photo"}
                  </button>
                  {form.avatarUrl && (
                    <button
                      type="button"
                      className="pf-action-btn pf-action-ghost"
                      onClick={() => updateField("avatarUrl", "")}
                    >
                      Remove photo
                    </button>
                  )}
                </div>
                {photoError && <span className="np-error" style={{ marginTop: 4 }}>{photoError}</span>}
              </div>
            </div>

            <div className="pf-color-picker">
              <span className="pf-color-label">Initials badge color</span>
              <div className="pf-swatches" role="radiogroup" aria-label="Avatar color">
                {AVATAR_COLOR_OPTIONS.map((color) => {
                  const selected = form.avatarColor === color.id;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={color.label}
                      title={color.label}
                      className={`pf-swatch${selected ? " is-selected" : ""}`}
                      style={{ background: color.bg, color: color.fg, borderColor: selected ? color.fg : "transparent" }}
                      onClick={() => updateField("avatarColor", color.id)}
                    >
                      {selected ? "✓" : ""}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Basic Information */}
          <div className="nfu-section">
            <h2 className="nfu-section-title">Basic details</h2>
            <div className="nfu-row">
              <div className="nfu-field">
                <label htmlFor="pf-name">Full name <span className="np-req">*</span></label>
                <input
                  id="pf-name"
                  type="text"
                  maxLength={60}
                  value={form.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  placeholder="e.g. Dr. Neha Sharma"
                  required
                />
                {errors.name && <span className="np-error">{errors.name}</span>}
              </div>
              <div className="nfu-field">
                <label htmlFor="pf-specialty">Title / specialty <span className="np-req">*</span></label>
                <input
                  id="pf-specialty"
                  type="text"
                  maxLength={60}
                  value={form.specialty}
                  onChange={(e) => updateField("specialty", e.target.value)}
                  placeholder="e.g. General Medicine"
                  required
                />
                {errors.specialty && <span className="np-error">{errors.specialty}</span>}
              </div>
            </div>
            <div className="nfu-row">
              <div className="nfu-field">
                <label htmlFor="pf-reg">Medical registration ID</label>
                <input
                  id="pf-reg"
                  type="text"
                  maxLength={40}
                  value={form.regNumber}
                  onChange={(e) => updateField("regNumber", e.target.value)}
                  placeholder="e.g. MCI-48219"
                />
              </div>
              <div className="nfu-field">
                <label htmlFor="pf-clinic">Clinic / department</label>
                <input
                  id="pf-clinic"
                  type="text"
                  maxLength={60}
                  value={form.clinic}
                  onChange={(e) => updateField("clinic", e.target.value)}
                  placeholder="e.g. Demo Clinic"
                />
              </div>
            </div>
            <div className="nfu-field">
              <label htmlFor="pf-bio">Short bio <span className="np-optional">(optional)</span></label>
              <textarea
                id="pf-bio"
                maxLength={280}
                value={form.bio}
                onChange={(e) => updateField("bio", e.target.value)}
                placeholder="A brief description shown on your profile"
              />
            </div>
          </div>

          {/* Contact & Hours */}
          <div className="nfu-section">
            <h2 className="nfu-section-title">Contact & consultation hours</h2>
            <div className="nfu-row">
              <div className="nfu-field">
                <label htmlFor="pf-email">Work email</label>
                <input
                  id="pf-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="name@clinic.com"
                />
                {errors.email && <span className="np-error">{errors.email}</span>}
              </div>
              <div className="nfu-field">
                <label htmlFor="pf-phone">Phone number</label>
                <input
                  id="pf-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  placeholder="+91 98200 11223"
                />
              </div>
            </div>
            <div className="nfu-field">
              <label htmlFor="pf-hours">Consultation hours</label>
              <input
                id="pf-hours"
                type="text"
                maxLength={80}
                value={form.hours}
                onChange={(e) => updateField("hours", e.target.value)}
                placeholder="e.g. Mon–Sat, 9:00 AM – 6:00 PM"
              />
            </div>
          </div>

          {/* Preferences */}
          <div className="nfu-section">
            <h2 className="nfu-section-title">Workspace preferences</h2>
            <div className="pf-prefs">
              <label className="np-check-row" htmlFor="pf-digest">
                <input
                  id="pf-digest"
                  type="checkbox"
                  checked={form.emailDigest}
                  onChange={(e) => updateField("emailDigest", e.target.checked)}
                />
                <span>
                  <strong>Daily follow-up summary</strong>
                  <small>Receive a morning recap of overdue and upcoming tasks.</small>
                </span>
              </label>
              <label className="np-check-row" htmlFor="pf-high-risk">
                <input
                  id="pf-high-risk"
                  type="checkbox"
                  checked={form.prioritizeHighRisk}
                  onChange={(e) => updateField("prioritizeHighRisk", e.target.checked)}
                />
                <span>
                  <strong>Prioritise high-risk alerts first</strong>
                  <small>Keep high-risk missed follow-ups pinned at the top of your queue.</small>
                </span>
              </label>
            </div>
          </div>

          <div className="pf-actions">
            <button className="pf-reset-btn" type="button" onClick={handleReset}>
              Reset to default
            </button>
            <div className="nfu-actions" style={{ marginTop: 0 }}>
              <button className="nfu-btn nfu-btn-cancel" type="button" onClick={() => navigate(returnTo)}>
                Cancel
              </button>
              <button className="nfu-btn nfu-btn-submit" type="submit">
                Save changes
              </button>
            </div>
          </div>
        </form>

        <div className="nfu-section pf-logout-card" style={{ marginTop: 24 }}>
          <div>
            <strong>Sign out of DoctorPrime</strong>
            <small>Ends your current session on this browser and returns to the sign-in screen.</small>
          </div>
          <button
            className="pf-logout-btn"
            type="button"
            onClick={async () => {
              await authApi.signOut();
              navigate("/login", { replace: true });
            }}
          >
            Log out
          </button>
        </div>
      </main>
    </div>
  );
}
