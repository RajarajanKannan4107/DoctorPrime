import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Columns2,
  Download,
  Eye,
  List,
  ListOrdered,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  downloadReportBytes,
  queuePatientTelegramMessage,
  saveEditorReport,
} from "../services/clinicService";
import { getTelegramStatusInfo } from "../services/telegramService";
import { buildReportPdfBytes, extractReportDraftFromPdf } from "../utils/reportPdf";
import {
  QUICK_CLINICAL_PHRASES,
  REPORT_TEMPLATES,
  createReportDraft,
} from "../utils/reportTemplates";

function formatReadableDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

function safeSlug(text = "") {
  return String(text || "report")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "report";
}

function statusPillClass(status = "") {
  const s = status.toLowerCase();
  if (s === "high" || s === "low" || s === "critical") return "badge-rose";
  if (s === "borderline") return "badge-amber";
  return "badge-emerald";
}

function escapeHtml(text = "") {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function ReportEditor({
  doctorId,
  profile,
  patients = [],
  initialPatientId = "",
  editingReport = null,
  onCancelEdit,
  onSaved,
}) {
  const patientById = useMemo(
    () => new Map(patients.map((p) => [p.id, p])),
    [patients]
  );

  const [draft, setDraft] = useState(() =>
    createReportDraft("consultation", {
      clinicName: profile?.clinic_name || "DoctorPrime Clinic",
      doctorName: profile?.full_name || "Attending Physician",
      patient: patients.find((p) => p.id === initialPatientId) || null,
    })
  );
  const [paneMode, setPaneMode] = useState("split"); // "split" | "edit" | "preview"
  const [dirty, setDirty] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notifyTelegram, setNotifyTelegram] = useState(false);
  const activeSectionRef = useRef(null);

  // Apply initialPatientId when passed via URL query
  useEffect(() => {
    if (!initialPatientId || editingReport) return;
    const p = patientById.get(initialPatientId);
    if (p) {
      setDraft((prev) => ({
        ...prev,
        patientId: p.id,
        patientName: p.full_name,
        patientPhone: p.phone_number || "",
      }));
    }
  }, [initialPatientId, editingReport, patientById]);

  // Sync clinic/doctor defaults if profile arrives after initial mount and draft isn't dirty
  useEffect(() => {
    if (dirty || editingReport) return;
    setDraft((prev) => ({
      ...prev,
      clinicName: profile?.clinic_name || prev.clinicName,
      doctorName: profile?.full_name || prev.doctorName,
    }));
  }, [profile?.clinic_name, profile?.full_name, dirty, editingReport]);

  // Load existing report into editor when editingReport changes
  useEffect(() => {
    if (!editingReport) return undefined;
    let active = true;
    setLoadingExisting(true);
    downloadReportBytes(editingReport.storage_path)
      .then((bytes) => {
        if (!active) return;
        const parsed = extractReportDraftFromPdf(bytes);
        const patient = patientById.get(editingReport.patient_id) || null;
        if (parsed) {
          setDraft({
            ...createReportDraft(parsed.templateId || "custom", {
              clinicName: profile?.clinic_name,
              doctorName: profile?.full_name,
              patient,
            }),
            ...parsed,
            patientId: editingReport.patient_id || parsed.patientId || "",
            patientName: patient?.full_name || parsed.patientName || "",
            patientPhone: patient?.phone_number || parsed.patientPhone || "",
            title: editingReport.title || parsed.title,
            reportDate: editingReport.report_date || parsed.reportDate,
          });
          setDirty(false);
          toast.success("Loaded report into editor");
        } else {
          toast.error("This file was uploaded externally and has no editable template structure. Creating an editable template copy.");
          setDraft(
            createReportDraft("consultation", {
              clinicName: profile?.clinic_name,
              doctorName: profile?.full_name,
              patient,
              reportDate: editingReport.report_date,
            })
          );
          setDraft((prev) => ({ ...prev, title: editingReport.title || prev.title }));
        }
      })
      .catch((err) => {
        if (active) toast.error(err.message || "Unable to open report in editor.");
      })
      .finally(() => {
        if (active) setLoadingExisting(false);
      });
    return () => {
      active = false;
    };
  }, [editingReport, patientById, profile?.clinic_name, profile?.full_name]);

  const selectedPatient = patientById.get(draft.patientId) || null;
  const tgStatus = selectedPatient ? getTelegramStatusInfo(selectedPatient) : null;

  function applyTemplate(templateId) {
    if (dirty && !window.confirm("Switch template? Current unsaved section edits will be replaced.")) {
      return;
    }
    const next = createReportDraft(templateId, {
      clinicName: draft.clinicName || profile?.clinic_name,
      doctorName: draft.doctorName || profile?.full_name,
      patient: selectedPatient,
      reportDate: draft.reportDate,
    });
    setDraft(next);
    setDirty(false);
  }

  function updateField(field, value) {
    setDirty(true);
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  function handlePatientChange(patientId) {
    const p = patientById.get(patientId) || null;
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      patientId,
      patientName: p?.full_name || "",
      patientPhone: p?.phone_number || "",
    }));
  }

  function updateVital(key, value) {
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      vitals: { ...(prev.vitals || {}), [key]: value },
    }));
  }

  function addLabRow() {
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      includeLabTable: true,
      labRows: [
        ...(prev.labRows || []),
        { id: `row-${Date.now()}`, parameter: "", value: "", unit: "", range: "", status: "Normal" },
      ],
    }));
  }

  function updateLabRow(id, field, value) {
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      labRows: prev.labRows.map((r) => (r.id === id ? { ...r, [field]: value } : r)),
    }));
  }

  function removeLabRow(id) {
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      labRows: prev.labRows.filter((r) => r.id !== id),
    }));
  }

  function addSection() {
    setDirty(true);
    const id = `sec-${Date.now()}`;
    setDraft((prev) => ({
      ...prev,
      sections: [...prev.sections, { id, heading: "Additional Clinical Notes", body: "" }],
    }));
    activeSectionRef.current = id;
  }

  function updateSection(id, field, value) {
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.id === id ? { ...s, [field]: value } : s)),
    }));
  }

  function moveSection(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= draft.sections.length) return;
    setDirty(true);
    setDraft((prev) => {
      const next = [...prev.sections];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, sections: next };
    });
  }

  function removeSection(id) {
    if (draft.sections.length <= 1) {
      toast.error("Keep at least one report section.");
      return;
    }
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s.id !== id),
    }));
  }

  function appendToSection(id, snippet) {
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => {
        if (s.id !== id) return s;
        const current = s.body || "";
        const sep = current && !current.endsWith("\n") ? "\n" : "";
        return { ...s, body: `${current}${sep}${snippet}` };
      }),
    }));
  }

  function handleDownloadPdf() {
    try {
      const bytes = buildReportPdfBytes(draft);
      const blob = new Blob([bytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${safeSlug(draft.patientName || "patient")}-${safeSlug(draft.title)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("PDF downloaded");
    } catch (err) {
      toast.error(err.message || "Unable to generate PDF.");
    }
  }

  function handlePrint() {
    const win = window.open("", "_blank", "noopener,noreferrer");
    if (!win) {
      toast.error("Allow pop-ups to print this report.");
      return;
    }

    const v = draft.vitals || {};
    const vitalPairs = [
      v.bp && ["BP", v.bp],
      v.pulse && ["Pulse", v.pulse],
      v.temp && ["Temp", v.temp],
      v.spo2 && ["SpO2", v.spo2],
      v.weight && ["Weight", v.weight],
    ].filter(Boolean);

    const vitalsHtml = draft.includeVitals && vitalPairs.length
      ? `<div class="vitals">${vitalPairs.map(([k, val]) => `<span><strong>${escapeHtml(k)}:</strong> ${escapeHtml(val)}</span>`).join("")}</div>`
      : "";

    const labRows = (draft.labRows || []).filter((r) => r.parameter?.trim() || r.value?.trim());
    const labHtml = draft.includeLabTable && labRows.length
      ? `<table><thead><tr><th>Parameter</th><th>Result</th><th>Unit</th><th>Ref. Range</th><th>Status</th></tr></thead><tbody>${
          labRows.map((r) => `<tr><td><strong>${escapeHtml(r.parameter || "—")}</strong></td><td>${escapeHtml(r.value || "—")}</td><td>${escapeHtml(r.unit || "—")}</td><td>${escapeHtml(r.range || "—")}</td><td>${escapeHtml(r.status || "Normal")}</td></tr>`).join("")
        }</tbody></table>`
      : "";

    const sectionsHtml = (draft.sections || [])
      .filter((s) => s.heading?.trim() || s.body?.trim())
      .map((s) => `<section><h3>${escapeHtml(s.heading)}</h3><pre>${escapeHtml(s.body)}</pre></section>`)
      .join("");

    win.document.write(`<!doctype html><html><head><title>${escapeHtml(draft.title)}</title><style>
      body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#151329;margin:32px auto;max-width:760px;line-height:1.5;font-size:13px}
      .hdr{border:1px solid #dcd1f7;border-left:5px solid #5e17eb;background:#f9f7ff;padding:16px 18px;border-radius:8px;display:flex;justify-content:space-between;gap:16px}
      .hdr h1{margin:0;font-size:18px} .hdr p{margin:3px 0 0;color:#5a4f80}
      .title{font-size:20px;margin:20px 0 8px;border-bottom:2px solid #5e17eb;padding-bottom:6px}
      .meta{display:flex;flex-wrap:wrap;gap:18px;background:#f8f6fe;border:1px solid #e6dff5;padding:10px 14px;border-radius:8px;margin-bottom:16px}
      .vitals{display:flex;flex-wrap:wrap;gap:16px;border:1px solid #e6dff5;padding:10px 14px;border-radius:8px;margin-bottom:16px}
      table{width:100%;border-collapse:collapse;margin-bottom:18px} th,td{border:1px solid #e6dff5;padding:8px 10px;text-align:left;font-size:12px}
      th{background:#efe9ff;text-transform:uppercase;font-size:11px;letter-spacing:.4px}
      section{margin-bottom:14px} h3{font-size:12px;text-transform:uppercase;letter-spacing:.6px;color:#5e17eb;border-bottom:1px solid #e6dff5;padding-bottom:4px;margin:0 0 6px}
      pre{font-family:inherit;white-space:pre-wrap;margin:0}
      .sig{margin-top:28px;border-top:1px solid #e6dff5;padding-top:14px;display:flex;justify-content:space-between;gap:16px}
      @media print{body{margin:12mm}}
    </style></head><body>
      <div class="hdr"><div><h1>${escapeHtml(draft.clinicName)}</h1><p>${escapeHtml(draft.doctorName)}${draft.doctorDesignation ? ` · ${escapeHtml(draft.doctorDesignation)}` : ""}</p></div><div style="text-align:right"><strong>${escapeHtml(draft.reportRef)}</strong><p>${escapeHtml(formatReadableDate(draft.reportDate))}</p></div></div>
      <h2 class="title">${escapeHtml(draft.title)}</h2>
      <div class="meta"><span><strong>Patient:</strong> ${escapeHtml(draft.patientName || "Unspecified")}</span><span><strong>Phone:</strong> ${escapeHtml(draft.patientPhone || "—")}</span><span><strong>Template:</strong> ${escapeHtml(draft.templateName)}</span></div>
      ${vitalsHtml}${labHtml}${sectionsHtml}
      <div class="sig"><div><small>Electronically signed by</small><br><strong>${escapeHtml(draft.doctorName)}</strong><br><small>${escapeHtml(draft.doctorDesignation)}</small></div><small style="max-width:300px;color:#675e8e">${escapeHtml(draft.footerNote)}</small></div>
    </body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 200);
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!draft.patientId) {
      toast.error("Select a patient before saving this report.");
      return;
    }
    if (!draft.title.trim()) {
      toast.error("Enter a report title.");
      return;
    }
    if (!draft.reportDate) {
      toast.error("Select a report date.");
      return;
    }

    setSaving(true);
    try {
      const pdfBytes = buildReportPdfBytes(draft);
      const fileName = `${safeSlug(draft.patientName || "patient")}-${safeSlug(draft.title)}.pdf`;
      const pdfFile = new File([pdfBytes], fileName, { type: "application/pdf" });

      await saveEditorReport({
        reportId: editingReport?.id || null,
        oldStoragePath: editingReport?.storage_path || null,
        doctorId,
        patientId: draft.patientId,
        file: pdfFile,
        title: draft.title.trim(),
        reportDate: draft.reportDate,
      });

      let notified = false;
      if (notifyTelegram && selectedPatient) {
        try {
          const msg = `Hello ${selectedPatient.full_name}, your report "${draft.title.trim()}" dated ${formatReadableDate(draft.reportDate)} is ready at ${draft.clinicName || "your clinic"}. Please contact us if you have any questions.`;
          const res = await queuePatientTelegramMessage({
            doctorId,
            patientId: selectedPatient.id,
            reminderType: "report",
            messageText: msg,
          });
          notified = Boolean(res?.queued);
        } catch {
          notified = false;
        }
      }

      setDirty(false);
      toast.success(
        editingReport
          ? (notified ? "Report updated & Telegram notice queued" : "Report updated")
          : (notified ? "Report saved & Telegram notice queued" : "Report saved to patient records")
      );
      if (editingReport) onCancelEdit?.();
      await onSaved?.();
    } catch (err) {
      toast.error(err.message || "Unable to save report.");
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    if (dirty && !window.confirm("Reset the report editor to the selected template defaults?")) {
      return;
    }
    const next = createReportDraft(draft.templateId || "consultation", {
      clinicName: profile?.clinic_name || "DoctorPrime Clinic",
      doctorName: profile?.full_name || "Attending Physician",
      patient: selectedPatient,
    });
    setDraft(next);
    setDirty(false);
    onCancelEdit?.();
  }

  const vitalItems = [
    draft.vitals?.bp && ["BP", draft.vitals.bp],
    draft.vitals?.pulse && ["Pulse", draft.vitals.pulse],
    draft.vitals?.temp && ["Temp", draft.vitals.temp],
    draft.vitals?.spo2 && ["SpO2", draft.vitals.spo2],
    draft.vitals?.weight && ["Weight", draft.vitals.weight],
  ].filter(Boolean);

  return (
    <section className="content-card card-pad report-editor-shell" aria-label="Clinical report editor">
      <div className="report-editor-topbar">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <h2>{editingReport ? `Editing report: ${editingReport.title}` : "Clinical Report Editor"}</h2>
            <span className="badge badge-purple">{draft.templateName}</span>
            {dirty && <span className="badge badge-amber">Unsaved changes</span>}
          </div>
          <p className="card-description">
            Pick a ready-made clinical template, customize sections or lab values, preview live, and save as a PDF to the patient&apos;s record.
          </p>
        </div>

        <div className="report-editor-toolbar-actions">
          <div className="filter-group" role="tablist" aria-label="Editor layout mode">
            {[
              ["split", "Split", Columns2],
              ["edit", "Editor", Pencil],
              ["preview", "Preview", Eye],
            ].map(([modeKey, label, Icon]) => (
              <button
                key={modeKey}
                type="button"
                role="tab"
                aria-selected={paneMode === modeKey}
                className={`filter-chip${paneMode === modeKey ? " is-selected" : ""}`}
                onClick={() => setPaneMode(modeKey)}
              >
                <Icon size={13} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          {editingReport && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleReset}>
              Exit edit mode
            </button>
          )}
        </div>
      </div>

      {/* Ready-made template picker */}
      <div className="report-templates-strip" role="region" aria-label="Ready-made report templates">
        {REPORT_TEMPLATES.map((tpl) => {
          const isSelected = draft.templateId === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              className={`report-template-card${isSelected ? " is-selected" : ""}`}
              onClick={() => applyTemplate(tpl.id)}
            >
              <div className="report-template-card-top">
                <strong>{tpl.name}</strong>
                <span className={`badge ${isSelected ? "badge-purple" : "badge-neutral"}`}>{tpl.badge}</span>
              </div>
              <small>{tpl.description}</small>
            </button>
          );
        })}
      </div>

      {loadingExisting ? (
        <div className="empty-state">
          <span className="dp-auth-spinner" aria-hidden="true" />
          <strong>Loading report into editor…</strong>
        </div>
      ) : (
        <form onSubmit={handleSave}>
          <div className={`report-workspace-grid is-${paneMode}`}>
            {paneMode !== "preview" && (
              <div className="report-editor-pane">
                {/* Metadata */}
                <div className="report-editor-block">
                  <h3>Report details</h3>
                  <div className="nfu-row">
                    <div className="nfu-field">
                      <label htmlFor="re-patient">Patient <span className="np-req">*</span></label>
                      <select
                        id="re-patient"
                        value={draft.patientId}
                        onChange={(e) => handlePatientChange(e.target.value)}
                        required
                      >
                        <option value="">Choose patient</option>
                        {patients.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.full_name} ({getTelegramStatusInfo(p).label})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="nfu-field">
                      <label htmlFor="re-date">Report date <span className="np-req">*</span></label>
                      <input
                        id="re-date"
                        type="date"
                        value={draft.reportDate}
                        onChange={(e) => updateField("reportDate", e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="nfu-row">
                    <div className="nfu-field">
                      <label htmlFor="re-title">Report title <span className="np-req">*</span></label>
                      <input
                        id="re-title"
                        type="text"
                        maxLength={120}
                        value={draft.title}
                        onChange={(e) => updateField("title", e.target.value)}
                        placeholder="e.g. Clinical Consultation Report"
                        required
                      />
                    </div>
                    <div className="nfu-field">
                      <label htmlFor="re-ref">Reference ID</label>
                      <input
                        id="re-ref"
                        type="text"
                        maxLength={32}
                        value={draft.reportRef}
                        onChange={(e) => updateField("reportRef", e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="nfu-row-3">
                    <div className="nfu-field">
                      <label htmlFor="re-clinic">Clinic name</label>
                      <input
                        id="re-clinic"
                        type="text"
                        maxLength={80}
                        value={draft.clinicName}
                        onChange={(e) => updateField("clinicName", e.target.value)}
                      />
                    </div>
                    <div className="nfu-field">
                      <label htmlFor="re-doctor">Doctor name</label>
                      <input
                        id="re-doctor"
                        type="text"
                        maxLength={80}
                        value={draft.doctorName}
                        onChange={(e) => updateField("doctorName", e.target.value)}
                      />
                    </div>
                    <div className="nfu-field">
                      <label htmlFor="re-designation">Designation</label>
                      <input
                        id="re-designation"
                        type="text"
                        maxLength={80}
                        value={draft.doctorDesignation}
                        onChange={(e) => updateField("doctorDesignation", e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Vitals toggle & fields */}
                <div className="report-editor-block">
                  <div className="report-block-head">
                    <h3>Vitals summary</h3>
                    <button
                      type="button"
                      className={`btn btn-xs ${draft.includeVitals ? "btn-tint" : "btn-secondary"}`}
                      onClick={() => updateField("includeVitals", !draft.includeVitals)}
                    >
                      {draft.includeVitals ? "Included" : "Hidden · Click to add"}
                    </button>
                  </div>
                  {draft.includeVitals && (
                    <div className="report-vitals-grid">
                      {[
                        ["bp", "BP", "120/80 mmHg"],
                        ["pulse", "Pulse", "76 bpm"],
                        ["temp", "Temp", "98.6 F"],
                        ["spo2", "SpO2", "99%"],
                        ["weight", "Weight", "68 kg"],
                      ].map(([key, label, placeholder]) => (
                        <div className="nfu-field" key={key} style={{ marginBottom: 0 }}>
                          <label htmlFor={`re-vital-${key}`}>{label}</label>
                          <input
                            id={`re-vital-${key}`}
                            type="text"
                            placeholder={placeholder}
                            value={draft.vitals?.[key] || ""}
                            onChange={(e) => updateVital(key, e.target.value)}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Lab / Structured Parameters Table */}
                <div className="report-editor-block">
                  <div className="report-block-head">
                    <h3>Lab / structured parameters table</h3>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        className={`btn btn-xs ${draft.includeLabTable ? "btn-tint" : "btn-secondary"}`}
                        onClick={() => updateField("includeLabTable", !draft.includeLabTable)}
                      >
                        {draft.includeLabTable ? "Included" : "Enable table"}
                      </button>
                      {draft.includeLabTable && (
                        <button type="button" className="btn btn-secondary btn-xs" onClick={addLabRow}>
                          <Plus size={12} />
                          <span>Add row</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {draft.includeLabTable && (
                    <div className="report-lab-editor-list">
                      {(draft.labRows || []).length === 0 ? (
                        <p className="cell-muted" style={{ margin: 0 }}>
                          No parameters yet. Click &ldquo;Add row&rdquo; to record test results.
                        </p>
                      ) : (
                        draft.labRows.map((row) => (
                          <div className="report-lab-row" key={row.id}>
                            <input
                              type="text"
                              placeholder="Parameter (e.g. HbA1c)"
                              value={row.parameter}
                              onChange={(e) => updateLabRow(row.id, "parameter", e.target.value)}
                            />
                            <input
                              type="text"
                              placeholder="Value"
                              value={row.value}
                              onChange={(e) => updateLabRow(row.id, "value", e.target.value)}
                            />
                            <input
                              type="text"
                              placeholder="Unit"
                              value={row.unit}
                              onChange={(e) => updateLabRow(row.id, "unit", e.target.value)}
                            />
                            <input
                              type="text"
                              placeholder="Ref. range"
                              value={row.range}
                              onChange={(e) => updateLabRow(row.id, "range", e.target.value)}
                            />
                            <select
                              value={row.status}
                              onChange={(e) => updateLabRow(row.id, "status", e.target.value)}
                              aria-label="Result status"
                            >
                              <option value="Normal">Normal</option>
                              <option value="Borderline">Borderline</option>
                              <option value="High">High</option>
                              <option value="Low">Low</option>
                              <option value="Critical">Critical</option>
                            </select>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              aria-label="Remove parameter row"
                              onClick={() => removeLabRow(row.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Clinical Sections Editor */}
                <div className="report-editor-block">
                  <div className="report-block-head">
                    <h3>Report sections</h3>
                    <button type="button" className="btn btn-tint btn-xs" onClick={addSection}>
                      <Plus size={12} />
                      <span>Add section</span>
                    </button>
                  </div>

                  <div className="report-sections-stack">
                    {draft.sections.map((section, index) => (
                      <div className="report-section-card" key={section.id}>
                        <div className="report-section-card-head">
                          <input
                            type="text"
                            className="report-section-heading-input"
                            value={section.heading}
                            onChange={(e) => updateSection(section.id, "heading", e.target.value)}
                            placeholder="Section heading"
                            aria-label={`Section ${index + 1} heading`}
                          />
                          <div className="report-section-controls">
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              title="Insert bullet line"
                              onClick={() => appendToSection(section.id, "- ")}
                            >
                              <List size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              title="Insert numbered item"
                              onClick={() => appendToSection(section.id, "1. ")}
                            >
                              <ListOrdered size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              title="Move up"
                              disabled={index === 0}
                              onClick={() => moveSection(index, -1)}
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              title="Move down"
                              disabled={index === draft.sections.length - 1}
                              onClick={() => moveSection(index, 1)}
                            >
                              <ArrowDown size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              title="Remove section"
                              onClick={() => removeSection(section.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        <textarea
                          rows={4}
                          value={section.body}
                          onChange={(e) => updateSection(section.id, "body", e.target.value)}
                          placeholder="Write clinical findings, notes, or instructions…"
                          onFocus={() => { activeSectionRef.current = section.id; }}
                        />

                        <div className="report-phrase-chips">
                          <span className="report-phrase-label">
                            <Sparkles size={11} aria-hidden="true" /> Quick insert:
                          </span>
                          {QUICK_CLINICAL_PHRASES.slice(0, 3).map((phrase) => (
                            <button
                              key={phrase}
                              type="button"
                              className="dp-quick-chip"
                              onClick={() => appendToSection(section.id, `- ${phrase}`)}
                            >
                              + {phrase.slice(0, 34)}…
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer & Telegram notify */}
                <div className="report-editor-block">
                  <div className="nfu-field">
                    <label htmlFor="re-footer">Report footer note</label>
                    <input
                      id="re-footer"
                      type="text"
                      value={draft.footerNote}
                      onChange={(e) => updateField("footerNote", e.target.value)}
                    />
                  </div>
                  <label className="np-check-row" htmlFor="re-notify-tg">
                    <input
                      id="re-notify-tg"
                      type="checkbox"
                      checked={notifyTelegram}
                      onChange={(e) => setNotifyTelegram(e.target.checked)}
                    />
                    <span>
                      <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <Send size={13} aria-hidden="true" />
                        Notify patient on Telegram when saved
                      </strong>
                      <small>
                        {selectedPatient
                          ? (tgStatus?.key === "joined"
                              ? `${selectedPatient.full_name} is Joined on Telegram — a ready notice will be queued.`
                              : `${selectedPatient.full_name} has Telegram status "${tgStatus?.label}".`)
                          : "Select a patient above to enable Telegram notification."}
                      </small>
                    </span>
                  </label>
                </div>
              </div>
            )}

            {paneMode !== "edit" && (
              <div className="report-preview-pane" aria-label="Live report document preview">
                <div className="report-paper">
                  <div className="report-paper-header">
                    <div>
                      <strong>{draft.clinicName || "DoctorPrime Clinic"}</strong>
                      <small>
                        {draft.doctorName || "Attending Physician"}
                        {draft.doctorDesignation ? ` · ${draft.doctorDesignation}` : ""}
                      </small>
                    </div>
                    <div className="report-paper-ref">
                      <strong>{draft.reportRef || "DP-REPORT"}</strong>
                      <small>{formatReadableDate(draft.reportDate)}</small>
                    </div>
                  </div>

                  <h3 className="report-paper-title">{draft.title || "Clinical Report"}</h3>

                  <div className="report-paper-meta">
                    <div>
                      <span>Patient</span>
                      <strong>{draft.patientName || "Select a patient"}</strong>
                    </div>
                    <div>
                      <span>Phone</span>
                      <strong>{draft.patientPhone || "—"}</strong>
                    </div>
                    <div>
                      <span>Template</span>
                      <strong>{draft.templateName}</strong>
                    </div>
                  </div>

                  {draft.includeVitals && vitalItems.length > 0 && (
                    <div className="report-paper-vitals">
                      {vitalItems.map(([k, val]) => (
                        <span key={k}>
                          <strong>{k}:</strong> {val}
                        </span>
                      ))}
                    </div>
                  )}

                  {draft.includeLabTable && (draft.labRows || []).length > 0 && (
                    <div className="report-paper-table-wrap">
                      <table className="report-paper-table">
                        <thead>
                          <tr>
                            <th>Parameter</th>
                            <th>Result</th>
                            <th>Unit</th>
                            <th>Ref. Range</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {draft.labRows.map((row) => (
                            <tr key={row.id}>
                              <td><strong>{row.parameter || "—"}</strong></td>
                              <td>{row.value || "—"}</td>
                              <td>{row.unit || "—"}</td>
                              <td>{row.range || "—"}</td>
                              <td>
                                <span className={`badge ${statusPillClass(row.status)}`}>
                                  {row.status || "Normal"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="report-paper-sections">
                    {draft.sections.map((sec) => (
                      (sec.heading?.trim() || sec.body?.trim()) && (
                        <div className="report-paper-section" key={sec.id}>
                          <h4>{sec.heading || "Section"}</h4>
                          <p>{sec.body || "—"}</p>
                        </div>
                      )
                    ))}
                  </div>

                  <div className="report-paper-footer">
                    <div>
                      <small>Electronically signed by</small>
                      <strong>{draft.doctorName || "Attending Physician"}</strong>
                      {draft.doctorDesignation && <small>{draft.doctorDesignation}</small>}
                    </div>
                    <p>{draft.footerNote}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="report-editor-actions">
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleReset} disabled={saving}>
                <RotateCcw size={14} />
                <span>{editingReport ? "Cancel edit" : "Reset template"}</span>
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handlePrint}>
                <Printer size={14} />
                <span>Print</span>
              </button>
              <button type="button" className="btn btn-tint btn-sm" onClick={handleDownloadPdf}>
                <Download size={14} />
                <span>Download PDF</span>
              </button>
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {editingReport ? <CheckCircle2 size={16} /> : <Save size={16} />}
              <span>
                {saving
                  ? "Saving PDF…"
                  : editingReport
                    ? "Save updated report"
                    : "Save report to patient"}
              </span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
