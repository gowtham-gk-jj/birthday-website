import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import FlowerBloom from './FlowerBloom';
import { DEFAULT_INTRO_STORY, MESSAGE_READ_DURATION } from '../../utils/birthdayIntroDefaults';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';

export const SCENES = [
  { id: 1, name: 'A Special Person' },
  { id: 2, name: 'Little Names, Endless Love' },
  { id: 3, name: 'Beautiful Little Memories' },
  { id: 4, name: 'Love Beyond Words' },
  { id: 5, name: 'A Day Made Special' },
];

export const NICKNAMES = [
  { text: 'Thanga pulla', scene: 1, cls: 'bw-nick-gold', deco: ['✨', '⭐'], initial: { opacity: 0, scale: 0.55, y: 24 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 1.15, y: -18 }, transition: { duration: 0.55 } },
  { text: 'thanga poneyy...', scene: 1, cls: 'bw-nick-pink', deco: ['🌸', '🌺'], initial: { opacity: 0, x: -65, rotate: -6 }, animate: { opacity: 1, x: 0, rotate: 0 }, exit: { opacity: 0, x: 65, rotate: 4 }, transition: { duration: 0.55 } },
  { text: 'thangom', scene: 1, cls: 'bw-nick-3d', deco: ['👑', '✨'], initial: { opacity: 0, rotateX: -75, y: 28 }, animate: { opacity: 1, rotateX: 0, y: 0 }, exit: { opacity: 0, rotateX: 60, y: -22 }, transition: { duration: 0.55 } },

  { text: 'chellom', scene: 2, cls: 'bw-nick-pink', deco: ['💖', '🌹'], initial: { opacity: 0, scale: 0.35 }, animate: { opacity: 1, scale: [0.35, 1.1, 1] }, exit: { opacity: 0, scale: 0.85 }, transition: { duration: 0.6 } },
  { text: 'patuuu', scene: 2, cls: 'bw-nick-candy', deco: ['🌸', '✨'], initial: { opacity: 0, y: -60, scale: 0.85 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: 36, scale: 0.9 }, transition: { type: 'spring', stiffness: 260, damping: 14 } },
  { text: 'patuu ma', scene: 2, cls: 'bw-nick-pink', deco: ['🌷', '💗'], initial: { opacity: 0, scale: 1.25, filter: 'blur(8px)' }, animate: { opacity: 1, scale: 1, filter: 'blur(0px)' }, exit: { opacity: 0, scale: 0.9, filter: 'blur(5px)' }, transition: { duration: 0.55 } },

  { text: 'chella kutty', scene: 3, cls: 'bw-nick-gold', deco: ['🎈', '🎊'], initial: { opacity: 0, y: 65, rotate: -4 }, animate: { opacity: 1, y: 0, rotate: 0 }, exit: { opacity: 0, y: -65, rotate: 4 }, transition: { type: 'spring', stiffness: 180, damping: 16 } },
  { text: 'mameyy', scene: 3, cls: 'bw-nick-3d', deco: ['🦋', '💫'], initial: { opacity: 0, x: 75, skewX: -10 }, animate: { opacity: 1, x: 0, skewX: 0 }, exit: { opacity: 0, x: -75, skewX: 10 }, transition: { duration: 0.52 } },
  { text: 'ammu', scene: 3, cls: 'bw-nick-script', deco: ['🎁', '🌼'], initial: { opacity: 0, scale: 0.7, rotate: 8 }, animate: { opacity: 1, scale: 1, rotate: 0 }, exit: { opacity: 0, scale: 1.1, rotate: -6 }, transition: { duration: 0.58 } },

  { text: 'en amma', scene: 4, cls: 'bw-nick-script', deco: ['💛', '✨'], initial: { opacity: 0, y: 26, filter: 'blur(6px)' }, animate: { opacity: 1, y: 0, filter: 'blur(0px)' }, exit: { opacity: 0, y: -20, filter: 'blur(4px)' }, transition: { duration: 0.62 } },
  { text: 'amma', scene: 4, cls: 'bw-nick-gold', deco: ['❤️', '✨'], initial: { opacity: 0, scale: 0.45 }, animate: { opacity: 1, scale: [0.45, 1.08, 1] }, exit: { opacity: 0, scale: 1.18 }, transition: { duration: 0.62 } },
  { text: 'appuney', scene: 4, cls: 'bw-nick-3d', deco: ['🌟', '⭐'], initial: { opacity: 0, scale: 0.25, rotate: -16 }, animate: { opacity: 1, scale: 1, rotate: 0 }, exit: { opacity: 0, scale: 1.3, rotate: 10 }, transition: { type: 'spring', stiffness: 220, damping: 16 } },

  { text: 'laddu', scene: 5, cls: 'bw-nick-candy', deco: ['🍬', '🎀'], initial: { opacity: 0, scale: 0.6, y: 38 }, animate: { opacity: 1, scale: [0.6, 1.12, 0.96, 1], y: 0 }, exit: { opacity: 0, scale: 0.8, y: -28 }, transition: { duration: 0.6 } },
  { text: 'mewo..', scene: 5, cls: 'bw-nick-bubble', deco: ['🫧', '🦋'], initial: { opacity: 0, y: 42, scale: 0.75 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: -42, scale: 1.16 }, transition: { duration: 0.6 } },
  { text: 'patuu kutty', scene: 5, cls: 'bw-nick-gold', deco: ['🌟', '👑'], initial: { opacity: 0, scale: 0.5, filter: 'blur(9px)' }, animate: { opacity: 1, scale: [0.5, 1.1, 1], filter: 'blur(0px)' }, exit: { opacity: 0, scale: 1.2, filter: 'blur(6px)' }, transition: { duration: 0.65 } },
];

const NICKNAME_DISPLAY_MS = 1600;
const CHAPTER_MESSAGE_ENTRANCE_MS = 550;

export default function NicknameSequence({
  chapters = DEFAULT_INTRO_STORY.chapters,
  onComplete,
  onNicknameChange,
  onSceneChange,
}) {
  const reducedMotion = useReducedMotionPref();
  const [index, setIndex] = useState(0);
  const [showingChapterMsg, setShowingChapterMsg] = useState(false);

  const current = NICKNAMES[index];
  const chapterMeta = chapters[current.scene - 1] || DEFAULT_INTRO_STORY.chapters[current.scene - 1];

  useEffect(() => {
    if (showingChapterMsg) {
      // Account for previous nickname exit (~650ms max) + reflection card entrance (550ms)
      const entranceMs = reducedMotion ? 0 : 650 + CHAPTER_MESSAGE_ENTRANCE_MS;
      const msgTimer = window.setTimeout(() => {
        setShowingChapterMsg(false);
        if (index < NICKNAMES.length - 1) {
          setIndex((i) => i + 1);
        } else {
          onComplete?.();
        }
      }, entranceMs + MESSAGE_READ_DURATION);
      return () => window.clearTimeout(msgTimer);
    }

    onNicknameChange?.(index);
    if (index % 3 === 0) {
      onSceneChange?.(current.scene);
    }

    const delay = reducedMotion ? 850 : NICKNAME_DISPLAY_MS;
    const timer = window.setTimeout(() => {
      // After every 3rd nickname, display that chapter's emotional reflection message
      if ((index + 1) % 3 === 0) {
        setShowingChapterMsg(true);
      } else {
        setIndex((i) => i + 1);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [index, showingChapterMsg, current.scene, onComplete, onNicknameChange, onSceneChange, reducedMotion]);

  const progressPct = ((index + 1) / NICKNAMES.length) * 100;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
      <div className="bw-scene-badge">
        Chapter {current.scene} · {chapterMeta?.title || SCENES[current.scene - 1].name}
      </div>

      {!showingChapterMsg && (
        <div className="bw-nickname-counter">
          {index + 1} / {NICKNAMES.length}
        </div>
      )}

      <div className="bw-flower-stage">
        <AnimatePresence mode="wait">
          <FlowerBloom key={`flower-${showingChapterMsg ? `msg-${current.scene}` : index}`} variantIndex={index} />
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {showingChapterMsg ? (
            <motion.div
              key={`chap-msg-${current.scene}`}
              className="bw-chapter-msg-card"
              data-message-section={`chapter-${current.scene}`}
              data-read-duration={MESSAGE_READ_DURATION}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -14, scale: 0.96 }}
              transition={{ duration: reducedMotion ? 0 : CHAPTER_MESSAGE_ENTRANCE_MS / 1000 }}
              style={{ position: 'relative', zIndex: 2 }}
            >
              <p className="bw-chapter-msg-text">{chapterMeta?.message}</p>
            </motion.div>
          ) : (
            <motion.div
              key={current.text}
              initial={reducedMotion ? { opacity: 0 } : current.initial}
              animate={reducedMotion ? { opacity: 1 } : current.animate}
              exit={reducedMotion ? { opacity: 0 } : current.exit}
              transition={reducedMotion ? { duration: 0.2 } : current.transition}
              style={{
                position: 'relative',
                zIndex: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexWrap: 'wrap',
              }}
            >
              <span className="bw-deco-chip" aria-hidden="true">{current.deco[0]}</span>
              <h2 className={`bw-nickname-word ${current.cls}`}>{current.text}</h2>
              <span className="bw-deco-chip" aria-hidden="true">{current.deco[1]}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="bw-progress-track" aria-hidden="true">
        <div className="bw-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>
    </div>
  );
}
