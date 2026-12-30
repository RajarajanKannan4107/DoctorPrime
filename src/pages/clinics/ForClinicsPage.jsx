import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BellRing, QrCode, ShieldCheck, UserPlus } from "lucide-react";
import brandMarkUrl from "../../assets/doctorprime-mark.png";

export default function ForClinicsPage() {
  return (
    <div className="dp-home">
      <header className="dp-home-header">
        <div className="dp-home-container dp-home-nav-inner">
          <Link className="dp-home-brand" to="/" aria-label="DoctorPrime home">
            <img className="dp-home-brand-mark" src={brandMarkUrl} alt="" width={36} height={36} />
            <span className="dp-home-brand-text">
              <strong>DoctorPrime</strong>
              <small>Clinic Follow-ups</small>
            </span>
          </Link>
          <nav className="dp-home-nav" aria-label="Primary navigation">
            <Link to="/">Home</Link>
            <Link className="is-active" to="/for-clinics">Workflow guide</Link>
            <Link to="/clinic-demo">Clinic demo</Link>
          </nav>
          <div className="dp-home-actions">
            <Link className="dp-home-signin" to="/login">Sign in</Link>
            <Link className="dp-home-btn dp-home-btn-soft dp-home-btn-sm" to="/clinic-demo">
              Try demo
            </Link>
          </div>
        </div>
      </header>

      <main className="for-clinics-page">
        <div className="dp-home-container">
          <section className="clinic-guide-hero">
            <span className="dp-home-eyebrow">SELF-SERVE CLINIC GUIDE</span>
            <h1>How Telegram reminders work in DoctorPrime</h1>
            <p>
              No simulated messages or manual middlemen: doctors and clinic staff generate a unique
              Telegram join link per patient, and status updates come directly from the database as
              patients interact with the clinic bot.
            </p>
            <Link className="dp-home-btn dp-home-btn-primary" to="/clinic-demo">
              <span>Open Telegram clinic demo</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </section>

          <section className="clinic-guide-grid" aria-label="Clinic workflow steps">
            <article className="content-card card-pad">
              <span className="dp-home-step-icon" aria-hidden="true"><UserPlus size={18} /></span>
              <h2>1. Add patient & consent</h2>
              <p>
                Staff enter the patient&apos;s name, mobile number, and reminder consent status. Right
                after saving, DoctorPrime offers the Telegram link popup.
              </p>
            </article>
            <article className="content-card card-pad">
              <span className="dp-home-step-icon" aria-hidden="true"><QrCode size={18} /></span>
              <h2>2. Share QR or link</h2>
              <p>
                Show the QR code at the reception desk, download it as an image, or copy the
                <code>t.me</code> link. Each link uses a secure expiring token that you can regenerate anytime.
              </p>
            </article>
            <article className="content-card card-pad">
              <span className="dp-home-step-icon" aria-hidden="true"><BellRing size={18} /></span>
              <h2>3. Track real status</h2>
              <p>
                Patients appear as <strong>Not joined</strong> until they tap Start in Telegram
                (<strong>Joined</strong>). If they send <code>/stop</code> or block the bot, status updates to{" "}
                <strong>Stopped</strong>.
              </p>
            </article>
            <article className="content-card card-pad">
              <span className="dp-home-step-icon" aria-hidden="true"><ShieldCheck size={18} /></span>
              <h2>4. Bot delivery & staff queue</h2>
              <p>
                Outbound reminders are sent by the clinic Telegram bot service. Unanswered check-ins
                or reschedule requests surface in the clinic Follow-ups queue for staff action.
              </p>
            </article>
          </section>
        </div>
      </main>
    </div>
  );
}
