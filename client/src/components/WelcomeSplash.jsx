import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Heart, Music, Sparkles, Star } from 'lucide-react';

const TITLE_WORDS = [
  { text: 'Welcome', accent: false },
  { text: 'to', accent: false },
  { text: 'our', accent: false },
  { text: 'world', accent: false },
  { text: 'of', accent: false },
  { text: 'Memories', accent: true },
];

const ORBIT_SPARKLES = [
  { id: 1, x: '-118px', y: '-54px', delay: 0.25, size: 14 },
  { id: 2, x: '118px', y: '-48px', delay: 0.4, size: 16 },
  { id: 3, x: '-104px', y: '58px', delay: 0.55, size: 12 },
  { id: 4, x: '110px', y: '54px', delay: 0.35, size: 13 },
  { id: 5, x: '0px', y: '-88px', delay: 0.5, size: 15 },
];

export default function WelcomeSplash({ visible, onFinish }) {
  useEffect(() => {
    if (!visible) return undefined;
    const timer = setTimeout(() => {
      onFinish();
    }, 3000);
    return () => clearTimeout(timer);
  }, [visible, onFinish]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="welcome-splash-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.05 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          role="status"
          aria-live="polite"
          aria-label="Welcome to our world of Memories"
        >
          {/* Ambient radial aura + rotating conic glow */}
          <motion.div
            className="splash-ambient-aura"
            initial={{ scale: 0.65, opacity: 0 }}
            animate={{ scale: 1.2, opacity: 0.95 }}
            transition={{ duration: 1.8, ease: 'easeOut' }}
            aria-hidden="true"
          />

          <motion.div
            className="welcome-splash-card"
            initial={{ opacity: 0, scale: 0.88, y: 28 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -14 }}
            transition={{ type: 'spring', stiffness: 210, damping: 20 }}
          >
            {/* Diagonal luxury light sweep across the whole card */}
            <motion.div
              className="splash-card-sweep"
              initial={{ x: '-130%' }}
              animate={{ x: '230%' }}
              transition={{ delay: 0.45, duration: 1.35, ease: 'easeInOut' }}
              aria-hidden="true"
            />

            {/* Top brand eyebrow */}
            <motion.div
              className="splash-eyebrow"
              initial={{ opacity: 0, y: -10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 0.1, duration: 0.45 }}
            >
              <Sparkles size={13} />
              <span>The Memory Box 📸</span>
            </motion.div>

            {/* Editorial fanned keepsake frames + orbiting sparkles + beating seal */}
            <div className="splash-stage" aria-hidden="true">
              {/* Soft rotating halo behind cards */}
              <motion.div
                className="splash-halo-ring"
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 0.7, scale: 1, rotate: 360 }}
                transition={{
                  opacity: { duration: 0.6 },
                  scale: { duration: 0.8 },
                  rotate: { duration: 18, repeat: Infinity, ease: 'linear' },
                }}
              />

              {/* Orbiting twinkling sparkles & mini hearts */}
              {ORBIT_SPARKLES.map((sp) => (
                <motion.span
                  key={sp.id}
                  className="splash-orbit-mote"
                  initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                  animate={{
                    opacity: [0, 1, 0.85],
                    scale: [0.3, 1.2, 1],
                    x: sp.x,
                    y: sp.y,
                  }}
                  transition={{
                    delay: sp.delay,
                    duration: 0.85,
                    type: 'spring',
                    stiffness: 150,
                    damping: 14,
                  }}
                >
                  {sp.id % 2 === 0 ? (
                    <Star size={sp.size} fill="currentColor" />
                  ) : (
                    <Heart size={sp.size} fill="currentColor" />
                  )}
                </motion.span>
              ))}

              {/* Left Polaroid memory preview */}
              <motion.div
                className="splash-foil-frame splash-foil-left"
                initial={{ opacity: 0, x: 26, y: 12, rotate: 0, scale: 0.82 }}
                animate={{ opacity: 1, x: 0, y: 0, rotate: -15, scale: 1 }}
                transition={{ delay: 0.22, type: 'spring', stiffness: 180, damping: 16 }}
              >
                <div className="splash-foil-inner splash-foil-art-left">
                  <Sparkles size={18} className="foil-art-icon" />
                  <span className="foil-art-wave" />
                </div>
              </motion.div>

              {/* Right Polaroid memory preview */}
              <motion.div
                className="splash-foil-frame splash-foil-right"
                initial={{ opacity: 0, x: -26, y: 12, rotate: 0, scale: 0.82 }}
                animate={{ opacity: 1, x: 0, y: 0, rotate: 15, scale: 1 }}
                transition={{ delay: 0.28, type: 'spring', stiffness: 180, damping: 16 }}
              >
                <div className="splash-foil-inner splash-foil-art-right">
                  <Music size={18} className="foil-art-icon" />
                  <span className="foil-art-wave" />
                </div>
              </motion.div>

              {/* Center hero Polaroid with beating heart seal */}
              <motion.div
                className="splash-foil-frame splash-foil-center"
                initial={{ opacity: 0, y: 18, scale: 0.84 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: 0.12, type: 'spring', stiffness: 210, damping: 18 }}
              >
                <div className="splash-foil-inner splash-foil-inner-main">
                  <div className="splash-crest-ring">
                    <div className="splash-crest">
                      <Heart size={28} fill="currentColor" className="lubdub-heart" />
                    </div>
                  </div>
                  <span className="splash-mini-cam">
                    <Camera size={13} />
                  </span>
                </div>
              </motion.div>
            </div>

            {/* Word-by-word staggered editorial headline */}
            <h2 className="welcome-splash-title">
              {TITLE_WORDS.map((word, idx) => (
                <React.Fragment key={word.text + idx}>
                  <motion.span
                    className={`splash-title-word ${
                      word.accent ? 'brand-word-accent splash-accent-word' : ''
                    }`}
                    initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    transition={{
                      delay: 0.34 + idx * 0.08,
                      duration: 0.45,
                      ease: 'easeOut',
                    }}
                  >
                    {word.text}
                  </motion.span>
                  {idx < TITLE_WORDS.length - 1 ? ' ' : ''}
                </React.Fragment>
              ))}
            </h2>

            <motion.div
              className="brand-flourish"
              initial={{ opacity: 0, scaleX: 0.3 }}
              animate={{ opacity: 1, scaleX: 1 }}
              transition={{ delay: 0.78, duration: 0.5 }}
              aria-hidden="true"
            >
              <span className="flourish-line" />
              <Heart size={13} fill="currentColor" />
              <span className="flourish-line" />
            </motion.div>

            <motion.p
              className="welcome-splash-sub"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9, duration: 0.45 }}
            >
              Unlocking your private collection...
            </motion.p>

            {/* Smooth 3-second progress bar */}
            <div className="splash-progress-track" aria-hidden="true">
              <motion.div
                className="splash-progress-fill"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 2.85, ease: 'easeInOut' }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
