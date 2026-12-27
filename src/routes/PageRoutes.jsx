import React from "react";
import homeStyles from "../styles/home.css?inline";
import loginStyles from "../styles/login.css?inline";
import dashboardStyles from "../styles/dashboard.css?inline";
import whatsappStyles from "../styles/whatsapp.css?inline";
import patientsStyles from "../styles/patients.css?inline";
import patientImportStyles from "../styles/patient-import.css?inline";
import forClinicsStyles from "../styles/for-clinics.css?inline";
import clinicDemoStyles from "../styles/clinic-demo.css?inline";
import DoctorDashboard from "../pages/dashboard/DoctorDashboard.jsx";
import FollowUpsPage from "../pages/dashboard/FollowUpsPage.jsx";
import NewFollowUpPage from "../pages/dashboard/NewFollowUpPage.jsx";
import TaskDetailPage from "../pages/dashboard/TaskDetailPage.jsx";
import HomePage from "../pages/home/HomePage.jsx";
import LoginPage from "../pages/auth/LoginPage.jsx";
import PatientListPage from "../pages/patients/PatientListPage.jsx";
import PatientImportPage from "../pages/patients/PatientImportPage.jsx";
import NewPatientPage from "../pages/patients/NewPatientPage.jsx";
import ProfilePage from "../pages/profile/ProfilePage.jsx";
import WhatsAppPage from "../pages/whatsapp/WhatsAppPage.jsx";
import ForClinicsPage from "../pages/clinics/ForClinicsPage.jsx";
import ClinicDemoPage from "../pages/clinics/ClinicDemoPage.jsx";

function StyledPage({ styles, children }) {
  return (
    <>
      <style>{styles}</style>
      {children}
    </>
  );
}

export function HomeRoute() {
  return <StyledPage styles={homeStyles}><HomePage /></StyledPage>;
}
export function ForClinicsRoute() {
  return <StyledPage styles={`${homeStyles}\n${forClinicsStyles}`}><ForClinicsPage /></StyledPage>;
}
export function ClinicDemoRoute() {
  return <StyledPage styles={`${homeStyles}\n${clinicDemoStyles}`}><ClinicDemoPage /></StyledPage>;
}
export function LoginRoute() {
  return <StyledPage styles={loginStyles}><LoginPage /></StyledPage>;
}
export function DashboardRoute() {
  return <StyledPage styles={dashboardStyles}><DoctorDashboard /></StyledPage>;
}
export function FollowUpsRoute() {
  return <StyledPage styles={dashboardStyles}><FollowUpsPage /></StyledPage>;
}
export function WhatsAppRoute() {
  return <StyledPage styles={`${dashboardStyles}\n${whatsappStyles}`}><WhatsAppPage /></StyledPage>;
}
export function PatientsRoute() {
  return <StyledPage styles={`${dashboardStyles}\n${patientsStyles}`}><PatientListPage /></StyledPage>;
}
export function PatientImportRoute() {
  return <StyledPage styles={`${dashboardStyles}\n${patientsStyles}\n${patientImportStyles}`}><PatientImportPage /></StyledPage>;
}
export function TaskDetailRoute() {
  return <StyledPage styles={dashboardStyles}><TaskDetailPage /></StyledPage>;
}
export function NewFollowUpRoute() {
  return <StyledPage styles={dashboardStyles}><NewFollowUpPage /></StyledPage>;
}
export function NewPatientRoute() {
  return <StyledPage styles={dashboardStyles}><NewPatientPage /></StyledPage>;
}
export function ProfileRoute() {
  return <StyledPage styles={dashboardStyles}><ProfilePage /></StyledPage>;
}
