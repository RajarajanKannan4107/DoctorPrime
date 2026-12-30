import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { requireSupabase } from "../lib/supabase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [role, setRole] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function resolveRole(nextSession) {
    if (!nextSession?.user) {
      setRole(null);
      setProfile(null);
      return;
    }

    if (nextSession.user.is_anonymous) {
      setRole("anonymous");
      setProfile(null);
      return;
    }

    const supabase = requireSupabase();
    const userId = nextSession.user.id;

    const { data: staff, error: staffError } = await supabase
      .from("staff")
      .select("id, full_name, doctor_id")
      .eq("id", userId)
      .maybeSingle();

    if (staffError) throw staffError;

    if (staff) {
      setRole("staff");
      setProfile(staff);
      return;
    }

    const { data: doctor, error: doctorError } = await supabase
      .from("doctors")
      .select("id, full_name, clinic_name, breakfast_time, lunch_time, dinner_time")
      .eq("id", userId)
      .maybeSingle();

    if (doctorError) throw doctorError;

    if (doctor) {
      setRole("doctor");
      setProfile(doctor);
      return;
    }

    setRole("unregistered");
    setProfile(null);
  }

  async function refreshRole() {
    setLoading(true);
    setError("");
    try {
      await resolveRole(session);
    } catch (err) {
      setError(err.message || "Unable to resolve your clinic role.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const supabase = requireSupabase();
    let active = true;

    supabase.auth.getSession().then(async ({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) {
        setError(sessionError.message);
        setLoading(false);
        return;
      }
      setSession(data.session);
      try {
        await resolveRole(data.session);
      } catch (err) {
        setError(err.message || "Unable to resolve your clinic role.");
      } finally {
        if (active) setLoading(false);
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === "SIGNED_OUT" || event === "SIGNED_IN" || event === "INITIAL_SESSION") setLoading(true);
      setError("");
      resolveRole(nextSession)
        .catch((err) => setError(err.message || "Unable to resolve your clinic role."))
        .finally(() => {
          if (event === "SIGNED_OUT" || event === "SIGNED_IN" || event === "INITIAL_SESSION") setLoading(false);
        });
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  async function signInWithEmailPassword(email, password) {
    setError("");
    const supabase = requireSupabase();
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (signInError) setError(signInError.message);
    return data;
  }

  async function signUpWithEmailPassword(email, password) {
    setError("");
    const supabase = requireSupabase();
    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
    });
    if (signUpError) throw signUpError;
    return data;
  }

  async function createDoctorProfile(fullName, clinicName) {
    const supabase = requireSupabase();
    if (!session?.user || session.user.is_anonymous) {
      throw new Error("Please sign in with your clinic email account first.");
    }

    const { data: staff } = await supabase
      .from("staff")
      .select("id")
      .eq("id", session.user.id)
      .maybeSingle();
    if (staff) throw new Error("This account is registered as staff.");

    const { data: doctor, error } = await supabase
      .from("doctors")
      .insert({
        id: session.user.id,
        full_name: fullName,
        clinic_name: clinicName,
      })
      .select("id, full_name, clinic_name, breakfast_time, lunch_time, dinner_time")
      .single();

    if (error) throw error;
    setRole("doctor");
    setProfile(doctor);
  }

  async function updateClinicProfile(updates) {
    const supabase = requireSupabase();
    if (!session?.user) throw new Error("You must be signed in.");
    if (role === "doctor") {
      const { data, error } = await supabase
        .from("doctors")
        .update(updates)
        .eq("id", session.user.id)
        .select("id, full_name, clinic_name, breakfast_time, lunch_time, dinner_time")
        .single();
      if (error) throw error;
      setProfile(data);
      return data;
    }
    if (role === "staff") {
      const { data, error } = await supabase
        .from("staff")
        .update({ full_name: updates.full_name })
        .eq("id", session.user.id)
        .select("id, full_name, doctor_id")
        .single();
      if (error) throw error;
      setProfile(data);
      return data;
    }
    throw new Error("Unable to update profile for this role.");
  }

  async function signOut() {
    const supabase = requireSupabase();
    await supabase.auth.signOut();
  }

  const value = useMemo(() => ({
    session,
    user: session?.user || null,
    role,
    profile,
    loading,
    error,
    signInWithEmailPassword,
    signUpWithEmailPassword,
    createDoctorProfile,
    updateClinicProfile,
    refreshRole,
    signOut,
  }), [session, role, profile, loading, error]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
