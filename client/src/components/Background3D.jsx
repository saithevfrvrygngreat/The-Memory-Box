import React, { useEffect, useRef } from 'react';

const DEPTH_HEARTS = [
  { id: 1, x: '10%', y: '16%', size: 140, depth: -180, opacity: 0.34, color: '#ff4f93', rot: -14 },
  { id: 2, x: '82%', y: '14%', size: 180, depth: -240, opacity: 0.28, color: '#ff4f93', rot: 18 },
  { id: 3, x: '74%', y: '70%', size: 160, depth: -140, opacity: 0.3, color: '#ff6ba3', rot: -8 },
  { id: 4, x: '16%', y: '76%', size: 130, depth: -110, opacity: 0.32, color: '#ff85b3', rot: 12 },
  { id: 5, x: '48%', y: '42%', size: 240, depth: -320, opacity: 0.2, color: '#ff4f93', rot: 6 },
  { id: 6, x: '34%', y: '12%', size: 84, depth: -70, opacity: 0.36, color: '#ff4f93', rot: -20 },
  { id: 7, x: '89%', y: '46%', size: 96, depth: -90, opacity: 0.32, color: '#ff6ba3', rot: 22 },
  { id: 8, x: '5%', y: '48%', size: 90, depth: -60, opacity: 0.32, color: '#ff4f93', rot: -10 },
];

const SPARKLES = [
  { id: 1, x: '22%', y: '28%', delay: '0s', size: 14 },
  { id: 2, x: '64%', y: '22%', delay: '0.8s', size: 18 },
  { id: 3, x: '84%', y: '62%', delay: '1.4s', size: 14 },
  { id: 4, x: '28%', y: '66%', delay: '2.1s', size: 16 },
  { id: 5, x: '54%', y: '82%', delay: '0.5s', size: 15 },
  { id: 6, x: '14%', y: '38%', delay: '1.9s', size: 12 },
  { id: 7, x: '72%', y: '34%', delay: '1.1s', size: 12 },
];

export default function Background3D() {
  const stageRef = useRef(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches) return undefined;

    let rafId = null;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const onPointerMove = (e) => {
      targetX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetY = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      if (stageRef.current) {
        stageRef.current.style.setProperty('--px', currentX.toFixed(4));
        stageRef.current.style.setProperty('--py', currentY.toFixed(4));
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="bg-3d-wallpaper" aria-hidden="true" ref={stageRef}>
      <div className="bg-glow-orb bg-glow-orb-1" />
      <div className="bg-glow-orb bg-glow-orb-2" />
      <div className="bg-glow-orb bg-glow-orb-3" />
      <div className="bg-3d-scene">
        {DEPTH_HEARTS.map((heart) => (
          <div
            key={heart.id}
            className="bg-3d-heart-wrap"
            style={{
              left: heart.x,
              top: heart.y,
              width: `${heart.size}px`,
              height: `${heart.size}px`,
              opacity: heart.opacity,
              '--depth': `${heart.depth}px`,
              '--base-rot': `${heart.rot}deg`,
              '--parallax-factor': `${Math.abs(heart.depth) / 14}`,
            }}
          >
            <svg
              viewBox="0 0 64 64"
              className="bg-3d-heart-svg"
              style={{ color: heart.color }}
            >
              <defs>
                <linearGradient id={`hg-${heart.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
                  <stop offset="45%" stopColor={heart.color} stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#ff4f93" stopOpacity="0.95" />
                </linearGradient>
              </defs>
              <path
                fill={`url(#hg-${heart.id})`}
                d="M32 56S8 40.5 8 22.5C8 14.5 14.3 8 22.2 8c4.4 0 8.5 2.1 9.8 5.4C33.3 10.1 37.4 8 41.8 8 49.7 8 56 14.5 56 22.5 56 40.5 32 56 32 56z"
              />
            </svg>
          </div>
        ))}

        {SPARKLES.map((sp) => (
          <svg
            key={sp.id}
            viewBox="0 0 24 24"
            className="bg-sparkle"
            style={{
              left: sp.x,
              top: sp.y,
              width: `${sp.size}px`,
              height: `${sp.size}px`,
              animationDelay: sp.delay,
            }}
          >
            <path
              fill="#ffffff"
              d="M12 0L14.8 9.2L24 12L14.8 14.8L12 24L9.2 14.8L0 12L9.2 9.2Z"
            />
          </svg>
        ))}
      </div>
    </div>
  );
}
