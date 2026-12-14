// Documentary-style credit card for a real person (name, role, year chip); bottom-left inside the safe area.
import React from "react";
import { Easing } from "remotion";
import { C, FONT } from "../brand/brand";
import { SAFE } from "./Captions";
import { prog } from "./timeline";

export const Credit: React.FC<{ t: number; from: number; to: number; name: string; role: string; chip: string }> = ({ t, from, to, name, role, chip }) => {
  const s = prog(t, from, from + 0.5, Easing.out(Easing.cubic)) * (1 - prog(t, to - 0.4, to));
  if (s <= 0) return null;
  return (
    <div style={{ position: "absolute", left: SAFE.left + 10, top: 1180, opacity: s, transform: `translateX(${(1 - s) * -40}px)`, fontFamily: FONT, display: "flex" }}>
      <div style={{ width: 14, background: C.orange, borderRadius: 7 }} />
      <div style={{ background: "rgba(244,241,236,0.96)", padding: "22px 34px", borderRadius: "0 26px 26px 0", boxShadow: "0 12px 30px rgba(14,21,48,0.25)" }}>
        <div style={{ fontSize: 62, fontWeight: 700, color: C.midnight, lineHeight: 1.05 }}>{name}</div>
        <div style={{ fontSize: 38, fontWeight: 600, color: C.midnight, opacity: 0.85 }}>{role}</div>
        <div style={{ marginTop: 10, display: "inline-block", background: C.midnight, color: C.offWhite, fontSize: 34, fontWeight: 700, padding: "6px 18px", borderRadius: 20 }}>{chip}</div>
      </div>
    </div>
  );
};
