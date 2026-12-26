import React, { useState } from "react";
import Papa from "papaparse";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import logoUrl from "../../assets/doctorprime-logo.png";

function validPhone(value) {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
}

export default function PatientImportPage() {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState([]);
  const [invalidCount, setInvalidCount] = useState(0);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");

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
          setWarning(`${result.errors.length} parsing issue${result.errors.length === 1 ? "" : "s"} found; review the preview before continuing.`);
        } else if (!validRows.length) {
          setError("No valid patient rows were found. Each row needs a name and a valid phone number.");
        }
      },
      error: (parseError) => {
        setError(`Could not read this CSV file: ${parseError.message}`);
      },
    });
  }

  function prepareDemoImport() {
    if (!rows.length) {
      setError("Choose a CSV with valid patient rows first.");
      return;
    }
    toast.success(`${rows.length} patient rows are ready for the demo import.`);
    setWarning("Demo only — these rows were previewed but not saved to patient records.");
  }

  return (
    <div className="patient-import-page">
      <header className="topbar patient-import-topbar">
        <Link className="brand" to="/" aria-label="DoctorPrime home">
          <img className="brand-logo" src={logoUrl} alt="DoctorPrime Automation Systems" />
        </Link>
        <nav className="patient-import-nav" aria-label="Application navigation">
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/patients">Patients</Link>
          <Link aria-current="page" className="is-active" to="/patients/import">Import CSV</Link>
          <Link to="/whatsapp">WhatsApp</Link>
        </nav>
      </header>

      <main className="page-wrap patient-import-content">
        <div className="page-heading">
          <div>
            <p className="eyebrow">PATIENT RECORDS</p>
            <h1>Import patients</h1>
            <p className="page-subtitle">Validate a CSV and preview patient records before a demo import.</p>
          </div>
          <Link className="button button-soft patient-import-shortcut" to="/patients">Back to patients</Link>
        </div>

        <div className="csv-import-grid">
          <section className="csv-import-card">
            <h2>Choose a CSV file</h2>
            <p>Required columns: <strong>name</strong> and <strong>phone</strong>. Optional column: <strong>next_visit</strong>.</p>
            <label className="csv-import-label" htmlFor="patient-csv">Patient CSV</label>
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
              className="button button-primary csv-import-submit"
              disabled={!rows.length}
              onClick={prepareDemoImport}
              type="button"
            >
              Prepare demo import
            </button>
          </section>

          <aside className="csv-import-card csv-import-guidance">
            <h2>Before you import</h2>
            <p>Use one patient per row. Phone numbers should contain 8–15 digits; spaces and punctuation are allowed.</p>
            {invalidCount > 0 && (
              <p className="csv-import-invalid-count">
                {invalidCount} row{invalidCount === 1 ? "" : "s"} excluded because the name or phone number was invalid.
              </p>
            )}
            <p className="csv-import-privacy">Demo only. Previewed rows are not saved. Do not upload real patient information.</p>
          </aside>
        </div>

        {rows.length > 0 && (
          <section aria-label="CSV preview" className="csv-import-card csv-import-preview">
            <h2>Preview</h2>
            <p>{rows.length} valid rows found. Showing up to five.</p>
            <div className="csv-import-table-wrap">
              <table className="csv-import-table">
                <thead><tr><th>CSV row</th><th>Name</th><th>Phone</th><th>Next visit</th></tr></thead>
                <tbody>
                  {rows.slice(0, 5).map((row) => (
                    <tr key={`${row.line}-${row.phone}`}>
                      <td>{row.line}</td>
                      <td>{row.name}</td>
                      <td>{row.phone}</td>
                      <td>{row.nextVisit || "Not provided"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
