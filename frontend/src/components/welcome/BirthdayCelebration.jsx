import { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { MESSAGE_READ_DURATION } from '../../utils/birthdayIntroDefaults';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';

const CELEBRATION_ENTRANCE_MS = 600;
const EXIT_FADE_LEAD_MS = 4200;

export default function BirthdayCelebration({ onPrepareExit, onEnterComic, onReplay }) {
  const reducedMotion = useReducedMotionPref();
  const totalDurationMs = (reducedMotion ? 0 : CELEBRATION_ENTRANCE_MS) + MESSAGE_READ_DURATION;

  useEffect(() => {
    if (!reducedMotion) {
      confetti({
        particleCount: 70,
        spread: 75,
        origin: { y: 0.45 },
        colors: ['#ffd700', '#ffb3d9', '#7dd3fc', '#d8b4fe'],
      });
    }

    // Begin smooth music fade-out only during the final seconds of the 15s reading period
    const fadeTimer = window.setTimeout(
      () => onPrepareExit?.(),
      Math.max(0, totalDurationMs - EXIT_FADE_LEAD_MS)
    );
    // Automatic smooth transition into the existing comic book cover
    const autoTimer = window.setTimeout(() => onEnterComic?.(), totalDurationMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(autoTimer);
    };
  }, [onPrepareExit, onEnterComic, reducedMotion, totalDurationMs]);

  return (
    <motion.div
      className="bw-celebration-scene"
      data-message-section="final-celebration"
      data-read-duration={MESSAGE_READ_DURATION}
      initial={reducedMotion ? false : { opacity: 0, y: 20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: reducedMotion ? 0 : CELEBRATION_ENTRANCE_MS / 1000, ease: [0.22, 1, 0.36, 1] }}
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
            transition={{ duration: totalDurationMs / 1000, ease: 'linear' }}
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
