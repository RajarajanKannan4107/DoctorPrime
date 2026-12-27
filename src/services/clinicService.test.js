import { describe, expect, it } from "vitest";
import { getClinicDoctorId } from "./clinicService";

describe("getClinicDoctorId", () => {
  it("uses the doctor id for doctors", () => {
    expect(getClinicDoctorId({ id: "doctor-1" }, "doctor")).toBe("doctor-1");
  });

  it("uses the associated doctor id for staff", () => {
    expect(getClinicDoctorId({ doctor_id: "doctor-1" }, "staff")).toBe("doctor-1");
  });
});
