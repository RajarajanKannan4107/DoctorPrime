import React from "react";
import { Link } from "react-router-dom";
import logoUrl from "../../assets/doctorprime-logo.png";

const demos = [
  {
    number: "01",
    category: "CLINIC WORKSPACE",
    title: "Clinic dashboard",
    description: "Explore the overview, medication workspace, patient directory, and reports.",
    action: "Open dashboard",
    to: "/dashboard",
  },
  {
    number: "02",
    category: "FOLLOW-UP MANAGEMENT",
    title: "Follow-up queue",
    description: "Review open tasks, prioritise high-risk patients, and record outcomes.",
    action: "View follow-ups",
    to: "/followups",
  },
  {
    number: "03",
    category: "MEDICINE REMINDERS",
    title: "Patient check-ins",
    description: "See how a medicine reminder can move from a patient reply to a clinic update.",
    action: "Explore reminders",
    to: "/for-clinics",
  },
  {
    number: "04",
    category: "WHATSAPP WORKFLOW",
    title: "WhatsApp studio",
    description: "Preview message templates, language options, consent, and simulated replies.",
    action: "Open WhatsApp demo",
    to: "/whatsapp",
  },
];

export default function ClinicDemoPage() {
  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Link className="brand" to="/" aria-label="DoctorPrime home">
            <img src={logoUrl} alt="DoctorPrime Automation Systems" />
          </Link>
          <nav className="main-nav" aria-label="Main navigation">
            <Link to="/">Find a clinic</Link>
            <Link to="/for-clinics">For clinics</Link>
          </nav>
          <div className="header-actions">
            <Link className="sign-in-link" to="/login">Sign in</Link>
            <Link aria-current="page" className="button button-small" to="/clinic-demo">Clinic demo</Link>
          </div>
        </div>
      </header>

      <main className="clinic-demo-page">
        <div className="container clinic-demo-content">
          <section className="clinic-demo-intro">
            <p className="clinic-demo-eyebrow">DOCTORPRIME · INTERACTIVE PREVIEW</p>
            <h1>Explore the clinic demo</h1>
            <p>
              Choose a workflow to explore. Each demo uses sample data; no patient messages are sent
              and no clinic records are stored on a server.
            </p>
          </section>

          <section className="clinic-demo-grid" aria-label="Available product demos">
            {demos.map((demo) => (
              <Link className="clinic-demo-card" key={demo.to} to={demo.to}>
                <div className="clinic-demo-card-top">
                  <span className="clinic-demo-number">{demo.number}</span>
                  <span className="clinic-demo-category">{demo.category}</span>
                </div>
                <h2>{demo.title}</h2>
                <p>{demo.description}</p>
                <span className="clinic-demo-action">{demo.action}<span aria-hidden="true">→</span></span>
              </Link>
            ))}
          </section>

          <p className="clinic-demo-disclaimer">
            These are illustrative product demos only. Names and records are fictional; WhatsApp
            messages and patient replies are simulated.
          </p>
        </div>
      </main>
    </>
  );
}
