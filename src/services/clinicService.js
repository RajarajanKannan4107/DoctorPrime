import { requireSupabase } from "../lib/supabase";

export function getClinicDoctorId(profile, role) {
  return role === "staff" ? profile?.doctor_id : profile?.id;
}

export async function loadClinicData(doctorId) {
  const supabase = requireSupabase();
  const [
    patients,
    tasks,
    reminders,
    reschedules,
    appointments,
    followUps,
    reports,
    medicationSchedules,
  ] = await Promise.all([
    supabase.from("patients").select("*").eq("doctor_id", doctorId).order("created_at", { ascending: false }),
    supabase.from("tasks").select("*").eq("doctor_id", doctorId).order("created_at", { ascending: false }),
    supabase.from("reminders").select("*").eq("doctor_id", doctorId).order("scheduled_at", { ascending: false }),
    supabase.from("reschedule_requests").select("*").eq("doctor_id", doctorId).order("created_at", { ascending: false }),
    supabase.from("appointments").select("*").eq("doctor_id", doctorId).order("scheduled_at", { ascending: true }),
    supabase.from("follow_ups").select("*").eq("doctor_id", doctorId).order("due_date", { ascending: true }),
    supabase.from("reports").select("*").eq("doctor_id", doctorId).order("created_at", { ascending: false }),
    supabase.from("medication_schedules").select("*").eq("doctor_id", doctorId).order("start_date", { ascending: false }),
  ]);

  const result = { patients, tasks, reminders, reschedules, appointments, followUps, reports, medicationSchedules };
  for (const [name, response] of Object.entries(result)) {
    if (response.error) throw new Error(`${name}: ${response.error.message}`);
  }
  return Object.fromEntries(Object.entries(result).map(([name, response]) => [name, response.data || []]));
}

export async function createAppointment({ doctorId, doctorName, patientId, scheduledAt, notes }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("appointments")
    .insert({
      doctor_id: doctorId,
      doctor_name: doctorName,
      patient_id: patientId,
      scheduled_at: scheduledAt,
      notes: notes || null,
      status: "scheduled",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateTask(taskId, updates) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("tasks")
    .update(updates)
    .eq("id", taskId)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function resolveTask(taskId, resolutionNotes) {
  return updateTask(taskId, {
    status: "resolved",
    resolution_notes: resolutionNotes || null,
    resolved_at: new Date().toISOString(),
  });
}

export async function setTaskInProgress(taskId) {
  return updateTask(taskId, { status: "in_progress" });
}

export async function decideReschedule(requestId, approve, newTime = null) {
  const supabase = requireSupabase();
  const payload = {
    p_id: requestId,
    p_approve: approve,
  };
  if (approve && newTime) {
    payload.p_new_time = newTime;
  }
  const { error } = await supabase.rpc("decide_reschedule", payload);
  if (error) throw error;
}

export async function rescheduleAppointment({ appointmentId, scheduledAt, notes }) {
  const supabase = requireSupabase();
  const updates = {
    scheduled_at: scheduledAt,
    status: "scheduled",
    updated_at: new Date().toISOString(),
  };
  if (notes !== undefined) {
    updates.notes = notes || null;
  }
  const { data, error } = await supabase
    .from("appointments")
    .update(updates)
    .eq("id", appointmentId)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateAppointmentStatus(appointmentId, status) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("appointments")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", appointmentId)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function uploadReport({ doctorId, patientId, file, title, reportDate }) {
  const supabase = requireSupabase();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${doctorId}/${patientId}/${Date.now()}-${safeName}`;
  const { error: uploadError } = await supabase.storage
    .from("reports")
    .upload(storagePath, file, { upsert: false });
  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from("reports")
    .insert({
      doctor_id: doctorId,
      patient_id: patientId,
      title,
      report_date: reportDate,
      storage_path: storagePath,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function getReportSignedUrl(storagePath) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.storage
    .from("reports")
    .createSignedUrl(storagePath, 300);
  if (error) throw error;
  return data.signedUrl;
}

export function subscribeClinicUpdates(doctorId, onChange) {
  const supabase = requireSupabase();
  const channel = supabase
    .channel(`doctorprime:${doctorId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "reminders" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "reschedule_requests" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "follow_ups" }, onChange)
    .subscribe();

  return () => supabase.removeChannel(channel);
}

export function subscribePatientUpdates(patientId, onChange) {
  const supabase = requireSupabase();
  const channel = supabase
    .channel(`doctorprime:patient:${patientId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "follow_ups", filter: `patient_id=eq.${patientId}` },
      onChange
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "reminders", filter: `patient_id=eq.${patientId}` },
      onChange
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "patients", filter: `id=eq.${patientId}` },
      onChange
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "reschedule_requests", filter: `patient_id=eq.${patientId}` },
      onChange
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "appointments", filter: `patient_id=eq.${patientId}` },
      onChange
    )
    .subscribe();

  return () => supabase.removeChannel(channel);
}

export async function createFollowUp({ doctorId, patientId, dueDate, reason }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("follow_ups")
    .insert({
      doctor_id: doctorId,
      patient_id: patientId,
      due_date: dueDate,
      reason,
      status: "pending",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateFollowUp(followUpId, { dueDate, reason }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("follow_ups")
    .update({
      due_date: dueDate,
      reason,
    })
    .eq("id", followUpId)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function updateFollowUpStatus(followUpId, status) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("follow_ups")
    .update({ status })
    .eq("id", followUpId)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function loadPatientRecord(patientId, doctorId) {
  const supabase = requireSupabase();
  const [
    patient,
    appointments,
    rescheduleRequests,
    followUps,
    reminders,
    medicationSchedules,
    scans,
    reports,
  ] = await Promise.all([
    supabase.from("patients").select("*").eq("id", patientId).eq("doctor_id", doctorId).single(),
    supabase.from("appointments").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("scheduled_at", { ascending: false }),
    supabase.from("reschedule_requests").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("created_at", { ascending: false }),
    supabase.from("follow_ups").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("due_date", { ascending: false }),
    supabase.from("reminders").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("created_at", { ascending: false }),
    supabase.from("medication_schedules").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("start_date", { ascending: false }),
    supabase.from("scans").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("created_at", { ascending: false }),
    supabase.from("reports").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("created_at", { ascending: false }),
  ]);

  const responses = { patient, appointments, rescheduleRequests, followUps, reminders, medicationSchedules, scans, reports };
  for (const [name, response] of Object.entries(responses)) {
    if (response.error) throw new Error(`${name}: ${response.error.message}`);
  }

  return {
    patient: patient.data,
    appointments: appointments.data || [],
    rescheduleRequests: rescheduleRequests.data || [],
    followUps: followUps.data || [],
    reminders: reminders.data || [],
    medicationSchedules: medicationSchedules.data || [],
    scans: scans.data || [],
    reports: reports.data || [],
  };
}

export async function createMedicationSchedule({
  doctorId,
  patientId,
  medicineName,
  dose,
  startDate,
  endDate,
  breakfast,
  lunch,
  dinner,
}) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("medication_schedules")
    .insert({
      doctor_id: doctorId,
      patient_id: patientId,
      medicine_name: medicineName,
      dose,
      start_date: startDate,
      end_date: endDate || null,
      breakfast,
      lunch,
      dinner,
      active: true,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function createScan({
  doctorId,
  patientId,
  scanName,
  reason,
  scheduledAt,
  approvedExplanation,
}) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("scans")
    .insert({
      doctor_id: doctorId,
      patient_id: patientId,
      scan_name: scanName,
      reason,
      scheduled_at: scheduledAt || null,
      approved_explanation: approvedExplanation,
      status: "scheduled",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}
