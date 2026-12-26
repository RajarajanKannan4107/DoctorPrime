import React, { useEffect, useRef, useState } from "react";
import { loadDoctors, loadSelectedDoctor, saveSelectedDoctor } from "../services/doctorStore.js";
import DoctorAvatar from "./DoctorAvatar.jsx";

export default function DoctorSwitcher({ onChange }) {
  const [doctorList, setDoctorList] = useState(loadDoctors);
  const [selected, setSelected] = useState(loadSelectedDoctor);
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") setOpen(false);
    }
    function handleExternalChange(event) {
      setDoctorList(loadDoctors());
      if (event.detail) setSelected(event.detail);
      else setSelected(loadSelectedDoctor());
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("dp:doctor-change", handleExternalChange);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("dp:doctor-change", handleExternalChange);
    };
  }, []);

  function selectDoctor(doctor) {
    const saved = saveSelectedDoctor(doctor.id);
    setSelected(saved);
    setOpen(false);
    onChange?.(saved);
  }

  return (
    <div className="doctor-switcher-wrap" ref={containerRef}>
      <button
        type="button"
        className={`workspace-switcher doctor-switcher-btn${open ? " is-open" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Active doctor: ${selected.name}. Click to switch doctor.`}
        onClick={() => setOpen((current) => !current)}
      >
        <DoctorAvatar doctor={selected} className="clinic-avatar" />
        <span className="workspace-copy">
          <strong>{selected.name}</strong>
          <small>{selected.specialty}</small>
        </span>
        <span className="workspace-chevron" aria-hidden="true">⌄</span>
      </button>

      {open && (
        <div className="doctor-switcher-menu" role="listbox" aria-label="Choose doctor">
          <p className="doctor-switcher-label">SWITCH DOCTOR</p>
          {doctorList.map((doctor) => {
            const isSelected = doctor.id === selected.id;
            return (
              <button
                key={doctor.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`doctor-switcher-option${isSelected ? " is-selected" : ""}`}
                onClick={() => selectDoctor(doctor)}
              >
                <DoctorAvatar doctor={doctor} className="doctor-switcher-avatar" />
                <span className="doctor-switcher-meta">
                  <strong>{doctor.name}</strong>
                  <small>{doctor.specialty}</small>
                </span>
                {isSelected && <span className="doctor-switcher-check" aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
