import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import logoUrl from "../../assets/doctorprime-logo.png";
import { loadSelectedDoctor } from "../../services/doctorStore.js";

const demoClinics = [
  { name: "Sample Family Clinic", focus: "General practice", area: "Sample area" },
  { name: "Demo Primary Care Clinic", focus: "Primary care", area: "Demo district" },
  { name: "Example Follow-up Clinic", focus: "Follow-up support", area: "Sample area" },
];

const processSteps = [
  ["Set the next visit", "A clinic team member records when the patient should return."],
  ["Plan a reminder", "The patient is meant to receive a reminder at a suitable time and in their language."],
  ["Watch for a response", "They can confirm, ask to reschedule, or request a call—or not respond."],
  ["Create a staff task", "If there is no reply or the visit is missed, give the follow-up an owner and deadline."],
  ["Record the outcome", "Staff note what happened before the follow-up task is closed."],
];



function ClinicSearchResult({ clinic }) {
  return (
    <article className="clinic-result">
      <span className="result-mark" aria-hidden="true">+</span>
      <span className="result-copy">
        <strong>{clinic.name}</strong>
        <small>{clinic.focus} · {clinic.area}</small>
      </span>
      <span className="result-badge">SAMPLE</span>
    </article>
  );
}

export default function HomePage() {
  const [doctor] = useState(loadSelectedDoctor);
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [searchCount, setSearchCount] = useState(0);
  const resultsRef = useRef(null);

  const matches = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const normalizedLocation = location.trim().toLowerCase();
    return demoClinics.filter((clinic) => {
      const details = `${clinic.name} ${clinic.focus} ${clinic.area}`.toLowerCase();
      return (!normalizedQuery || details.includes(normalizedQuery))
        && (!normalizedLocation || clinic.area.toLowerCase().includes(normalizedLocation));
    });
  }, [query, location]);
  const whatsappDigits = (doctor.phone || "").replace(/\D/g, "");
  const whatsappUrl = doctor.phone?.trim().startsWith("+") && whatsappDigits.length >= 8 && whatsappDigits.length <= 15
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent("Hello, I found your clinic on DoctorPrime and would like to connect.")}`
    : "";

  useEffect(() => {
    if (!searchCount) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    resultsRef.current?.scrollIntoView({ behavior, block: "start" });
  }, [searchCount]);

  function runSearch(event) {
    event?.preventDefault();
    setShowResults(true);
    setSearchCount((count) => count + 1);
  }

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Link className="brand" to="/" aria-label="DoctorPrime home">
            <img src={logoUrl} alt="DoctorPrime Automation Systems" />
          </Link>
          <nav className="main-nav" aria-label="Main navigation">
            <a className="is-active" href="#clinic-search">Find a clinic</a>
            {whatsappUrl && (
              <a
                aria-label={`Chat with ${doctor.clinic || "the clinic"} on WhatsApp`}
                className="whatsapp-nav-link"
                href={whatsappUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                WhatsApp
              </a>
            )}
            <a href="#how-it-works">Follow-ups</a>
            <a href="#for-clinics">For clinics</a>
          </nav>
          <div className="header-actions">
            {whatsappUrl && (
              <a
                aria-label={`Chat with ${doctor.clinic || "the clinic"} on WhatsApp`}
                className="button button-small whatsapp-mobile-link"
                href={whatsappUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                WhatsApp
              </a>
            )}
            <Link className="sign-in-link" to="/login">Sign in</Link>
            <Link className="button button-small" to="/dashboard">Clinic demo</Link>
          </div>
        </div>
      </header>

      <main>
        <section className="hero" id="clinic-search">
          <div className="container hero-content">
            <div className="hero-copy">
              <p className="eyebrow"><span /> CARE THAT FOLLOWS THROUGH</p>
              <h1>Find care nearby.<br />Keep every follow-up moving.</h1>
              <p className="hero-lede">
                Find a clinic or see how DoctorPrime helps small clinic teams act when a patient
                misses a visit or doesn’t reply.
              </p>
              <form className="clinic-search" onSubmit={runSearch}>
                <label className="search-field clinic-query">
                  <span>Clinic, doctor, or care type</span>
                  <input
                    type="search"
                    placeholder="e.g. family clinic"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
                <label className="search-field clinic-location">
                  <span>Area</span>
                  <input
                    type="search"
                    placeholder="e.g. sample area"
                    value={location}
                    onChange={(event) => setLocation(event.target.value)}
                  />
                </label>
                <button className="button search-button" type="submit"><span aria-hidden="true">⌕</span> Find a clinic</button>
              </form>
              {!whatsappUrl && (
                <p className="hero-whatsapp-note" role="status">
                  WhatsApp contact is unavailable. The clinic needs to add an international phone number to its profile.
                </p>
              )}
              <p className="hero-note">Sample clinic search · Synthetic listings only · Doctors are not verified</p>
            </div>

            <div className="hero-stats">
              <div className="hero-stat">
                <strong>3 languages</strong>
                <span>Reminders in English, Hindi & Telugu</span>
              </div>
              <div className="hero-stat-divider" aria-hidden="true" />
              <div className="hero-stat">
                <strong>Zero duplicates</strong>
                <span>Idempotency-safe retry on every reminder</span>
              </div>
              <div className="hero-stat-divider" aria-hidden="true" />
              <div className="hero-stat">
                <strong>Full audit trail</strong>
                <span>Every action logged — consent, opt-out, delivery</span>
              </div>
              <div className="hero-stat-divider" aria-hidden="true" />
              <div className="hero-stat">
                <strong>WhatsApp-native</strong>
                <span>Patients reply in the app they already use</span>
              </div>
            </div>
          </div>
        </section>

        <section
          className="search-results-section"
          id="clinic-search-results"
          hidden={!showResults}
          ref={resultsRef}
        >
          <div className="container">
            <div className="results-heading">
              <div><p className="eyebrow">DEMO DIRECTORY</p><h2>{matches.length ? "Sample clinic listings" : "No sample listings found"}</h2></div>
              <span className="sample-label">SYNTHETIC · NOT VERIFIED</span>
            </div>
            <div className="clinic-results" aria-live="polite">
              {matches.length
                ? matches.map((clinic) => <ClinicSearchResult key={clinic.name} clinic={clinic} />)
                : <p className="empty-results">No sample listings matched. Try a broader clinic type or area.</p>}
            </div>
            <p className="listing-note">These are fictional demo listings, not real clinics or recommendations.</p>
          </div>
        </section>

        <section className="section how-section" id="how-it-works">
          <div className="container">
            <div className="section-heading">
              <p className="eyebrow">HOW IT WORKS</p>
              <h2>Make sure the next step has an owner.</h2>
              <p>Follow the visit from the date a clinic sets to the outcome its staff records.</p>
            </div>
            <div className="process-grid">
              {processSteps.map(([title, description], index) => (
                <div className="process-step" key={title}>
                  <span className="process-num">{String(index + 1).padStart(2, "0")}</span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section audience-section" id="for-clinics">
          <div className="container audience-grid">
            <article className="audience-card clinic-card">
              <p className="eyebrow">FOR CLINIC TEAMS</p>
              <h2>Less chasing. Clearer ownership.</h2>
              <p>Keep unanswered reminders and missed visits visible, with a person responsible for the next step.</p>
              <ul>
                <li>See follow-ups that need attention</li>
                <li>Assign a staff owner and due date</li>
                <li>Record the outcome before closing a task</li>
              </ul>
            </article>
            <article className="audience-card patient-card">
              <p className="eyebrow">FOR PATIENTS</p>
              <h2>Simple ways to stay in touch.</h2>
              <p>The product is designed to make follow-ups easier to respond to and local care easier to discover.</p>
              <ul>
                <li>Reminder timing and language that suit the patient</li>
                <li>Reply to confirm, reschedule, or request a call</li>
                <li>Find nearby clinics through public profiles</li>
              </ul>
              <p className="planned-note">These patient-facing services are concepts for the demo—not live services.</p>
            </article>
          </div>
        </section>

        <section className="section discovery-section" id="clinic-discovery">
          <div className="container discovery-grid">
            <div>
              <p className="eyebrow">CLINIC DISCOVERY</p>
              <h2>Help nearby patients find a clinic.</h2>
              <p className="section-copy">
                DoctorPrime’s planned public profiles give small clinics a way to introduce their
                practice to people nearby. Clinic search in this hackathon demo uses sample listings.
              </p>
              <p className="planned-note">Live listings and doctor verification are not built.</p>
            </div>
            <div className="listing-preview" aria-label="Sample clinic listing preview">
              <p className="preview-label">WHAT A PUBLIC PROFILE COULD INCLUDE</p>
              <div className="profile-preview">
                <span className="listing-mark" aria-hidden="true">+</span>
                <span><strong>Clinic name and location</strong><small>Added by the clinic · Not verified in this demo</small></span>
              </div>
              <div className="profile-preview">
                <span className="listing-mark" aria-hidden="true">↗</span>
                <span><strong>Ways to get in touch</strong><small>Contact details and next steps</small></span>
              </div>
              <p className="listing-note">Public profiles and real clinic search are not connected yet.</p>
            </div>
          </div>
        </section>

        <section className="pilot-section">
          <div className="container pilot-inner">
            <div>
              <p className="eyebrow">BUILT FOR A SMALL-CLINIC PILOT</p>
              <h2>Start with the follow-up that usually gets missed.</h2>
              <p>The project pitch proposes a free 30-day pilot with a small group of clinics.</p>
            </div>
          </div>
        </section>

        <section className="limits-section" aria-labelledby="limits-title">
          <div className="container limits-inner">
            <h2 id="limits-title">Prototype and safety notes</h2>
            <p>
              DoctorPrime is not a medical device and does not provide medical advice. For urgent
              symptoms in India, contact emergency services on <strong>112</strong>. This demo uses
              synthetic data; real patient-data use needs legal review under India’s DPDP Act.
              WhatsApp reminders would require Meta-approved templates.
            </p>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <Link className="footer-brand" to="/">DoctorPrime</Link>
          <p>Hackathon project by Ganesh Tiwari, Rajarajan Kannan, Likith Reddy, and Omkar.</p>
        </div>
      </footer>
    </>
  );
}
