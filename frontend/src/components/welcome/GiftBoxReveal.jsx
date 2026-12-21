import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { MESSAGE_READ_DURATION } from '../../utils/birthdayIntroDefaults';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';

const GIFT_CARD_ENTRANCE_MS = 650;

const DEFAULT_GIFT_MESSAGE =
  'To someone who makes every memory special,\nmay your birthday be filled with endless love,\nhappiness and beautiful moments.';

/**
 * Animated Gift Box Reveal:
 *  0 -> Box appears & shakes gently
 *  1 -> Lid flips open, golden light bursts upward, flowers/sparkles rise
 *  2 -> Heartfelt birthday message appears above the open gift
 */
export default function GiftBoxReveal({ message, onOpenSound, onComplete }) {
  const reducedMotion = useReducedMotionPref();
  const [step, setStep] = useState(reducedMotion ? 2 : 0);

  useEffect(() => {
    if (step === 2) {
      const entranceMs = reducedMotion ? 0 : GIFT_CARD_ENTRANCE_MS;
      const tDone = window.setTimeout(
        () => onComplete?.(),
        entranceMs + MESSAGE_READ_DURATION
      );
      return () => window.clearTimeout(tDone);
    }

    const tOpen = window.setTimeout(() => {
      setStep(1);
      onOpenSound?.();
      if (!reducedMotion) {
        confetti({
          particleCount: 65,
          spread: 70,
          origin: { y: 0.62 },
          colors: ['#ffd700', '#ffb3d9', '#fff3b0', '#c4b5fd'],
        });
      }
    }, 1400);

    const tMsg = window.setTimeout(() => setStep(2), 2050);

    return () => {
      window.clearTimeout(tOpen);
      window.clearTimeout(tMsg);
    };
  }, [step, onOpenSound, onComplete, reducedMotion]);

  return (
    <div className="bw-gift-scene">
      {step >= 2 && (
        <motion.div
          className="bw-gift-message-card"
          data-message-section="gift-message"
          data-read-duration={MESSAGE_READ_DURATION}
          initial={reducedMotion ? false : { opacity: 0, y: 26, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: reducedMotion ? 0 : GIFT_CARD_ENTRANCE_MS / 1000, ease: [0.22, 1, 0.36, 1] }}
        >
          <div style={{ fontSize: '1.3rem', marginBottom: 8 }} aria-hidden="true">
            🌸 ✨ 💛 ✨ 🌸
          </div>
          <p className="bw-gift-message-text">{message || DEFAULT_GIFT_MESSAGE}</p>
        </motion.div>
      )}

      <motion.div
        className="bw-gift-3d-wrap"
        initial={reducedMotion ? false : { opacity: 0, scale: 0.6, y: 30 }}
        animate={
          step === 0
            ? { opacity: 1, scale: 1, y: 0, rotate: [0, -4, 4, -4, 4, 0] }
            : { opacity: 1, scale: 1, y: 0, rotate: 0 }
        }
        transition={
          step === 0
            ? { duration: 1.2, ease: 'easeInOut' }
            : { duration: 0.35 }
        }
      >
        {step >= 1 && (
          <motion.div
            className="bw-gift-light-burst"
            initial={{ opacity: 0, scaleY: 0.3 }}
            animate={{ opacity: [0.2, 1, 0.72], scaleY: [0.3, 1.2, 1] }}
            transition={{ duration: 0.85 }}
          />
        )}

        <motion.div
          className="bw-gift-lid"
          animate={
            step >= 1
              ? { rotate: -120, y: -42, x: -18 }
              : { rotate: 0, y: 0, x: 0 }
          }
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="bw-gift-bow" aria-hidden="true">🎀</span>
        </motion.div>

        <div className="bw-gift-body" />
      </motion.div>

      {step === 0 && (
        <p style={{ margin: 0, fontSize: '0.92rem', color: '#ffe8a3', letterSpacing: '0.06em' }}>
          A special birthday gift is opening...
        </p>
      )}
    </div>
  );
}
