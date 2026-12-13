import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

function formatRemaining(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function SessionTimer({ expiresAt }) {
  const [remainingMs, setRemainingMs] = useState(() =>
    expiresAt ? Math.max(0, new Date(expiresAt).getTime() - Date.now()) : 0
  );

  useEffect(() => {
    if (!expiresAt) return undefined;
    const update = () => {
      setRemainingMs(Math.max(0, new Date(expiresAt).getTime() - Date.now()));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  const isLow = remainingMs > 0 && remainingMs <= 60_000;

  return (
    <div
      className={`session-timer ${isLow ? 'session-timer-low' : ''}`}
      title="Session time remaining"
      data-testid="session-timer"
    >
      <Clock size={14} />
      <span>{formatRemaining(remainingMs)}</span>
    </div>
  );
}
