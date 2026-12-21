import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { MESSAGE_READ_DURATION } from '../../utils/birthdayIntroDefaults';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';

const PAPER_ENTRANCE_MS = 600;
const PARA_STAGGER_MS = 750;
const PARA_FADE_MS = 550;
const SCROLL_IDLE_MS = 3000;

/**
 * Animated golden-sealed envelope that glows, opens, and lifts out the heartfelt
 * birthday letter with a gentle line-by-line reveal.
 * The 30-second reading timer begins only after the final paragraph finishes appearing,
 * and pauses auto-advance while the reader is actively scrolling on mobile/compact screens.
 */
export default function BirthdayLetterReveal({ letterText, onComplete }) {
  const reducedMotion = useReducedMotionPref();
  const [step, setStep] = useState(reducedMotion ? 2 : 0); // 0=sealed, 1=opening, 2=reading
  const lastScrollAtRef = useRef(0);
  const advanceTimerRef = useRef(null);

  const paragraphs = (letterText || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const handleLetterScroll = useCallback(() => {
    lastScrollAtRef.current = Date.now();
  }, []);

  useEffect(() => {
    const clearAdvance = () => {
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
    };

    if (step < 2) {
      const tOpen = window.setTimeout(() => setStep(1), 1100);
      const tRead = window.setTimeout(() => setStep(2), 2000);
      return () => {
        window.clearTimeout(tOpen);
        window.clearTimeout(tRead);
      };
    }

    const revealEntranceMs = reducedMotion
      ? 0
      : Math.max(
          PAPER_ENTRANCE_MS,
          Math.max(0, paragraphs.length - 1) * PARA_STAGGER_MS + PARA_FADE_MS
        );

    const scheduleAdvanceWhenIdle = () => {
      const idleElapsed = Date.now() - lastScrollAtRef.current;
      if (lastScrollAtRef.current > 0 && idleElapsed < SCROLL_IDLE_MS) {
        advanceTimerRef.current = window.setTimeout(
          scheduleAdvanceWhenIdle,
          SCROLL_IDLE_MS - idleElapsed + 50
        );
        return;
      }
      onComplete?.();
    };

    advanceTimerRef.current = window.setTimeout(
      scheduleAdvanceWhenIdle,
      revealEntranceMs + MESSAGE_READ_DURATION
    );

    return clearAdvance;
  }, [step, onComplete, paragraphs.length, reducedMotion]);

  return (
    <div className="bw-letter-scene">
      {step < 2 ? (
        <motion.div
          className="bw-envelope-wrap"
          initial={reducedMotion ? false : { opacity: 0, scale: 0.8, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div
            className="bw-envelope-flap"
            animate={step >= 1 ? { rotateX: -165 } : { rotateX: 0 }}
            transition={{ duration: 0.75, ease: [0.42, 0, 0.22, 1] }}
          />
          <motion.div
            className="bw-envelope-seal"
            animate={
              step === 0
                ? { scale: [1, 1.12, 1] }
                : { opacity: 0, scale: 1.4 }
            }
            transition={{ duration: 0.7 }}
            aria-hidden="true"
          >
            💛
          </motion.div>
          <div
            style={{
              position: 'absolute',
              bottom: 22,
              left: 0,
              right: 0,
              fontFamily: "'Dancing Script', cursive",
              fontSize: '1.25rem',
              color: '#5a4318',
              textAlign: 'center',
            }}
          >
            For our dearest PAPA
          </div>
        </motion.div>
      ) : (
        <motion.div
          className="bw-letter-paper"
          data-message-section="birthday-letter"
          data-read-duration={MESSAGE_READ_DURATION}
          onScroll={handleLetterScroll}
          initial={reducedMotion ? false : { opacity: 0, y: 36, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: reducedMotion ? 0 : PAPER_ENTRANCE_MS / 1000, ease: [0.22, 1, 0.36, 1] }}
        >
          {paragraphs.map((para, idx) => (
            <motion.p
              key={idx}
              className="bw-letter-line"
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: reducedMotion ? 0 : (idx * PARA_STAGGER_MS) / 1000,
                duration: reducedMotion ? 0 : PARA_FADE_MS / 1000,
              }}
              style={{
                fontWeight: idx === 0 || idx >= paragraphs.length - 2 ? 700 : 600,
                textAlign: idx === paragraphs.length - 1 ? 'right' : 'left',
              }}
            >
              {para}
            </motion.p>
          ))}
        </motion.div>
      )}
    </div>
  );
}
