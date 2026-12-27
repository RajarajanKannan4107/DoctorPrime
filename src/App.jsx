import React, { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { ClinicDemoRoute, DashboardRoute, FollowUpsRoute, ForClinicsRoute, HomeRoute, LoginRoute, NewFollowUpRoute, NewPatientRoute, PatientImportRoute, PatientsRoute, ProfileRoute, TaskDetailRoute, WhatsAppRoute } from "./routes/PageRoutes.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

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
          <Route path="/whatsapp" element={<ProtectedRoute><WhatsAppRoute /></ProtectedRoute>} />
          <Route path="/for-clinics" element={<ForClinicsRoute />} />
          <Route path="/clinic-demo" element={<ClinicDemoRoute />} />
          <Route path="/dashboard" element={<ProtectedRoute><DashboardRoute /></ProtectedRoute>} />
          <Route path="/followups" element={<ProtectedRoute><FollowUpsRoute /></ProtectedRoute>} />
          <Route path="/patient/:id" element={<ProtectedRoute><TaskDetailRoute /></ProtectedRoute>} />
          <Route path="/new-followup" element={<ProtectedRoute><NewFollowUpRoute /></ProtectedRoute>} />
          <Route path="/patients" element={<ProtectedRoute><PatientsRoute /></ProtectedRoute>} />
          <Route path="/patients/new" element={<ProtectedRoute><NewPatientRoute /></ProtectedRoute>} />
          <Route path="/patients/import" element={<ProtectedRoute><PatientImportRoute /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><ProfileRoute /></ProtectedRoute>} />
          <Route path="/login.html" element={<Navigate to="/login" replace />} />
          <Route path="/dashboard.html" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
      <Toaster position="top-right" />
    </>
  );
}
