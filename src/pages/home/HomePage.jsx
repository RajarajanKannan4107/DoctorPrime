import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BellRing, ExternalLink, QrCode, Send, Terminal, UserPlus } from "lucide-react";
import brandMarkUrl from "../../assets/doctorprime-mark.png";
import { getBotUsername } from "../../services/telegramService";

const STEPS = [
  {
    number: "01",
    icon: UserPlus,
    title: "Add patient",
    description: "Record the patient's name, mobile number, and reminder consent in one quick form.",
  },
  {
    number: "02",
    icon: QrCode,
    title: "Scan QR",
    description: "Open their Telegram link popup. The patient scans the QR code or opens the link and taps Start.",
  },
  {
    number: "03",
    icon: BellRing,
    title: "Get reminders",
    description: "Follow-up and medication reminders go to Telegram, while your clinic tracks live join and reply status.",
  },
];

export default function HomePage() {
  const botUsername = getBotUsername() || "doctorprime4107bot";
  const botUrl = `https://t.me/${botUsername}`;

  const botCommands = [
    {
      command: "/start <token>",
      summary: "Connects a patient to their clinic record using the one-time token from their QR code or join link.",
    },
    {
      command: "/stop",
      summary: "Pauses all clinic reminders immediately and updates the patient's status in DoctorPrime to Stopped.",
    },
  ];

  return (
    <div className="dp-home">
      <header className="dp-home-header">
        <div className="dp-home-container dp-home-nav-inner">
          <Link className="dp-home-brand" to="/" aria-label="DoctorPrime home">
            <img className="dp-home-brand-mark" src={brandMarkUrl} alt="" />
            <span className="dp-home-brand-text">
              <strong>DoctorPrime</strong>
              <small>Clinic Follow-ups</small>
            </span>
          </Link>
          <nav className="dp-home-nav" aria-label="Primary navigation">
            <a href="#how-it-works">How it works</a>
            <a href="#bot-commands">Telegram bot</a>
            <Link to="/for-clinics">Workflow guide</Link>
          </nav>
          <div className="dp-home-actions">
            <Link className="dp-home-signin" to="/login">Sign in</Link>
            <Link className="dp-home-btn dp-home-btn-soft dp-home-btn-sm" to="/clinic-demo">
              Clinic demo
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="dp-home-hero">
          <div className="dp-home-container dp-home-hero-grid">
            <div className="dp-home-hero-copy">
              <span className="dp-home-pill">
                <Send size={13} aria-hidden="true" />
                <span>Clinic follow-ups on Telegram · @{botUsername}</span>
              </span>
              <h1>Keep every patient follow-up moving.</h1>
              <p className="dp-home-lede">
                DoctorPrime gives small clinics one workspace to schedule follow-up visits, manage
                medication reminders, and connect patients to Telegram — without spreadsheets or
                manual chasing.
              </p>
              <div className="dp-home-cta-group">
                <Link className="dp-home-btn dp-home-btn-primary" to="/clinic-demo">
                  <span>Try the interactive demo</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <p className="dp-home-cta-note">
                  Self-guided clinic sandbox — add a test patient and scan a real{" "}
                  <code>@{botUsername}</code> QR code.{" "}
                  <Link to="/login">Already have a clinic account? Sign in</Link>
                </p>
              </div>
            </div>

            <aside className="dp-home-preview" aria-label="How patient onboarding looks">
              <div className="dp-home-preview-head">
                <div className="dp-home-preview-brand">
                  <img src={brandMarkUrl} alt="" />
                  <div>
                    <span className="dp-home-preview-eyebrow">PATIENT ONBOARDING</span>
                    <h2>From visit desk to Telegram in under a minute</h2>
                  </div>
                </div>
                <span className="dp-home-badge dp-home-badge-purple">3 states</span>
              </div>

              <div className="dp-home-preview-list">
                <div className="dp-home-preview-row">
                  <div>
                    <strong>1. Patient added</strong>
                    <small>Clinic generates a unique, expiring Telegram join token</small>
                  </div>
                  <span className="dp-home-badge dp-home-badge-amber">Not joined</span>
                </div>
                <div className="dp-home-preview-row">
                  <div>
                    <strong>2. Patient taps Start in @{botUsername}</strong>
                    <small>Bot verifies token and links their chat ID in the database</small>
                  </div>
                  <span className="dp-home-badge dp-home-badge-emerald">Joined</span>
                </div>
                <div className="dp-home-preview-row">
                  <div>
                    <strong>3. Patient sends /stop anytime</strong>
                    <small>Status updates immediately so automated reminders halt</small>
                  </div>
                  <span className="dp-home-badge dp-home-badge-rose">Stopped</span>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <section className="dp-home-steps-section" id="how-it-works">
          <div className="dp-home-container">
            <div className="dp-home-section-head">
              <span className="dp-home-eyebrow">HOW IT WORKS</span>
              <h2>Three steps from clinic desk to patient reminder</h2>
              <p>Built so any doctor or front-desk staff member can onboard patients without technical help.</p>
            </div>

            <div className="dp-home-steps-grid">
              {STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <article className="dp-home-step-card" key={step.number}>
                    <div className="dp-home-step-top">
                      <span className="dp-home-step-icon" aria-hidden="true">
                        <Icon size={18} />
                      </span>
                      <span className="dp-home-step-num">STEP {step.number}</span>
                    </div>
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="dp-home-bot-section" id="bot-commands">
          <div className="dp-home-container">
            <div className="dp-home-bot-card">
              <div className="dp-home-bot-head">
                <div>
                  <span className="dp-home-eyebrow">TELEGRAM BOT COMMANDS</span>
                  <h2>Connect using @{botUsername}</h2>
                  <p>
                    Patients open <strong>@{botUsername}</strong> by scanning their clinic QR code.
                    No manual typing is needed to link — the token is embedded in the link.
                  </p>
                </div>
                <a
                  className="dp-home-btn dp-home-btn-soft dp-home-btn-sm"
                  href={botUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Send size={14} aria-hidden="true" />
                  <span>Open @{botUsername}</span>
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              </div>

              <div className="dp-home-commands-grid">
                {botCommands.map((item) => (
                  <div className="dp-home-command-item" key={item.command}>
                    <div className="dp-home-command-code">
                      <Terminal size={14} aria-hidden="true" />
                      <code>{item.command}</code>
                    </div>
                    <p>{item.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="dp-home-footer">
        <div className="dp-home-container dp-home-footer-inner">
          <div className="dp-home-footer-brand">
            <img src={brandMarkUrl} alt="" />
            <div>
              <strong>DoctorPrime</strong>
              <p>
                Clinic follow-up and reminder workspace. Not a medical device; for urgent medical help
                in India, call 112.
              </p>
            </div>
          </div>
          <div className="dp-home-footer-links">
            <Link to="/clinic-demo">Interactive demo</Link>
            <Link to="/for-clinics">Workflow guide</Link>
            <Link to="/login">Clinic sign in</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
