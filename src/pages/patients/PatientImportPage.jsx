import React, { useState } from "react";
import Papa from "papaparse";
import toast from "react-hot-toast";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, FileSpreadsheet } from "lucide-react";
import ClinicShell from "../../components/ClinicShell.jsx";
import { useAuth } from "../../context/AuthContext";
import { createPatient, getPatientDoctorId } from "../../services/patientService";

function validPhone(value) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 10 || /^91\d{10}$/.test(digits);
}

function normalizePhone(value) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

export default function PatientImportPage() {
  const navigate = useNavigate();
  const { profile, role } = useAuth();
  const doctorId = getPatientDoctorId(profile, role);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState([]);
  const [invalidCount, setInvalidCount] = useState(0);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [importing, setImporting] = useState(false);

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setRows([]);
    setInvalidCount(0);
    setError("");
    setWarning("");

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header) => header.trim().toLowerCase(),
      complete: (result) => {
        const fields = result.meta.fields || [];
        const missing = ["name", "phone"].filter((field) => !fields.includes(field));
        if (missing.length) {
          setError(`Missing required column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.`);
          return;
        }

        const parsedRows = result.data.map((row, index) => ({
          line: index + 2,
          name: String(row.name || "").trim(),
          phone: String(row.phone || "").trim(),
          nextVisit: String(row.next_visit || "").trim(),
        })).filter((row) => row.name || row.phone);
        const validRows = parsedRows.filter((row) => row.name && validPhone(row.phone));

        setRows(validRows);
        setInvalidCount(parsedRows.length - validRows.length);
        if (result.errors.length) {
          setWarning(`${result.errors.length} parsing issue${result.errors.length === 1 ? "" : "s"} found; review the preview before importing.`);
        } else if (!validRows.length) {
          setError("No valid patient rows were found. Each row needs a name and a 10-digit Indian mobile number.");
        }
      },
      error: (parseError) => {
        setError(`Could not read this CSV file: ${parseError.message}`);
      },
    });
  }

  async function handleImport() {
    if (!rows.length) {
      setError("Choose a CSV with valid patient rows first.");
      return;
    }
    if (!doctorId) {
      setError("No clinic is associated with this account.");
      return;
    }

    setImporting(true);
    setError("");
    let createdCount = 0;
    let failedCount = 0;

    for (const row of rows) {
      try {
        await createPatient({
          doctorId,
          fullName: row.name,
          phoneNumber: normalizePhone(row.phone),
          consentStatus: "pending",
        });
        createdCount += 1;
      } catch {
        failedCount += 1;
      }
    }

    setImporting(false);
    if (createdCount > 0) {
      toast.success(`Imported ${createdCount} patient${createdCount === 1 ? "" : "s"}`);
      navigate("/patients");
      return;
    }
    setError(`Unable to import rows (${failedCount} failed). Check for duplicate phone numbers or missing permissions.`);
  }

  return (
    <ClinicShell
      section="Patients"
      title="Import CSV"
      activeNav="patients-import"
      actions={
        <Link className="btn btn-secondary btn-sm" to="/patients">
          <ArrowLeft size={15} />
          <span>Back to patients</span>
        </Link>
      }
    >
      <div className="page-heading">
        <div>
          <p className="eyebrow">PATIENT RECORDS</p>
          <h1>Import patients from CSV</h1>
          <p className="page-subtitle">Validate a spreadsheet and save new patient records to your clinic directory.</p>
        </div>
      </div>

      <div className="csv-import-grid">
        <section className="csv-import-card">
          <h2>Choose a CSV file</h2>
          <p>Required columns: <strong>name</strong> and <strong>phone</strong>.</p>
          <label className="csv-import-label" htmlFor="patient-csv">Patient CSV file</label>
          <input
            accept=".csv,text/csv"
            className="csv-import-input"
            id="patient-csv"
            onChange={handleFileChange}
            type="file"
          />
          {fileName && <p className="csv-import-filename">Selected: {fileName}</p>}
          {error && <p className="csv-import-error" role="alert">{error}</p>}
          {warning && <p className="csv-import-warning" role="status">{warning}</p>}
          <button
            className="btn btn-primary csv-import-submit"
            disabled={!rows.length || importing}
            onClick={handleImport}
            type="button"
          >
            <FileSpreadsheet size={16} />
            <span>{importing ? "Importing…" : `Import ${rows.length || ""} patients`}</span>
          </button>
        </section>

        <aside className="csv-import-card csv-import-guidance">
          <h2>Before you import</h2>
          <p>Use one patient per row with a 10-digit Indian mobile number (or <code>91</code> prefix). Imported patients start with consent pending and Telegram not joined.</p>
          {invalidCount > 0 && (
            <p className="csv-import-invalid-count">
              {invalidCount} row{invalidCount === 1 ? "" : "s"} excluded because the name or phone number was invalid.
            </p>
          )}
        </aside>
      </div>

      {rows.length > 0 && (
        <section aria-label="CSV preview" className="csv-import-card csv-import-preview">
          <h2>Preview</h2>
          <p>{rows.length} valid rows found. Showing up to five.</p>
          <div className="csv-import-table-wrap">
            <table className="csv-import-table">
              <thead>
                <tr>
                  <th>CSV row</th>
                  <th>Name</th>
                  <th>Phone</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((row) => (
                  <tr key={`${row.line}-${row.phone}`}>
                    <td>{row.line}</td>
                    <td><strong>{row.name}</strong></td>
                    <td>{row.phone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </ClinicShell>
  );
}
