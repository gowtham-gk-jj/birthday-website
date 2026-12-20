import { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Heart, PartyPopper, RotateCcw, Star } from 'lucide-react';
import { useReducedMotionPref } from '../hooks/useReducedMotionPref';

const DEFAULT_PAPA_DEDICATION =
  'Dear Papa,\n\nThank you for being a special part of our lives.\n\nEvery photograph in this book holds a memory, every smile tells a story, and every moment reminds us how precious these memories are.\n\nMay your life always be filled with happiness, good health, peace and endless reasons to smile.\n\nThank you for all the love, care and beautiful memories.\n\nWishing you a very Happy Birthday, Papa!\n\nWith lots of love ❤️';

export default function FinalBirthdayPage({ book, page, onReplay }) {
  const reducedMotion = useReducedMotionPref();

  useEffect(() => {
    if (reducedMotion) return;
    const timer = setTimeout(() => {
      confetti({
        particleCount: 85,
        spread: 72,
        origin: { y: 0.62 },
      });
    }, 280);
    return () => clearTimeout(timer);
  }, [reducedMotion]);

  const heading = book?.birthdayHeading?.trim() || 'HAPPY BIRTHDAY, PAPA!';
  const dedicationMessage =
    book?.dedicationMessage?.trim() ||
    page?.birthdayMessage?.trim() ||
    book?.finalMessage?.trim() ||
    DEFAULT_PAPA_DEDICATION;
  const senderName = book?.senderName?.trim() || book?.dedication?.trim();

  return (
    <motion.div
      className="comic-page-sheet final-celebration-sheet"
      initial={reducedMotion ? false : { opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Star size={20} fill="#ffd400" color="#111" />
        <Heart size={20} fill="#e62429" color="#111" />
        <Star size={20} fill="#ffd400" color="#111" />
      </div>

      <div className="final-celebration-banner">
        <PartyPopper size={20} style={{ verticalAlign: 'middle', marginRight: 8 }} />
        {heading}
      </div>

      <div className="final-message-box">
        <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{dedicationMessage}</p>
      </div>

      {senderName && (
        <div className="final-dedication-box">
          <Heart size={14} fill="#e62429" color="#e62429" style={{ verticalAlign: 'middle', marginRight: 6 }} />
          With love from {senderName}
        </div>
      )}

      {onReplay && (
        <button type="button" className="comic-cta-btn" onClick={onReplay} style={{ fontSize: '1.1rem', padding: '10px 20px' }}>
          <RotateCcw size={17} />
          REPLAY COMIC BOOK
        </button>
      )}
    </motion.div>
  );
}
