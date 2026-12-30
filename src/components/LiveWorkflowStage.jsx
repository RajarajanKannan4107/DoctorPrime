import React, { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  BellRing,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  Lock,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Send,
  UserPlus,
} from "lucide-react";
import { getBotUsername } from "../services/telegramService";

const STEP_DURATION_S = 4.0;

const WORKFLOW_STEPS = [
  {
    id: "add-patient",
    number: "01",
    label: "ADD PATIENT",
    title: "Register patient",
    icon: UserPlus,
    accent: "amber",
    route: "app.doctorprime /patients/new",
    caption: "Front desk enters name, mobile number, and reminder consent in seconds.",
    tilt: { rx: 3.5, ry: -5.5 },
  },
  {
    id: "scan-qr",
    number: "02",
    label: "SCAN QR",
    title: "Telegram QR join",
    icon: QrCode,
    accent: "purple",
    route: "app.doctorprime /patients",
    caption: "Patient scans the clinic QR code and taps Start; status flips to Joined live.",
    tilt: { rx: 2.5, ry: 5.0 },
  },
  {
    id: "reminders",
    number: "03",
    label: "REMINDERS",
    title: "Automated check-ins",
    icon: BellRing,
    accent: "emerald",
    route: "t.me/doctorprime4107bot",
    caption: "Meal-linked medication and visit reminders deliver directly on Telegram.",
    tilt: { rx: 3.5, ry: -4.0 },
  },
  {
    id: "reschedules",
    number: "04",
    label: "RESCHEDULES",
    title: "Confirm or decline",
    icon: CalendarClock,
    accent: "purple",
    route: "app.doctorprime /dashboard?view=reschedules",
    caption: "Patients request a new slot on Telegram; doctors confirm or decline with one reply.",
    tilt: { rx: 2.0, ry: 4.5 },
  },
  {
    id: "reports",
    number: "05",
    label: "REPORT EDITOR",
    title: "Template to PDF",
    icon: FileText,
    accent: "emerald",
    route: "app.doctorprime /dashboard?view=reports",
    caption: "Ready-made clinical templates generate signed PDFs and notify the patient.",
    tilt: { rx: 2.5, ry: -3.5 },
  },
  {
    id: "overview",
    number: "06",
    label: "CLINIC OVERVIEW",
    title: "Live recovery queue",
    icon: LayoutDashboard,
    accent: "purple",
    route: "app.doctorprime /dashboard",
    caption: "Every follow-up, reschedule, and report stays synced in one calm workspace.",
    tilt: { rx: 1.5, ry: 0 },
  },
];

const TOTAL_DURATION_S = WORKFLOW_STEPS.length * STEP_DURATION_S;
const KEY_ROWS = [14, 14, 13, 12, 10];

export default function LiveWorkflowStage() {
  const botUsername = getBotUsername() || "doctorprime4107bot";
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    return false;
  });

  const rafRef = useRef(null);
  const lastFrameRef = useRef(null);

  useEffect(() => {
    if (paused) {
      lastFrameRef.current = null;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return undefined;
    }

    const tick = (now) => {
      if (lastFrameRef.current !== null) {
        const dt = Math.min((now - lastFrameRef.current) / 1000, 0.1);
        setElapsed((prev) => (prev + dt) % TOTAL_DURATION_S);
      }
      lastFrameRef.current = now;
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = null;
    };
  }, [paused]);

  const activeIndex = Math.min(
    WORKFLOW_STEPS.length - 1,
    Math.floor(elapsed / STEP_DURATION_S)
  );
  const stepTime = elapsed - activeIndex * STEP_DURATION_S;
  const totalProgressPct = (elapsed / TOTAL_DURATION_S) * 100;
  const activeStep = WORKFLOW_STEPS[activeIndex];

  const qrValue = useMemo(
    () => `https://t.me/${botUsername}?start=sample9f4a81c2`,
    [botUsername]
  );

  function jumpToStep(index) {
    const safeIdx = ((index % WORKFLOW_STEPS.length) + WORKFLOW_STEPS.length) % WORKFLOW_STEPS.length;
    setElapsed(safeIdx * STEP_DURATION_S + 0.05);
  }

  function handleReplay() {
    setElapsed(0);
    setPaused(false);
  }

  function handleTabKeyDown(event, index) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      jumpToStep(index + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      jumpToStep(index - 1);
    }
  }

  // Smooth continuous 3D camera sway around the active step angle
  const swayY = Math.sin(elapsed * 0.7) * 1.4;
  const swayX = Math.cos(elapsed * 0.55) * 0.7;
  const laptopStyle = {
    transform: `rotateX(${(activeStep.tilt.rx + swayX).toFixed(2)}deg) rotateY(${(activeStep.tilt.ry + swayY).toFixed(2)}deg)`,
  };

  // Per-step animation milestones (within 0..4.0s local window)
  const step1TypedChars = Math.min(14, Math.floor(stepTime * 10));
  const step1Name = "Sample Patient".slice(0, Math.max(1, step1TypedChars));
  const step1Saved = stepTime >= 2.2;

  const step2Scanning = stepTime >= 0.7 && stepTime < 2.05;
  const step2Joined = stepTime >= 2.05;

  const step3Replied = stepTime >= 2.0;

  const step4Clicked = stepTime >= 1.9;
  const step4Sent = stepTime >= 2.35;

  const step5RowsVisible = stepTime >= 2.4 ? 3 : stepTime >= 1.65 ? 2 : stepTime >= 0.9 ? 1 : 0;
  const step5Saved = stepTime >= 2.85;

  const step6Done = stepTime >= 1.8;

  return (
    <section className="dp-live-demo-section" id="how-it-works" aria-label="Interactive product walkthrough">
      <div className="dp-home-container">
        <div className="dp-live-demo-topbar">
          <div className="dp-live-demo-heading">
            <span className="dp-live-badge">
              <span>INTERACTIVE PREVIEW</span>
            </span>
            <h2>How It Works</h2>
          </div>

          <div className="dp-live-demo-controls">
            <button
              type="button"
              className="dp-ctrl-btn"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? "Play interactive walkthrough" : "Pause interactive walkthrough"}
              aria-pressed={paused}
            >
              {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
              <span>{paused ? "Play" : "Pause"}</span>
            </button>
            <button
              type="button"
              className="dp-ctrl-btn"
              onClick={handleReplay}
              aria-label="Replay walkthrough from step 1"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Replay</span>
            </button>
          </div>
        </div>

        <div className="dp-step-pills-row" role="tablist" aria-label="Workflow steps">
          {WORKFLOW_STEPS.map((step, index) => {
            const Icon = step.icon;
            const isActive = index === activeIndex;
            const isCompleted = index < activeIndex;
            return (
              <button
                key={step.id}
                id={`tab-${step.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls="dp-stage-panel"
                className={`dp-step-pill-card${isActive ? " is-active" : ""}${isCompleted ? " is-done" : ""}`}
                onClick={() => jumpToStep(index)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                <span className="dp-step-pill-icon" aria-hidden="true">
                  <Icon size={16} />
                </span>
                <span className="dp-step-pill-meta">
                  <small>{step.number}</small>
                  <strong>{step.label}</strong>
                </span>
              </button>
            );
          })}
        </div>

        <div
          id="dp-stage-panel"
          role="tabpanel"
          aria-labelledby={`tab-${activeStep.id}`}
          className="dp-stage-frame"
        >
          <div className="dp-stage-hud-top">
            <span className="dp-stage-status-chip">
              <span className={`dp-stage-dot is-${activeStep.accent}`} aria-hidden="true" />
              <strong>{activeStep.label}</strong>
              <span className="dp-stage-timer">
                {elapsed.toFixed(1)}s / {TOTAL_DURATION_S.toFixed(0)}s
              </span>
            </span>

            <span className="dp-stage-caption">{activeStep.caption}</span>
          </div>

          {/* 3D Perspective Laptop Stage */}
          <div className="dp-stage-canvas dp-laptop-stage">
            <div className="dp-laptop-rig" style={laptopStyle}>
              {/* 16:10 Aluminum Display Lid */}
              <div className="dp-laptop-lid">
                <div className="dp-laptop-bezel">
                  <div className="dp-laptop-camera" aria-hidden="true">
                    <span className="dp-laptop-lens" />
                  </div>

                  {/* Screen viewport */}
                  <div className="dp-laptop-screen">
                    <div className="dp-laptop-browser-bar">
                      <div className="dp-browser-dots" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </div>
                      <div className="dp-browser-url">
                        <Lock size={10} aria-hidden="true" />
                        <span>{activeStep.route}</span>
                      </div>
                      <span className="dp-browser-clinic">Demo Clinic</span>
                    </div>

                    <div className="dp-laptop-viewport" key={activeStep.id}>
                      {activeIndex === 0 && (
                        <div className="dp-scene-card dp-scene-enter">
                          <div className="dp-scene-card-head">
                            <div className="dp-scene-icon-badge" aria-hidden="true"><UserPlus size={17} /></div>
                            <div>
                              <strong>Register new patient</strong>
                              <small>Clinic reception · Instant Telegram token</small>
                            </div>
                            <span className={`dp-home-badge ${step1Saved ? "dp-home-badge-emerald" : "dp-home-badge-amber"}`}>
                              {step1Saved ? "Patient saved" : "Drafting"}
                            </span>
                          </div>
                          <div className="dp-scene-form-grid">
                            <div className="dp-scene-field">
                              <span>Full name</span>
                              <div className="dp-scene-input">
                                {step1Name}
                                {!step1Saved && <span className="dp-caret" aria-hidden="true" />}
                              </div>
                            </div>
                            <div className="dp-scene-field">
                              <span>Mobile number</span>
                              <div className="dp-scene-input">+91 90000 00000</div>
                            </div>
                          </div>
                          <div className={`dp-scene-consent-row${stepTime >= 1.4 ? " is-checked" : ""}`}>
                            <span className="dp-scene-checkbox" aria-hidden="true">
                              {stepTime >= 1.4 && <Check size={12} />}
                            </span>
                            <span>Telegram reminder consent granted</span>
                          </div>
                          <div className="dp-scene-card-foot">
                            <span className="dp-scene-muted">32-char secure token · 7-day expiry</span>
                            <span className={`dp-scene-btn${step1Saved ? " is-done" : ""}`}>
                              {step1Saved ? "QR Ready" : "Save patient"}
                            </span>
                          </div>
                        </div>
                      )}

                      {activeIndex === 1 && (
                        <div className="dp-scene-card dp-scene-qr-card dp-scene-enter">
                          <div className="dp-scene-card-head">
                            <div className="dp-scene-icon-badge" aria-hidden="true"><Send size={16} /></div>
                            <div>
                              <strong>Telegram link · Sample Patient</strong>
                              <small>@{botUsername}</small>
                            </div>
                            <span className={`dp-home-badge ${step2Joined ? "dp-home-badge-emerald" : "dp-home-badge-amber"}`}>
                              {step2Joined ? "Joined" : "Not joined"}
                            </span>
                          </div>
                          <div className="dp-scene-qr-body">
                            <div className="dp-scene-qr-box">
                              <QRCodeCanvas
                                value={qrValue}
                                size={118}
                                level="M"
                                bgColor="#ffffff"
                                fgColor="#151329"
                              />
                              {step2Scanning && (
                                <div
                                  className="dp-scene-scan-beam"
                                  style={{ top: `${10 + ((stepTime - 0.7) / 1.35) * 100}px` }}
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <div className="dp-scene-qr-info">
                              <div className="dp-scene-mini-row">
                                <span>Connection</span>
                                <strong className={step2Joined ? "is-emerald" : "is-amber"}>
                                  {step2Joined ? "Connected (@sample_patient)" : "Waiting for /start"}
                                </strong>
                              </div>
                              <div className="dp-scene-mini-row">
                                <span>Deep link</span>
                                <code>t.me/{botUsername}?start=sample9f4a…</code>
                              </div>
                              <div className="dp-scene-mini-row">
                                <span>Opt-out</span>
                                <strong>Patient can send /stop anytime</strong>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {activeIndex === 2 && (
                        <div className="dp-scene-card dp-scene-enter">
                          <div className="dp-scene-card-head">
                            <div className="dp-scene-icon-badge" aria-hidden="true"><BellRing size={16} /></div>
                            <div>
                              <strong>Telegram Care Check-in</strong>
                              <small>Sample Patient · Breakfast slot</small>
                            </div>
                            <span className={`dp-home-badge ${step3Replied ? "dp-home-badge-emerald" : "dp-home-badge-purple"}`}>
                              {step3Replied ? "Reply: Taken" : "Delivered"}
                            </span>
                          </div>
                          <div className="dp-scene-chat-bubble">
                            <strong>@{botUsername}</strong>
                            <p>Good morning! Reminder: take your morning prescribed dose after breakfast.</p>
                          </div>
                          <div className="dp-scene-chat-actions">
                            <span className={`dp-scene-tg-btn${step3Replied ? " is-selected" : ""}`}>
                              <Check size={13} aria-hidden="true" />
                              <span>Taken</span>
                            </span>
                            <span className="dp-scene-tg-btn">Need help</span>
                          </div>
                          {step3Replied && (
                            <div className="dp-scene-sync-toast">
                              <Check size={14} aria-hidden="true" />
                              <span>Updated live in DoctorPrime Reminder History</span>
                            </div>
                          )}
                        </div>
                      )}

                      {activeIndex === 3 && (
                        <div className="dp-scene-card dp-scene-enter">
                          <div className="dp-scene-card-head">
                            <div className="dp-scene-icon-badge" aria-hidden="true"><CalendarClock size={16} /></div>
                            <div>
                              <strong>Review reschedule request</strong>
                              <small>Sample Patient · Telegram: Joined</small>
                            </div>
                            <span className={`dp-home-badge ${step4Sent ? "dp-home-badge-emerald" : "dp-home-badge-amber"}`}>
                              {step4Sent ? "Confirmed · Sent" : "Pending"}
                            </span>
                          </div>
                          <div className="dp-scene-req-box">
                            <small>PATIENT REQUEST (VIA TELEGRAM)</small>
                            <strong>&ldquo;Can we move to Friday 5:00 PM?&rdquo;</strong>
                            <span>Confirmed reply: &ldquo;Your visit is confirmed for Friday at 5:00 PM.&rdquo;</span>
                          </div>
                          <div className="dp-scene-card-foot">
                            <span className="dp-scene-btn-danger">Decline</span>
                            <span className={`dp-scene-btn${step4Clicked ? " is-pressed" : ""}${step4Sent ? " is-done" : ""}`}>
                              {step4Sent ? "Confirmation queued" : "Confirm & send message"}
                            </span>
                          </div>
                        </div>
                      )}

                      {activeIndex === 4 && (
                        <div className="dp-scene-report-wrap dp-scene-enter">
                          <div className="dp-scene-tpl-bar">
                            <span className="dp-scene-tpl-pill">Consultation</span>
                            <span className="dp-scene-tpl-pill is-selected">Lab &amp; Blood Panel</span>
                            <span className="dp-scene-tpl-pill">Diabetes Review</span>
                          </div>
                          <div className="dp-scene-report-grid">
                            <div className="dp-scene-card" style={{ padding: "12px 14px", gap: 7 }}>
                              <div className="dp-scene-mini-head">
                                <strong>Lab Parameters</strong>
                                <span className="dp-home-badge dp-home-badge-purple">Editor</span>
                              </div>
                              <div className={`dp-scene-lab-line${step5RowsVisible >= 1 ? " is-visible" : ""}`}>
                                <span>Hemoglobin (Hb)</span>
                                <strong>13.8 g/dL</strong>
                                <em className="is-emerald">Normal</em>
                              </div>
                              <div className={`dp-scene-lab-line${step5RowsVisible >= 2 ? " is-visible" : ""}`}>
                                <span>Fasting Glucose</span>
                                <strong>94 mg/dL</strong>
                                <em className="is-emerald">Normal</em>
                              </div>
                              <div className={`dp-scene-lab-line${step5RowsVisible >= 3 ? " is-visible" : ""}`}>
                                <span>HbA1c</span>
                                <strong>6.1 %</strong>
                                <em className="is-amber">Borderline</em>
                              </div>
                            </div>
                            <div className="dp-scene-card dp-scene-paper-mini">
                              <div className="dp-scene-paper-top">
                                <strong>Demo Clinic</strong>
                                <span className={`dp-home-badge ${step5Saved ? "dp-home-badge-emerald" : "dp-home-badge-purple"}`}>
                                  {step5Saved ? "PDF Saved" : "Live Preview"}
                                </span>
                              </div>
                              <div className="dp-scene-paper-title">Comprehensive Blood Panel</div>
                              <small>Patient: Sample Patient · Signed PDF</small>
                              <div className="dp-scene-paper-bars" aria-hidden="true">
                                <span style={{ width: "92%" }} />
                                <span style={{ width: "78%" }} />
                                <span style={{ width: "64%" }} />
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {activeIndex === 5 && (
                        <div className="dp-scene-overview-wrap dp-scene-enter">
                          <div className="dp-scene-metrics-grid">
                            <div className="dp-scene-metric">
                              <span>Telegram onboarding</span>
                              <strong>{step6Done ? "Joined" : "Syncing"}</strong>
                              <small className="is-emerald">Live status updated</small>
                            </div>
                            <div className="dp-scene-metric">
                              <span>Reschedule queue</span>
                              <strong>{step6Done ? "Handled" : "1 pending"}</strong>
                              <small className="is-purple">Confirm or decline sent</small>
                            </div>
                            <div className="dp-scene-metric">
                              <span>Clinical reports</span>
                              <strong>{step6Done ? "PDF saved" : "Drafting"}</strong>
                              <small className="is-emerald">Template to patient record</small>
                            </div>
                            <div className="dp-scene-metric">
                              <span>Follow-up status</span>
                              <strong>Caught up</strong>
                              <small className="is-emerald">No spreadsheets needed</small>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Hinge + 3D Keyboard Deck */}
              <div className="dp-laptop-hinge" aria-hidden="true" />
              <div className="dp-laptop-base-wrap" aria-hidden="true">
                <div className="dp-laptop-base">
                  <div className="dp-laptop-keyboard">
                    {KEY_ROWS.map((keyCount, rowIdx) => (
                      <div className="dp-key-row" key={rowIdx}>
                        {Array.from({ length: keyCount }).map((_, kIdx) => (
                          <span
                            key={kIdx}
                            className={`dp-key${rowIdx === 4 && kIdx === 4 ? " is-spacebar" : ""}`}
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                  <div className="dp-laptop-trackpad" />
                  <div className="dp-laptop-front-edge">
                    <span className="dp-laptop-notch" />
                  </div>
                </div>
              </div>
              <div className="dp-laptop-shadow" aria-hidden="true" />
            </div>
          </div>

          <div className="dp-stage-hud-bottom">
            <div className="dp-stage-nav-bar">
              <div className="dp-stage-nav-steps">
                {WORKFLOW_STEPS.map((step, idx) => (
                  <button
                    key={step.id}
                    type="button"
                    className={`dp-stage-nav-item${idx === activeIndex ? " is-active" : ""}`}
                    onClick={() => jumpToStep(idx)}
                  >
                    <span>[{idx + 1}]</span> {step.label}
                  </button>
                ))}
              </div>
              <div className="dp-stage-nav-arrows">
                <button
                  type="button"
                  className="dp-stage-arrow-btn"
                  onClick={() => jumpToStep(activeIndex - 1)}
                  aria-label="Previous step"
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                  <span>PREV</span>
                </button>
                <button
                  type="button"
                  className="dp-stage-arrow-btn is-primary"
                  onClick={() => jumpToStep(activeIndex + 1)}
                  aria-label="Next step"
                >
                  <span>NEXT</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="dp-stage-progress-track" aria-hidden="true">
            <div
              className="dp-stage-progress-fill"
              style={{ width: `${Math.max(2, totalProgressPct)}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
