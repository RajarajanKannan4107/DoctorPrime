export const REPORT_TEMPLATES = [
  {
    id: "consultation",
    name: "Consultation Summary",
    badge: "General",
    description: "OPD visit summary with vitals, assessment, treatment plan, and follow-up.",
    defaultTitle: "Clinical Consultation Report",
    includeVitals: true,
    includeLabTable: false,
    labRows: [],
    sections: [
      {
        id: "chief-complaint",
        heading: "Chief Complaint & History",
        body: "- Presenting symptoms and duration:\n- Relevant medical / surgical history:",
      },
      {
        id: "examination",
        heading: "Physical Examination",
        body: "General appearance: Alert, oriented, cooperative.\nSystemic examination: No acute distress noted.",
      },
      {
        id: "assessment",
        heading: "Clinical Assessment / Diagnosis",
        body: "- Primary impression:\n- Differential / contributing factors:",
      },
      {
        id: "plan",
        heading: "Treatment Plan & Medications",
        body: "- Continue prescribed medications as directed.\n- Maintain adequate hydration and rest.",
      },
      {
        id: "followup",
        heading: "Follow-up & Red Flags",
        body: "- Scheduled review as advised.\n- Seek urgent care if fever > 101 F, chest pain, or shortness of breath develops.",
      },
    ],
  },
  {
    id: "lab_panel",
    name: "Lab & Blood Panel",
    badge: "Diagnostics",
    description: "Structured blood test results table with reference ranges and interpretation.",
    defaultTitle: "Comprehensive Blood & Metabolic Panel",
    includeVitals: false,
    includeLabTable: true,
    labRows: [
      { id: "hb", parameter: "Hemoglobin (Hb)", value: "", unit: "g/dL", range: "12.0 - 16.0", status: "Normal" },
      { id: "fbg", parameter: "Fasting Blood Glucose", value: "", unit: "mg/dL", range: "70 - 99", status: "Normal" },
      { id: "hba1c", parameter: "HbA1c", value: "", unit: "%", range: "< 5.7", status: "Normal" },
      { id: "chol", parameter: "Total Cholesterol", value: "", unit: "mg/dL", range: "< 200", status: "Normal" },
      { id: "creat", parameter: "Serum Creatinine", value: "", unit: "mg/dL", range: "0.6 - 1.2", status: "Normal" },
    ],
    sections: [
      {
        id: "interpretation",
        heading: "Clinical Interpretation",
        body: "- Values reviewed in context of patient's current clinical presentation.",
      },
      {
        id: "recommendations",
        heading: "Recommendations",
        body: "- Correlate clinically and review during next follow-up visit.\n- Repeat indicated markers as scheduled.",
      },
    ],
  },
  {
    id: "diabetes_review",
    name: "Diabetes & Metabolic Review",
    badge: "Chronic Care",
    description: "Glycemic markers, vitals, diet guidance, and medication adjustment plan.",
    defaultTitle: "Diabetes Care & Glycemic Report",
    includeVitals: true,
    includeLabTable: true,
    labRows: [
      { id: "hba1c", parameter: "HbA1c", value: "", unit: "%", range: "< 7.0 (Target)", status: "Normal" },
      { id: "fbs", parameter: "Fasting Plasma Glucose (FBS)", value: "", unit: "mg/dL", range: "80 - 130", status: "Normal" },
      { id: "ppbs", parameter: "Post-Prandial Glucose (PPBS)", value: "", unit: "mg/dL", range: "< 180", status: "Normal" },
      { id: "egfr", parameter: "eGFR", value: "", unit: "mL/min", range: "> 60", status: "Normal" },
    ],
    sections: [
      {
        id: "glycemic-summary",
        heading: "Glycemic Control & Adherence",
        body: "- Home blood glucose log and medication adherence reviewed.\n- Hypoglycemia / symptom check completed.",
      },
      {
        id: "lifestyle",
        heading: "Diet & Lifestyle Guidance",
        body: "- Balanced low-glycemic meals with consistent timing.\n- 30 minutes of moderate physical activity 5 days/week.",
      },
      {
        id: "med-plan",
        heading: "Medication Plan & Next Review",
        body: "- Continue daily meal-linked reminders on Telegram.\n- Repeat HbA1c in 3 months.",
      },
    ],
  },
  {
    id: "imaging_scan",
    name: "Imaging / Scan Report",
    badge: "Radiology",
    description: "Modality, clinical indication, findings, impression, and next steps.",
    defaultTitle: "Diagnostic Imaging Summary",
    includeVitals: false,
    includeLabTable: false,
    labRows: [],
    sections: [
      {
        id: "modality",
        heading: "Modality & Study Region",
        body: "Modality: Digital X-Ray / Ultrasound / CT / MRI\nRegion examined:",
      },
      {
        id: "indication",
        heading: "Clinical Indication",
        body: "- Reason for study:",
      },
      {
        id: "findings",
        heading: "Imaging Findings",
        body: "- Detailed observations:",
      },
      {
        id: "impression",
        heading: "Impression & Conclusion",
        body: "- Primary radiological impression:",
      },
      {
        id: "next-steps",
        heading: "Recommended Next Steps",
        body: "- Clinical correlation advised. Follow up with ordering physician.",
      },
    ],
  },
  {
    id: "discharge",
    name: "Discharge / Procedure Note",
    badge: "Post-Care",
    description: "Procedure summary, discharge medications, home care, and warning signs.",
    defaultTitle: "Discharge & Post-Procedure Summary",
    includeVitals: true,
    includeLabTable: false,
    labRows: [],
    sections: [
      {
        id: "procedure",
        heading: "Procedure / Care Summary",
        body: "- Procedure performed:\n- Clinical status at discharge: Stable and comfortable.",
      },
      {
        id: "discharge-meds",
        heading: "Medications on Discharge",
        body: "- List prescribed medicines, dosage, and duration.",
      },
      {
        id: "home-care",
        heading: "Home Care Instructions",
        body: "- Keep surgical/procedure site clean and dry.\n- Resume light activity gradually as tolerated.",
      },
      {
        id: "warning-signs",
        heading: "When to Contact Clinic",
        body: "- Contact the clinic immediately for persistent fever, increasing pain, redness, or swelling.",
      },
    ],
  },
  {
    id: "custom",
    name: "Blank Custom Report",
    badge: "Custom",
    description: "Clean canvas to build any report layout with custom sections and tables.",
    defaultTitle: "Medical Report",
    includeVitals: false,
    includeLabTable: false,
    labRows: [],
    sections: [
      {
        id: "summary",
        heading: "Clinical Summary",
        body: "",
      },
      {
        id: "recommendations",
        heading: "Recommendations",
        body: "",
      },
    ],
  },
];

export const QUICK_CLINICAL_PHRASES = [
  "Vitals stable; patient comfortable and in no acute distress.",
  "Continue current medications as prescribed and follow meal-time reminders.",
  "Advised balanced nutrition, hydration, and adequate rest.",
  "Repeat diagnostic panel prior to next follow-up visit.",
  "Seek urgent medical care if fever, severe pain, dizziness, or breathlessness occurs.",
];

export function generateReportRef() {
  const year = new Date().getFullYear();
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `DP-${year}-${suffix}`;
}

export function createReportDraft(
  templateId = "consultation",
  { clinicName = "", doctorName = "", patient = null, reportDate = "" } = {}
) {
  const template = REPORT_TEMPLATES.find((t) => t.id === templateId) || REPORT_TEMPLATES[0];
  const today = reportDate || new Date().toISOString().slice(0, 10);

  return {
    version: 1,
    templateId: template.id,
    templateName: template.name,
    reportRef: generateReportRef(),
    title: template.defaultTitle,
    reportDate: today,
    clinicName: clinicName || "DoctorPrime Clinic",
    doctorName: doctorName || "Attending Physician",
    doctorDesignation: "Consultant Physician",
    patientId: patient?.id || "",
    patientName: patient?.full_name || "",
    patientPhone: patient?.phone_number || "",
    includeVitals: Boolean(template.includeVitals),
    vitals: {
      bp: "",
      pulse: "",
      temp: "",
      spo2: "",
      weight: "",
    },
    includeLabTable: Boolean(template.includeLabTable),
    labRows: (template.labRows || []).map((row, idx) => ({
      ...row,
      id: `${row.id || "row"}-${idx}-${Date.now()}`,
    })),
    sections: (template.sections || []).map((sec, idx) => ({
      ...sec,
      id: `${sec.id || "sec"}-${idx}-${Date.now()}`,
    })),
    footerNote: "Generated via DoctorPrime Clinical Workspace. Keep this report for your medical records.",
  };
}
