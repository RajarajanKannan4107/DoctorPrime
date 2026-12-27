import React, { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { ClinicDemoRoute, DashboardRoute, FollowUpsRoute, ForClinicsRoute, HomeRoute, LoginRoute, NewFollowUpRoute, NewPatientRoute, PatientImportRoute, PatientsRoute, ProfileRoute, TaskDetailRoute, WhatsAppRoute } from "./routes/PageRoutes.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";

const pageTitles = {
  "/": "DoctorPrime — Follow-ups, followed through",
  "/login": "Sign in — DoctorPrime",
  "/whatsapp": "WhatsApp demo — DoctorPrime",
  "/for-clinics": "For clinics — DoctorPrime",
  "/clinic-demo": "Clinic demo — DoctorPrime",
  "/dashboard": "DoctorPrime — Clinic dashboard",
  "/followups": "Follow-ups — DoctorPrime",
  "/patients/import": "Import patients — DoctorPrime",
  "/patients/new": "New patient — DoctorPrime",
  "/new-followup": "New follow-up — DoctorPrime",
  "/patients": "Patients — DoctorPrime",
  "/profile": "Edit profile — DoctorPrime",
};

export default function App() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = pageTitles[pathname] || "DoctorPrime";
  }, [pathname]);

  return (
    <>
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/login" element={<LoginRoute />} />
          <Route path="/whatsapp" element={<WhatsAppRoute />} />
          <Route path="/for-clinics" element={<ForClinicsRoute />} />
          <Route path="/clinic-demo" element={<ClinicDemoRoute />} />
          <Route path="/dashboard" element={<DashboardRoute />} />
          <Route path="/followups" element={<FollowUpsRoute />} />
          <Route path="/patient/:id" element={<TaskDetailRoute />} />
          <Route path="/new-followup" element={<NewFollowUpRoute />} />
          <Route path="/patients" element={<PatientsRoute />} />
          <Route path="/patients/new" element={<NewPatientRoute />} />
          <Route path="/patients/import" element={<PatientImportRoute />} />
          <Route path="/profile" element={<ProfileRoute />} />
          <Route path="/login.html" element={<Navigate to="/login" replace />} />
          <Route path="/dashboard.html" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
      <Toaster position="top-right" />
    </>
  );
}
