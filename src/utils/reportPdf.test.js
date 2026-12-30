import { describe, expect, it } from "vitest";
import { buildReportPdfBytes, extractReportDraftFromPdf } from "./reportPdf";
import { REPORT_TEMPLATES, createReportDraft } from "./reportTemplates";

describe("reportTemplates & reportPdf", () => {
  it("provides multiple ready-made clinical report templates", () => {
    expect(REPORT_TEMPLATES.length).toBeGreaterThanOrEqual(5);
    const labDraft = createReportDraft("lab_panel", {
      clinicName: "Sunrise Clinic",
      doctorName: "Dr. Meera",
      patient: { id: "p-1", full_name: "Aarav Mehta", phone_number: "919876543210" },
    });
    expect(labDraft.includeLabTable).toBe(true);
    expect(labDraft.labRows.length).toBeGreaterThan(0);
    expect(labDraft.patientName).toBe("Aarav Mehta");
  });

  it("generates a valid multi-page PDF with round-trip editable metadata", () => {
    const draft = createReportDraft("diabetes_review", {
      clinicName: "Sunrise Care Clinic",
      doctorName: "Dr. Neha Sharma",
      patient: { id: "p-1", full_name: "Priya Iyer", phone_number: "919876543210" },
      reportDate: "2026-12-30",
    });
    draft.vitals = { bp: "122/78 mmHg", pulse: "74 bpm", temp: "98.4 °F", spo2: "99%", weight: "64 kg" };
    draft.labRows[0].value = "6.8";
    draft.sections = Array.from({ length: 12 }, (_, i) => ({
      id: `sec-${i}`,
      heading: `Clinical Section ${i + 1}`,
      body: "Line 1: Patient vitals stable — continue current medications ≤ 2 doses/day.\n".repeat(4),
    }));

    const bytes = buildReportPdfBytes(draft);
    const text = new TextDecoder("latin1").decode(bytes);

    expect(text.startsWith("%PDF-1.4\n")).toBe(true);
    expect(text.includes("xref\n")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(text.includes("Page 2 of ")).toBe(true);

    const parsed = extractReportDraftFromPdf(bytes);
    expect(parsed).not.toBeNull();
    expect(parsed.title).toBe(draft.title);
    expect(parsed.vitals.temp).toBe("98.4 °F");
    expect(parsed.labRows[0].value).toBe("6.8");
    expect(parsed.sections).toHaveLength(12);
  });

  it("returns null when extracting metadata from a non-template PDF", () => {
    const plainBytes = new TextEncoder().encode("%PDF-1.4\n%%EOF\n");
    expect(extractReportDraftFromPdf(plainBytes)).toBeNull();
  });
});
