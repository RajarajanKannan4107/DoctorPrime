import { describe, expect, it } from "vitest";
import {
  extractRescheduleItems,
  getClinicDoctorId,
  normalizeRescheduleStatus,
} from "./clinicService";

describe("getClinicDoctorId", () => {
  it("uses the doctor id for doctors", () => {
    expect(getClinicDoctorId({ id: "doctor-1" }, "doctor")).toBe("doctor-1");
  });

  it("uses the associated doctor id for staff", () => {
    expect(getClinicDoctorId({ doctor_id: "doctor-1" }, "staff")).toBe("doctor-1");
  });
});

describe("normalizeRescheduleStatus", () => {
  it("normalizes pending, confirmed, and declined variants", () => {
    expect(normalizeRescheduleStatus("pending")).toBe("pending");
    expect(normalizeRescheduleStatus("Requested")).toBe("pending");
    expect(normalizeRescheduleStatus("approved")).toBe("confirmed");
    expect(normalizeRescheduleStatus("confirmed")).toBe("confirmed");
    expect(normalizeRescheduleStatus("rejected")).toBe("declined");
    expect(normalizeRescheduleStatus("declined")).toBe("declined");
  });
});

describe("extractRescheduleItems", () => {
  it("surfaces reschedule_requests even when doctor_id is null and deduplicates linked tasks/reminders", () => {
    const patients = [{ id: "pat-1", full_name: "Aarav" }];
    const appointments = [{ id: "apt-1", patient_id: "pat-1", scheduled_at: "2026-12-31T10:00:00Z" }];
    const reschedules = [
      {
        id: "req-1",
        doctor_id: null,
        patient_id: "pat-1",
        appointment_id: "apt-1",
        reminder_id: "rem-1",
        preferred_slot_text: "Tomorrow 5 PM",
        status: "pending",
        created_at: "2026-12-30T10:00:00Z",
      },
      {
        id: "req-2",
        doctor_id: "doc-1",
        patient_id: "pat-1",
        appointment_id: "apt-2",
        preferred_slot_text: "Monday 11 AM",
        status: "rejected",
        created_at: "2026-12-29T10:00:00Z",
      },
    ];
    const tasks = [
      {
        id: "task-dup",
        patient_id: "pat-1",
        related_entity_type: "reschedule_request",
        related_entity_id: "req-1",
        task_type: "reschedule",
        summary: "Duplicate task",
        status: "open",
      },
      {
        id: "task-fallback",
        patient_id: "pat-1",
        related_entity_type: "appointment",
        related_entity_id: "apt-9",
        task_type: "reschedule_request",
        summary: "Patient asked to move Friday visit",
        status: "open",
        created_at: "2026-12-30T11:00:00Z",
      },
    ];
    const reminders = [
      {
        id: "rem-1",
        patient_id: "pat-1",
        appointment_id: "apt-1",
        reply_status: "reschedule_requested",
        message_text: "Duplicate reminder",
      },
      {
        id: "rem-2",
        patient_id: "pat-1",
        appointment_id: "apt-10",
        reply_status: "reschedule",
        message_text: "Appointment reminder for 3 PM",
        created_at: "2026-12-30T12:00:00Z",
      },
    ];

    const result = extractRescheduleItems({ reschedules, tasks, reminders, appointments, patients });
    expect(result.pending).toHaveLength(3);
    expect(result.pending.map((item) => item.id)).toEqual([
      "reminder:rem-2",
      "task:task-fallback",
      "req-1",
    ]);
    expect(result.history).toHaveLength(1);
    expect(result.history[0].normalizedStatus).toBe("declined");
  });
});
