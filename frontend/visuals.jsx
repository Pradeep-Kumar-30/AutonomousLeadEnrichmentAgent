import React from "react";
import { Globe2 } from "lucide-react";
export function Emblem() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
      <rect width="36" height="36" rx="10" fill="#111" />
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={
            "M7 " +
            (12 + i * 6) +
            " L18 " +
            (6 + i * 6) +
            " L29 " +
            (12 + i * 6) +
            " L18 " +
            (18 + i * 6) +
            " Z"
          }
          fill={["white", "#ccc", "#888"][i]}
          stroke="#111"
          strokeWidth="1.2"
        />
      ))}
    </svg>
  );
}
export function Mark({ name }) {
  return (
    <span className="mark" aria-hidden="true">
      {name === "postman.com" ? (
        <svg viewBox="0 0 32 32">
          <path
            fill="white"
            d="M4 28L7 21 20 8 Q27 1 29 4 Q32 7 24 13L11 25 7 25Z"
          />
          <path stroke="#151515" d="M5 27L22 11M16 12L21 17" />
          <circle cx="25" cy="7" r="2" fill="#151515" />
        </svg>
      ) : name === "supabase.com" ? (
        <svg viewBox="0 0 32 32">
          <path fill="#fff" d="M18 1V19H3Z" />
          <path fill="#bbb" d="M14 31V13H29Z" />
        </svg>
      ) : name === "vapi.ai" ? (
        <svg viewBox="0 0 32 32">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <path
              key={i}
              d={"M" + (4 + i * 4) + " " + (5 + Math.min(i, 6 - i) * 3) + "v12"}
              stroke="#fff"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          ))}
        </svg>
      ) : (
        <Globe2 />
      )}
    </span>
  );
}
