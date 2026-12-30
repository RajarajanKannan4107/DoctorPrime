import { requireSupabase } from "../lib/supabase";
import { getTelegramStatusInfo } from "./telegramService";

export function getClinicDoctorId(profile, role) {
  return role === "staff" ? profile?.doctor_id : profile?.id;
}

export function normalizeRescheduleStatus(status = "") {
  const s = String(status || "").trim().toLowerCase();
  if (!s || s === "pending" || s === "requested" || s === "open" || s === "waiting") {
    return "pending";
  }
  if (s === "approved" || s === "confirmed" || s === "accepted") {
    return "confirmed";
  }
  if (s === "rejected" || s === "declined" || s === "cancelled") {
    return "declined";
  }
  return s;
}

export function extractRescheduleItems({
  reschedules = [],
  tasks = [],
  reminders = [],
  appointments = [],
  patients = [],
}) {
  const patientIds = new Set(patients.map((p) => p.id));
  const appointmentIds = new Set(appointments.map((a) => a.id));

  const requestRows = reschedules.filter(
    (r) => !r.doctor_id || patientIds.size === 0 || patientIds.has(r.patient_id) || appointmentIds.has(r.appointment_id)
  );

  const normalizedRequests = requestRows.map((r) => ({
    ...r,
    source: "reschedule_request",
    normalizedStatus: normalizeRescheduleStatus(r.status),
  }));

  const pendingRequestIds = new Set(
    normalizedRequests.filter((r) => r.normalizedStatus === "pending").map((r) => r.id)
  );
  const pendingAppointmentIds = new Set(
    normalizedRequests
      .filter((r) => r.normalizedStatus === "pending" && r.appointment_id)
      .map((r) => r.appointment_id)
  );
  const handledReminderIds = new Set(
    normalizedRequests.filter((r) => r.reminder_id).map((r) => r.reminder_id)
  );

  const taskItems = tasks
    .filter((t) => {
      const open = t.status === "open" || t.status === "in_progress" || t.status === "pending";
      if (!open) return false;
      const type = String(t.task_type || "").toLowerCase();
      const entity = String(t.related_entity_type || "").toLowerCase();
      const summary = String(t.summary || "").toLowerCase();
      const isRescheduleTask =
        entity === "reschedule_request"
        || type.includes("reschedule")
        || summary.includes("reschedule");
      if (!isRescheduleTask) return false;
      if (entity === "reschedule_request" && pendingRequestIds.has(t.related_entity_id)) return false;
      if (entity === "appointment" && pendingAppointmentIds.has(t.related_entity_id)) return false;
      return true;
    })
    .map((t) => ({
      id: `task:${t.id}`,
      taskId: t.id,
      source: "task",
      appointment_id: t.related_entity_type === "appointment" ? t.related_entity_id : null,
      patient_id: t.patient_id,
      doctor_id: t.doctor_id,
      preferred_slot_text: t.summary || "Patient requested appointment reschedule",
      new_scheduled_at: null,
      created_at: t.created_at,
      status: "pending",
      normalizedStatus: "pending",
    }));

  const reminderItems = reminders
    .filter((r) => {
      if (handledReminderIds.has(r.id)) return false;
      const reply = String(r.reply_status || "").toLowerCase();
      if (!reply.includes("reschedule")) return false;
      if (reply === "reschedule_confirmed" || reply === "reschedule_declined") return false;
      if (r.appointment_id && pendingAppointmentIds.has(r.appointment_id)) return false;
      return true;
    })
    .map((r) => ({
      id: `reminder:${r.id}`,
      reminder_id: r.id,
      source: "reminder",
      appointment_id: r.appointment_id,
      patient_id: r.patient_id,
      doctor_id: r.doctor_id,
      preferred_slot_text: r.message_text || "Patient requested reschedule via Telegram",
      new_scheduled_at: null,
      created_at: r.created_at || r.scheduled_at,
      status: "pending",
      normalizedStatus: "pending",
    }));

  const combined = [...normalizedRequests, ...taskItems, ...reminderItems].sort(
    (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
  );

  return {
    all: combined,
    pending: combined.filter((item) => item.normalizedStatus === "pending"),
    history: combined.filter((item) => item.normalizedStatus !== "pending"),
  };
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
    supabase
      .from("reschedule_requests")
      .select("*")
      .or(`doctor_id.eq.${doctorId},doctor_id.is.null`)
      .order("created_at", { ascending: false }),
    supabase.from("appointments").select("*").eq("doctor_id", doctorId).order("scheduled_at", { ascending: true }),
    supabase.from("follow_ups").select("*").eq("doctor_id", doctorId).order("due_date", { ascending: true }),
    supabase.from("reports").select("*").eq("doctor_id", doctorId).order("created_at", { ascending: false }),
    supabase.from("medication_schedules").select("*").eq("doctor_id", doctorId).order("start_date", { ascending: false }),
  ]);

  const result = { patients, tasks, reminders, reschedules, appointments, followUps, reports, medicationSchedules };
  for (const [name, response] of Object.entries(result)) {
    if (response.error) throw new Error(`${name}: ${response.error.message}`);
  }

  const patientRows = patients.data || [];
  const appointmentRows = appointments.data || [];
  const patientIds = new Set(patientRows.map((p) => p.id));
  const appointmentIds = new Set(appointmentRows.map((a) => a.id));
  const filteredReschedules = (reschedules.data || []).filter(
    (row) => row.doctor_id === doctorId || patientIds.has(row.patient_id) || appointmentIds.has(row.appointment_id)
  );

  return {
    patients: patientRows,
    tasks: tasks.data || [],
    reminders: reminders.data || [],
    reschedules: filteredReschedules,
    appointments: appointmentRows,
    followUps: followUps.data || [],
    reports: reports.data || [],
    medicationSchedules: medicationSchedules.data || [],
  };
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

function formatDisplayDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export async function queuePatientTelegramMessage({
  doctorId,
  patientId,
  appointmentId = null,
  reminderType = "appointment",
  messageText,
  idempotencyKey = null,
}) {
  const supabase = requireSupabase();
  if (!patientId || !messageText) return { queued: false };

  const baseRow = {
    doctor_id: doctorId || null,
    patient_id: patientId,
    appointment_id: appointmentId || null,
    message_text: messageText,
    scheduled_at: new Date().toISOString(),
    delivery_status: "pending",
    reply_status: "none",
    idempotency_key: idempotencyKey || `dp-msg-${patientId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  };

  const candidates = Array.from(new Set([reminderType, appointmentId ? "appointment" : "follow_up", "appointment", "follow_up"]));
  for (const candidateType of candidates) {
    const { data, error } = await supabase
      .from("reminders")
      .insert({ ...baseRow, reminder_type: candidateType })
      .select("*")
      .single();
    if (!error) return { queued: true, reminder: data };
    const isCheckErr = error.code === "23514" || String(error.message || "").toLowerCase().includes("check constraint");
    if (!isCheckErr) {
      throw error;
    }
  }
  return { queued: false };
}

async function hasRecentImmediateNotification(patientId, appointmentId) {
  try {
    const supabase = requireSupabase();
    const cutoff = new Date(Date.now() - 15_000).toISOString();
    const horizon = new Date(Date.now() + 120_000).toISOString();
    let query = supabase
      .from("reminders")
      .select("id, scheduled_at, created_at")
      .eq("patient_id", patientId)
      .gte("created_at", cutoff)
      .lte("scheduled_at", horizon)
      .limit(1);
    if (appointmentId) {
      query = query.eq("appointment_id", appointmentId);
    }
    const { data } = await query;
    return Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}

export async function decideReschedule(requestOrId, approve, newTime = null, options = {}) {
  const supabase = requireSupabase();
  const isObject = typeof requestOrId === "object" && requestOrId !== null;
  const request = isObject ? requestOrId : options.request || null;
  const requestId = isObject ? requestOrId.id : requestOrId;
  const source = request?.source || "reschedule_request";
  const patient = options.patient || null;
  const appointment = options.appointment || null;
  const doctorId = options.doctorId || request?.doctor_id || appointment?.doctor_id || patient?.doctor_id || null;
  const patientId = request?.patient_id || patient?.id || appointment?.patient_id || null;
  const appointmentId = request?.appointment_id || appointment?.id || null;

  if (source === "reschedule_request") {
    const payload = {
      p_id: requestId,
      p_approve: approve,
    };
    if (approve && newTime) {
      payload.p_new_time = newTime;
    }
    const { error: rpcError } = await supabase.rpc("decide_reschedule", payload);
    if (rpcError) {
      // Fallback: update tables directly if RPC fails or isn't present
      const { error: reqUpdateErr } = await supabase
        .from("reschedule_requests")
        .update({
          status: approve ? "approved" : "rejected",
          decided_at: new Date().toISOString(),
          ...(approve && newTime ? { new_scheduled_at: newTime } : {}),
        })
        .eq("id", requestId);
      if (reqUpdateErr) throw rpcError;

      if (approve && appointmentId && newTime) {
        await supabase
          .from("appointments")
          .update({
            scheduled_at: newTime,
            status: "scheduled",
            updated_at: new Date().toISOString(),
          })
          .eq("id", appointmentId);
        try {
          await supabase.rpc("sync_appointment_reminder", { p_id: appointmentId });
        } catch {
          // Non-fatal if reminder sync RPC is unavailable
        }
      }
    }

    // Best-effort resolve any open reschedule tasks linked to this request or appointment
    try {
      const { data: openTasks } = await supabase
        .from("tasks")
        .select("id, related_entity_id, related_entity_type, task_type, status")
        .eq("patient_id", patientId)
        .in("status", ["open", "in_progress", "pending"]);
      const matchingTaskIds = (openTasks || [])
        .filter((t) =>
          t.related_entity_id === requestId
          || (appointmentId && t.related_entity_id === appointmentId && String(t.task_type || "").toLowerCase().includes("reschedule"))
        )
        .map((t) => t.id);
      if (matchingTaskIds.length) {
        await supabase
          .from("tasks")
          .update({
            status: "resolved",
            resolved_at: new Date().toISOString(),
            resolution_notes: approve
              ? `Reschedule confirmed${newTime ? ` for ${formatDisplayDateTime(newTime)}` : ""}`
              : "Reschedule declined by doctor",
          })
          .in("id", matchingTaskIds);
      }
    } catch {
      // Non-fatal if no matching tasks
    }
  } else if (source === "task") {
    if (approve && appointmentId && newTime) {
      await rescheduleAppointment({ appointmentId, scheduledAt: newTime });
    }
    await resolveTask(
      request.taskId || String(requestId).replace(/^task:/, ""),
      options.messageText || (approve ? "Reschedule confirmed" : "Reschedule declined")
    );
  } else if (source === "reminder") {
    if (approve && appointmentId && newTime) {
      await rescheduleAppointment({ appointmentId, scheduledAt: newTime });
    }
    const remId = request.reminder_id || String(requestId).replace(/^reminder:/, "");
    try {
      await supabase
        .from("reminders")
        .update({ reply_status: approve ? "reschedule_confirmed" : "reschedule_declined" })
        .eq("id", remId);
    } catch {
      // Non-fatal if reminder update is restricted
    }
  }

  const formattedNewTime = newTime ? formatDisplayDateTime(newTime) : "";
  const messageText = (options.messageText || "").trim() || (
    approve
      ? `Your appointment reschedule request has been confirmed${formattedNewTime ? ` for ${formattedNewTime}` : ""}.`
      : "Your appointment reschedule request was declined. Please contact the clinic or reply with another preferred time."
  );

  let queuedMessage = false;
  if (patientId && messageText) {
    const alreadyQueued = await hasRecentImmediateNotification(patientId, appointmentId);
    if (!alreadyQueued) {
      try {
        const res = await queuePatientTelegramMessage({
          doctorId,
          patientId,
          appointmentId,
          reminderType: approve ? "reschedule_confirmed" : "reschedule_declined",
          messageText,
          idempotencyKey: `reschedule-${approve ? "confirm" : "decline"}-${requestId}`,
        });
        queuedMessage = Boolean(res?.queued);
      } catch {
        // Never fail the decision itself if reminder insertion is restricted by RLS
      }
    } else {
      queuedMessage = true;
    }

    try {
      await supabase.from("activity_log").insert({
        doctor_id: doctorId,
        patient_id: patientId,
        event_type: approve ? "reschedule_confirmed" : "reschedule_declined",
        source: "web_app",
        payload: {
          request_id: requestId,
          appointment_id: appointmentId,
          new_scheduled_at: newTime,
          message_text: messageText,
        },
      });
    } catch {
      // Best-effort audit log
    }
  }

  const telegramConnected = patient ? getTelegramStatusInfo(patient).key === "joined" : null;
  return { queuedMessage, telegramConnected, messageText };
}

export async function rescheduleAppointment({
  appointmentId,
  scheduledAt,
  notes,
  notifyPatient = false,
  doctorId = null,
  patientId = null,
  messageText = "",
}) {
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

  try {
    await supabase.rpc("sync_appointment_reminder", { p_id: appointmentId });
  } catch {
    // Non-fatal if reminder sync RPC is unavailable
  }

  if (notifyPatient && (patientId || data?.patient_id)) {
    const text = (messageText || "").trim()
      || `Your appointment has been rescheduled to ${formatDisplayDateTime(scheduledAt)}.`;
    try {
      await queuePatientTelegramMessage({
        doctorId: doctorId || data?.doctor_id || null,
        patientId: patientId || data?.patient_id,
        appointmentId,
        reminderType: "reschedule_confirmed",
        messageText: text,
        idempotencyKey: `apt-reschedule-${appointmentId}-${Date.now()}`,
      });
    } catch {
      // Non-fatal if queueing notification is restricted
    }
  }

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
    .upload(storagePath, file, { upsert: false, contentType: file.type || undefined });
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
  if (error) {
    try {
      await supabase.storage.from("reports").remove([storagePath]);
    } catch {
      // Ignore cleanup errors
    }
    throw error;
  }
  return data;
}

export async function saveEditorReport({
  reportId = null,
  oldStoragePath = null,
  doctorId,
  patientId,
  file,
  title,
  reportDate,
}) {
  const supabase = requireSupabase();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${doctorId}/${patientId}/${Date.now()}-${safeName}`;
  const { error: uploadError } = await supabase.storage
    .from("reports")
    .upload(storagePath, file, { upsert: false, contentType: file.type || "application/pdf" });
  if (uploadError) throw uploadError;

  if (reportId) {
    const { data: updated, error: updateErr } = await supabase
      .from("reports")
      .update({
        patient_id: patientId,
        title,
        report_date: reportDate,
        storage_path: storagePath,
      })
      .eq("id", reportId)
      .select("*")
      .maybeSingle();

    if (!updateErr && updated) {
      if (oldStoragePath && oldStoragePath !== storagePath) {
        try {
          await supabase.storage.from("reports").remove([oldStoragePath]);
        } catch {
          // Ignore cleanup errors
        }
      }
      return updated;
    }
  }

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
  if (error) {
    try {
      await supabase.storage.from("reports").remove([storagePath]);
    } catch {
      // Ignore cleanup errors
    }
    throw error;
  }
  return data;
}

export async function downloadReportBytes(storagePath) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.storage.from("reports").download(storagePath);
  if (!error && data) {
    return new Uint8Array(await data.arrayBuffer());
  }
  const signedUrl = await getReportSignedUrl(storagePath);
  const response = await fetch(signedUrl);
  if (!response.ok) throw new Error("Unable to download report content.");
  return new Uint8Array(await response.arrayBuffer());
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
    .on("postgres_changes", { event: "*", schema: "public", table: "patients" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "reminders" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "reschedule_requests" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "follow_ups" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "reports" }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "medication_schedules" }, onChange)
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
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "reports", filter: `patient_id=eq.${patientId}` },
      onChange
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "medication_schedules", filter: `patient_id=eq.${patientId}` },
      onChange
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "scans", filter: `patient_id=eq.${patientId}` },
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
    tasks,
    medicationSchedules,
    scans,
    reports,
  ] = await Promise.all([
    supabase.from("patients").select("*").eq("id", patientId).eq("doctor_id", doctorId).single(),
    supabase.from("appointments").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("scheduled_at", { ascending: false }),
    supabase
      .from("reschedule_requests")
      .select("*")
      .eq("patient_id", patientId)
      .or(`doctor_id.eq.${doctorId},doctor_id.is.null`)
      .order("created_at", { ascending: false }),
    supabase.from("follow_ups").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("due_date", { ascending: false }),
    supabase.from("reminders").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("created_at", { ascending: false }),
    supabase.from("tasks").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("created_at", { ascending: false }),
    supabase.from("medication_schedules").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("start_date", { ascending: false }),
    supabase.from("scans").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("created_at", { ascending: false }),
    supabase.from("reports").select("*").eq("patient_id", patientId).eq("doctor_id", doctorId).order("created_at", { ascending: false }),
  ]);

  const responses = { patient, appointments, rescheduleRequests, followUps, reminders, tasks, medicationSchedules, scans, reports };
  for (const [name, response] of Object.entries(responses)) {
    if (response.error) throw new Error(`${name}: ${response.error.message}`);
  }

  return {
    patient: patient.data,
    appointments: appointments.data || [],
    rescheduleRequests: rescheduleRequests.data || [],
    followUps: followUps.data || [],
    reminders: reminders.data || [],
    tasks: tasks.data || [],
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
