import React from 'react';

export default function RealHeartIcon({ size = 22, className = '' }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="realHeartMainGrad" cx="38%" cy="38%" r="68%">
          <stop offset="0%" stopColor="#ff4d6d" />
          <stop offset="48%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </radialGradient>
        <linearGradient id="aortaGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f87171" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
        <linearGradient id="veinGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
      </defs>

      {/* Superior vena cava (blue-tinted vessel on left) */}
      <path
        d="M19 10 C19 6, 25 6, 25 10 L25 24 L19 24 Z"
        fill="url(#veinGrad)"
      />

      {/* Aortic arch & branches */}
      <path
        d="M27 22 C27 11, 35 6, 41 11 C45 14, 44 20, 41 24 L34 24 C34 18, 32 18, 32 22 Z"
        fill="url(#aortaGrad)"
      />
      <rect x="31" y="6" width="3.5" height="6" rx="1.6" fill="#dc2626" />
      <rect x="36.5" y="5" width="3.5" height="6" rx="1.6" fill="#dc2626" />

      {/* Pulmonary trunk */}
      <path
        d="M32 19 C39 17, 47 18, 51 22 C52 24, 49 27, 46 25 C42 23, 37 23, 33 25 Z"
        fill="#b91c1c"
      />

      {/* Main anatomical heart chambers */}
      <path
        d="M20 22 C13 24, 10 34, 14 43 C18 51, 27 57, 36 58 C44 58, 51 50, 52 40 C53 31, 47 24, 39 23 C33 22, 26 21, 20 22 Z"
        fill="url(#realHeartMainGrad)"
        stroke="#7f1d1d"
        strokeWidth="1.2"
      />

      {/* Left atrium / auricle accent */}
      <path
        d="M41 25 C48 26, 51 33, 47 37 C44 35, 42 30, 41 25 Z"
        fill="#ef4444"
        opacity="0.7"
      />

      {/* Coronary artery / vessel texture lines */}
      <path
        d="M32 27 C31 35, 34 43, 38 51 M33 36 C28 40, 25 45, 24 49 M34 40 C40 42, 44 45, 46 49"
        fill="none"
        stroke="#fca5a5"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.75"
      />

      {/* Glossy lifelike highlight */}
      <ellipse
        cx="22"
        cy="34"
        rx="4"
        ry="7"
        transform="rotate(-18 22 34)"
        fill="#ffffff"
        opacity="0.28"
      />
    </svg>
  );
}
