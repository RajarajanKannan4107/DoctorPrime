import React, { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { DashboardRoute, HomeRoute, LoginRoute, WhatsAppRoute } from "./routes/PageRoutes.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";

const pageTitles = {
  "/": "DoctorPrime — Follow-ups, followed through",
  "/login": "Sign in — DoctorPrime",
  "/whatsapp": "WhatsApp demo — DoctorPrime",
  "/dashboard": "DoctorPrime — Clinic dashboard",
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
          <Route path="/dashboard" element={<DashboardRoute />} />
          <Route path="/login.html" element={<Navigate to="/login" replace />} />
          <Route path="/dashboard.html" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
      <Toaster position="top-right" />
    </>
  );
}
