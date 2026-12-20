import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';

const TOP_LETTERS = 'HAPPY BIRTHDAY'.split('');
const PAPA_LETTERS = 'PAPA!'.split('');

/**
 * Grand Emotional Spotlight Reveal:
 *  0 -> "Today is not just another day..."
 *  1 -> "Today, we celebrate someone truly special."
 *  2 -> Golden spotlight cone + letter-by-letter HAPPY BIRTHDAY / PAPA! + confetti
 */
export default function BirthdayReveal({
  revealLine1 = 'Today is not just another day...',
  revealLine2 = 'Today, we celebrate someone truly special.',
  onSpotlightStart,
  onComplete,
}) {
  const reducedMotion = useReducedMotionPref();
  const [phase, setPhase] = useState(reducedMotion ? 2 : 0);

  useEffect(() => {
    if (reducedMotion) {
      onSpotlightStart?.();
      const done = window.setTimeout(() => onComplete?.(), 2000);
      return () => window.clearTimeout(done);
    }

    const t1 = window.setTimeout(() => setPhase(1), 1750);
    const t2 = window.setTimeout(() => {
      setPhase(2);
      onSpotlightStart?.();
      confetti({
        particleCount: 95,
        spread: 80,
        origin: { y: 0.55 },
        colors: ['#ffd700', '#ff85c0', '#7dd3fc', '#c4b5fd', '#fff8dc'],
      });
    }, 3550);
    const t3 = window.setTimeout(() => {
      confetti({ particleCount: 55, angle: 60, spread: 60, origin: { x: 0, y: 0.65 } });
      confetti({ particleCount: 55, angle: 120, spread: 60, origin: { x: 1, y: 0.65 } });
    }, 4100);
    const tDone = window.setTimeout(() => onComplete?.(), 6750);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(tDone);
    };
  }, [onComplete, onSpotlightStart, reducedMotion]);

  return (
    <div className="bw-reveal-wrap">
      <AnimatePresence mode="wait">
        {phase === 0 && (
          <motion.p
            key="lead1"
            className="bw-reveal-leadin"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.55 }}
          >
            {revealLine1}
          </motion.p>
        )}

        {phase === 1 && (
          <motion.p
            key="lead2"
            className="bw-reveal-leadin"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.55 }}
          >
            {revealLine2}
          </motion.p>
        )}

        {phase === 2 && (
          <motion.div
            key="grand"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}
          >
            {!reducedMotion && <div className="bw-light-burst" aria-hidden="true" />}

            <h1 className="bw-reveal-title-top" aria-label="HAPPY BIRTHDAY">
              {TOP_LETTERS.map((ch, idx) => (
                <motion.span
                  key={`t-${idx}`}
                  initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 36, scale: 0.6 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    delay: reducedMotion ? 0 : idx * 0.045,
                    duration: 0.4,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{ display: 'inline-block', minWidth: ch === ' ' ? '0.28em' : 'auto' }}
                >
                  {ch}
                </motion.span>
              ))}
            </h1>

            <h2 className="bw-reveal-title-papa" aria-label="PAPA!">
              {PAPA_LETTERS.map((ch, idx) => (
                <motion.span
                  key={`p-${idx}`}
                  initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.25, y: 40 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{
                    delay: reducedMotion ? 0 : 0.68 + idx * 0.08,
                    type: 'spring',
                    stiffness: 240,
                    damping: 14,
                  }}
                  style={{ display: 'inline-block' }}
                >
                  {ch}
                </motion.span>
              ))}
            </h2>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
