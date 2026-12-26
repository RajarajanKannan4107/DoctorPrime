import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import logoUrl from "../../../assets/doctorprime-logo.png";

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

function HeroIllustration() {
  return (
    <svg className="hero-illustration" viewBox="0 0 1120 220" fill="none" aria-hidden="true">
      <path d="M0 174c136-53 238-37 352-11 120 27 214 4 329-22 152-34 282-26 439 13v66H0v-46Z" fill="#1255A8" opacity=".55" />
      <path d="M0 190c181-49 302-13 445-5 184 11 315-53 675-5" stroke="#69B9F1" strokeOpacity=".55" strokeWidth="2" />
      <path d="M198 123 272 78l74 45v61H198v-61Z" fill="#F8FBFF" />
      <path d="M184 124 272 69l89 55" stroke="#B9E4FF" strokeLinecap="round" strokeLinejoin="round" strokeWidth="7" />
      <path d="M215 132h37v52h-37zM272 131h48v31h-48z" fill="#DCEEFF" />
      <path d="M282 91h-20v21h20V91Z" fill="#1B72C8" />
      <path d="M268 101h8m-4-4v8" stroke="white" strokeLinecap="round" strokeWidth="2" />
      <rect x="478" y="87" width="182" height="105" rx="12" fill="#F8FBFF" />
      <path d="M503 113h82M503 132h112M503 151h90" stroke="#B8CDE0" strokeLinecap="round" strokeWidth="7" />
      <circle cx="633" cy="112" r="13" fill="#D8F3E7" />
      <path d="m627 112 4 4 8-9" stroke="#218260" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />
      <path d="M715 114c0-21 18-38 40-38h126c22 0 40 17 40 38v14c0 21-18 38-40 38h-78l-34 24 8-24c-35-2-62-19-62-52Z" fill="#E7F4FF" />
      <path d="M756 111h122M756 130h82" stroke="#8DB7DC" strokeLinecap="round" strokeWidth="8" />
      <circle cx="1054" cy="85" r="28" fill="#FFD776" opacity=".95" />
      <path d="M1016 179c14-25 34-37 60-37s47 12 60 37" stroke="#D7EDFF" strokeLinecap="round" strokeWidth="7" />
    </svg>
  );
}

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
            <a href="#how-it-works">Follow-ups</a>
            <a href="#for-clinics">For clinics</a>
          </nav>
          <div className="header-actions">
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
              <p className="hero-note">Sample clinic search · Synthetic listings only · Doctors are not verified</p>
            </div>
            <HeroIllustration />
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
            <ol className="process-grid">
              {processSteps.map(([title, description], index) => (
                <li key={title}><span>{String(index + 1).padStart(2, "0")}</span><h3>{title}</h3><p>{description}</p></li>
              ))}
            </ol>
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
