import React from "react";
import { getAvatarColors } from "../services/doctorStore.js";

export default function DoctorAvatar({ doctor, className = "profile-avatar", size }) {
  const colors = getAvatarColors(doctor?.avatarColor);
  const style = {
    background: colors.bg,
    color: colors.fg,
    overflow: "hidden",
    ...(size ? { width: size, height: size, fontSize: Math.round(size * 0.36) } : {}),
  };

  if (doctor?.avatarUrl) {
    return (
      <span className={className} style={style}>
        <img
          src={doctor.avatarUrl}
          alt={doctor.name || "Doctor avatar"}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      </span>
    );
  }

  return (
    <span className={className} style={style} aria-hidden="true">
      {doctor?.initials || "DR"}
    </span>
  );
}
