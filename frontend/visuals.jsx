import React from "react";
import { Globe2 } from "lucide-react";
export function Emblem() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
      <rect width="36" height="36" rx="10" fill="#1462ee" />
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
          fill={["white", "#b4deff", "#75b5ff"][i]}
          stroke="#1462ee"
          strokeWidth="1.2"
        />
      ))}
    </svg>
  );
}
export function Mark({ name }) {
  const colors = {
    "postman.com": "#ff6c37",
    "supabase.com": "#162425",
    "vapi.ai": "#10292a",
  };
  return (
    <span
      className="mark"
      style={{
        background: colors[name] || "#e7f1ff",
        borderRadius: name === "postman.com" ? "50%" : 10,
      }}
    >
      {name === "postman.com" ? (
        <svg viewBox="0 0 32 32">
          <path
            fill="white"
            d="M4 28L7 21 20 8 Q27 1 29 4 Q32 7 24 13L11 25 7 25Z"
          />
          <path stroke="#ff6c37" d="M5 27L22 11M16 12L21 17" />
          <circle cx="25" cy="7" r="2" fill="#ff6c37" />
        </svg>
      ) : name === "supabase.com" ? (
        <svg viewBox="0 0 32 32">
          <path fill="#3ecf8e" d="M18 1V19H3Z" />
          <path fill="#2ab77c" d="M14 31V13H29Z" />
        </svg>
      ) : name === "vapi.ai" ? (
        <svg viewBox="0 0 32 32">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <path
              key={i}
              d={"M" + (4 + i * 4) + " " + (5 + Math.min(i, 6 - i) * 3) + "v12"}
              stroke="#65f4d9"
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
export function Network() {
  return (
    <svg aria-hidden="true" className="art" viewBox="0 0 510 220" fill="none">
      <defs>
        <linearGradient id="glass" x2=".95" y2=".65">
          <stop stopColor="#f6fdff" />
          <stop offset="1" stopColor="#85b6ff" />
        </linearGradient>
        <linearGradient id="blue" x2=".9" y2=".8">
          <stop stopColor="#52c2ff" />
          <stop offset="1" stopColor="#154fee" />
        </linearGradient>
        <pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#76aafa" opacity=".4" />
        </pattern>
      </defs>
      <rect width="510" height="220" fill="url(#dots)" />
      {[
        "M0 192L168 96L290 165L500 45",
        "M80 20L310 152L449 72L510 106",
        "M160 220L445 56",
        "M70 120L219 205L510 37",
        "M190 0L510 184",
      ].map((d, i) => (
        <path
          key={d}
          d={d}
          stroke="#7fb1fc"
          strokeDasharray={i % 2 ? "4 4" : "0"}
          opacity=".74"
        />
      ))}
      {[
        [131, 117],
        [404, 137],
        [427, 87],
        [199, 90],
        [220, 185],
        [464, 157],
      ].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="10" fill="#528fff" opacity=".16" />
          <circle
            cx={x}
            cy={y}
            r="5"
            stroke="white"
            strokeWidth="2"
            fill="#3078ff"
          />
        </g>
      ))}
      {[54, 27, 0].map((y, i) => (
        <g key={i} transform={"translate(292 " + (y + 73) + ")"}>
          <path
            d="M-83 0V10Q-83 15 -75 19L-12 54Q0 60 12 54L75 19Q83 15 83 10V0Z"
            fill={i === 2 ? "#1a55e4" : "#7aacfc"}
            opacity=".87"
          />
          <path
            d="M-76 -8L-12 -43Q0 -50 12 -43L76 -8Q90 0 76 8L12 43Q0 50 -12 43L-76 8Q-90 0 -76 -8Z"
            fill={i === 2 ? "url(#blue)" : "url(#glass)"}
            stroke="#fff"
            strokeWidth="1.5"
          />
        </g>
      ))}
      <path
        d="M292 49L298 66L330 73L298 80L292 97L285 80L254 73L285 66Z"
        fill="white"
      />
    </svg>
  );
}
