import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';

/**
 * Animated golden-sealed envelope that glows, opens, and lifts out the heartfelt
 * birthday letter with a gentle line-by-line reveal.
 */
export default function BirthdayLetterReveal({ letterText, onComplete }) {
  const reducedMotion = useReducedMotionPref();
  const [step, setStep] = useState(reducedMotion ? 2 : 0); // 0=sealed, 1=opening, 2=reading

  const paragraphs = (letterText || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  useEffect(() => {
    if (reducedMotion) {
      const done = window.setTimeout(() => onComplete?.(), 5000);
      return () => window.clearTimeout(done);
    }

    const tOpen = window.setTimeout(() => setStep(1), 1100);
    const tRead = window.setTimeout(() => setStep(2), 2000);
    const readingDuration = Math.max(5800, paragraphs.length * 1050 + 2200);
    const tDone = window.setTimeout(() => onComplete?.(), 2000 + readingDuration);

    return () => {
      window.clearTimeout(tOpen);
      window.clearTimeout(tRead);
      window.clearTimeout(tDone);
    };
  }, [onComplete, paragraphs.length, reducedMotion]);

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
          initial={reducedMotion ? false : { opacity: 0, y: 36, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          {paragraphs.map((para, idx) => (
            <motion.p
              key={idx}
              className="bw-letter-line"
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: reducedMotion ? 0 : idx * 0.75,
                duration: 0.55,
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
