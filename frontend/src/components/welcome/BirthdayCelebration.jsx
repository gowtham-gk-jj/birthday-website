import { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';

const AUTO_CELEBRATION_MS = 4500;

export default function BirthdayCelebration({ onEnterComic, onReplay }) {
  const reducedMotion = useReducedMotionPref();

  useEffect(() => {
    if (!reducedMotion) {
      confetti({
        particleCount: 70,
        spread: 75,
        origin: { y: 0.45 },
        colors: ['#ffd700', '#ffb3d9', '#7dd3fc', '#d8b4fe'],
      });
    }

    // Automatic smooth transition into the existing comic book cover
    const autoTimer = window.setTimeout(
      () => onEnterComic?.(),
      reducedMotion ? 2200 : AUTO_CELEBRATION_MS
    );
    return () => window.clearTimeout(autoTimer);
  }, [onEnterComic, reducedMotion]);

  return (
    <motion.div
      className="bw-celebration-scene"
      initial={reducedMotion ? false : { opacity: 0, y: 20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <div style={{ fontSize: 'clamp(1.25rem, 3.8vw, 1.8rem)', letterSpacing: '0.25em' }} aria-hidden="true">
        🌸 ⭐ 💖 ⭐ 🌸
      </div>

      <h1 className="bw-reveal-title-top" style={{ fontSize: 'clamp(2.1rem, 7.5vw, 4rem)' }}>
        HAPPY BIRTHDAY, PAPA!
      </h1>

      <div className="bw-cake-row" aria-hidden="true">
        <span className="bw-gift-box" style={{ animationDelay: '0s' }}>🎁</span>

        <div className="bw-cake">
          <div className="bw-candles">
            <div className="bw-candle"><div className="bw-flame" /></div>
            <div className="bw-candle"><div className="bw-flame" style={{ animationDelay: '0.1s' }} /></div>
            <div className="bw-candle"><div className="bw-flame" style={{ animationDelay: '0.18s' }} /></div>
          </div>
          <div className="bw-cake-tier-top" />
          <div className="bw-cake-tier-bottom" />
        </div>

        <span className="bw-gift-box" style={{ animationDelay: '0.45s' }}>🎉</span>
      </div>

      <div className="bw-auto-bar-wrap">
        <div className="bw-auto-bar-label">Opening your birthday comic book...</div>
        <div className="bw-progress-track" style={{ marginTop: 0, width: '100%' }}>
          <motion.div
            className="bw-progress-fill"
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: (reducedMotion ? 2200 : AUTO_CELEBRATION_MS) / 1000, ease: 'linear' }}
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
        <button type="button" className="bw-enter-btn" style={{ padding: '10px 22px', fontSize: '0.96rem' }} onClick={onEnterComic}>
          OPEN COMIC BOOK NOW
        </button>
        <button type="button" className="bw-replay-link" onClick={onReplay}>
          Replay Intro
        </button>
      </div>
    </motion.div>
  );
}
