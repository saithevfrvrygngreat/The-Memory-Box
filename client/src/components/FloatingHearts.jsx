import React, { useEffect, useMemo, useState } from 'react';

const ALL_HEARTS = Array.from({ length: 22 }, (_, i) => {
  const sizes = [12, 16, 20, 26, 32];
  const colors = ['#ff4f93', '#ff85b3', '#ff9ec2', '#ffd1e3', '#f06292'];
  return {
    id: i,
    left: `${(i * 19 + 7) % 96}%`,
    size: sizes[i % sizes.length],
    color: colors[i % colors.length],
    duration: 11 + (i % 7) * 2.2,
    delay: -((i * 1.9) % 14),
    drift: (i % 2 === 0 ? 1 : -1) * (12 + (i % 5) * 8),
    opacity: 0.25 + (i % 4) * 0.12,
    outline: i % 3 === 0,
  };
});

export default function FloatingHearts() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionChange = (e) => setReducedMotion(e.matches);

    window.addEventListener('resize', onResize);
    mq.addEventListener('change', onMotionChange);
    return () => {
      window.removeEventListener('resize', onResize);
      mq.removeEventListener('change', onMotionChange);
    };
  }, []);

  const visibleHearts = useMemo(() => {
    if (reducedMotion) return [];
    return isMobile ? ALL_HEARTS.slice(0, 9) : ALL_HEARTS;
  }, [isMobile, reducedMotion]);

  if (visibleHearts.length === 0) {
    return null;
  }

  return (
    <div className="floating-hearts-layer" aria-hidden="true">
      {visibleHearts.map((heart) => (
        <span
          key={heart.id}
          className="floating-heart"
          style={{
            left: heart.left,
            width: `${heart.size}px`,
            height: `${heart.size}px`,
            color: heart.color,
            opacity: heart.opacity,
            animationDuration: `${heart.duration}s`,
            animationDelay: `${heart.delay}s`,
            '--drift-x': `${heart.drift}px`,
          }}
        >
          <svg viewBox="0 0 24 24" width="100%" height="100%">
            <path
              d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
              fill={heart.outline ? 'none' : 'currentColor'}
              stroke="currentColor"
              strokeWidth={heart.outline ? '1.8' : '0'}
            />
          </svg>
        </span>
      ))}
    </div>
  );
}
