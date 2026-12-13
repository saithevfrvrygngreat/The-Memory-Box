import React, { useEffect, useRef, useState } from 'react';

const HEART_COLORS = ['#ff4f93', '#ff85b3', '#ff66a3', '#ffb3d1', '#ffffff'];

export default function CursorHearts() {
  const [hearts, setHearts] = useState([]);
  const [enabled, setEnabled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const nextIdRef = useRef(0);
  const lastSpawnTimeRef = useRef(0);
  const lastPosRef = useRef({ x: -999, y: -999 });
  const timersRef = useRef(new Set());

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setEnabled(!e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setHearts([]);
      return undefined;
    }

    const onPointerMove = (e) => {
      if (e.pointerType === 'touch') return;

      const now = performance.now();
      const dx = e.clientX - lastPosRef.current.x;
      const dy = e.clientY - lastPosRef.current.y;
      const distSq = dx * dx + dy * dy;

      if (now - lastSpawnTimeRef.current < 32 || distSq < 81) {
        return;
      }

      lastSpawnTimeRef.current = now;
      lastPosRef.current = { x: e.clientX, y: e.clientY };

      const id = ++nextIdRef.current;
      const size = 10 + (id % 5) * 2;
      const color = HEART_COLORS[id % HEART_COLORS.length];
      const driftX = ((id % 7) - 3) * 7;
      const driftY = -22 - (id % 4) * 8;
      const rot = ((id % 5) - 2) * 14;
      const outline = id % 4 === 0;

      const particle = {
        id,
        x: e.clientX,
        y: e.clientY,
        size,
        color,
        driftX,
        driftY,
        rot,
        outline,
      };

      setHearts((prev) => [...prev.slice(-20), particle]);

      const t = setTimeout(() => {
        timersRef.current.delete(t);
        setHearts((prev) => prev.filter((item) => item.id !== id));
      }, 760);
      timersRef.current.add(t);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current.clear();
    };
  }, [enabled]);

  if (!enabled || hearts.length === 0) {
    return null;
  }

  return (
    <div className="cursor-hearts-layer" aria-hidden="true">
      {hearts.map((h) => (
        <span
          key={h.id}
          className="cursor-heart-particle"
          style={{
            left: `${h.x}px`,
            top: `${h.y}px`,
            width: `${h.size}px`,
            height: `${h.size}px`,
            color: h.color,
            '--tx': `${h.driftX}px`,
            '--ty': `${h.driftY}px`,
            '--rot': `${h.rot}deg`,
          }}
        >
          <svg viewBox="0 0 24 24" width="100%" height="100%">
            <path
              d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
              fill={h.outline ? 'none' : 'currentColor'}
              stroke="currentColor"
              strokeWidth={h.outline ? '2' : '0'}
            />
          </svg>
        </span>
      ))}
    </div>
  );
}
