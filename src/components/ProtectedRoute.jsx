import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { session, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="dp-auth-loading" role="status" aria-live="polite">
        <span className="dp-auth-spinner" aria-hidden="true" />
        <p>Loading your clinic workspace…</p>
      </div>
    );
  }
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role === "unregistered") return <Navigate to="/login" replace />;
  if (role !== "doctor" && role !== "staff") return <Navigate to="/login" replace />;

  return children;
}
