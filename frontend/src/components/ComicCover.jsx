import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, Sparkles } from 'lucide-react';
import { useReducedMotionPref } from '../hooks/useReducedMotionPref';
import ComicPage from './ComicPage';

export default function ComicCover({
  book,
  firstPage = null,
  onStartReading,
  isOpening = false,
  onOpenComplete,
}) {
  const reducedMotion = useReducedMotionPref();
  const swipeStartX = useRef(null);
  const [swiping, setSwiping] = useState(false);

  const title = book?.title || 'BIRTHDAY CHRONICLES';
  const personName = book?.birthdayPersonName?.trim();
  const editionLabel = book?.editionLabel || 'COLLECTOR BIRTHDAY EDITION';
  const coverImage = book?.coverImage?.trim();

  const handlePointerDown = (e) => {
    if (isOpening || e.target.closest('button, a')) return;
    swipeStartX.current = e.clientX;
    setSwiping(true);
  };

  const handlePointerUp = (e) => {
    if (!swiping || swipeStartX.current === null || isOpening) return;
    const dx = e.clientX - swipeStartX.current;
    swipeStartX.current = null;
    setSwiping(false);
    if (dx < -45) {
      onStartReading?.();
    }
  };

  return (
    <div className="comic-cover-book-wrap">
      <div className="comic-cover-inside-reveal" aria-hidden="true" style={{ padding: 0, overflow: 'hidden' }}>
        {firstPage ? (
          <ComicPage page={firstPage} book={book} />
        ) : (
          <div style={{ padding: 24 }}>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.7rem',
                letterSpacing: '0.06em',
              }}
            >
              {title}
            </div>
            <p style={{ fontFamily: 'var(--font-comic)', fontWeight: 700, fontSize: '0.95rem' }}>
              Opening your birthday memory book...
            </p>
          </div>
        )}
      </div>

      <motion.div
        className="comic-cover-card"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          swipeStartX.current = null;
          setSwiping(false);
        }}
        initial={reducedMotion ? false : { opacity: 0, y: 24, scale: 0.96, rotate: -1 }}
        animate={
          isOpening
            ? reducedMotion
              ? { opacity: 0 }
              : { rotateY: -165, opacity: 0.96, scale: 1 }
            : { opacity: 1, y: 0, scale: 1, rotate: 0, rotateY: 0 }
        }
        transition={
          isOpening
            ? { duration: reducedMotion ? 0.15 : 0.65, ease: [0.42, 0.0, 0.22, 1.0] }
            : { duration: 0.5, ease: [0.22, 1, 0.36, 1] }
        }
        onAnimationComplete={() => {
          if (isOpening) onOpenComplete?.();
        }}
      >
        <div className="comic-cover-spine" aria-hidden="true" />

        <div className="comic-cover-topbar">
          <div className="comic-issue-box">
            <div style={{ fontSize: '0.68rem', lineHeight: 1 }}>ISSUE</div>
            <div style={{ fontSize: '1.25rem', lineHeight: 1.05 }}>#01</div>
          </div>
          <div className="comic-edition-banner">{editionLabel}</div>
        </div>

        <div className="comic-cover-title-wrap">
          <h1 className="comic-cover-title">{title}</h1>
          <div className="comic-cover-name-badge">
            {personName ? `STARRING: ${personName}` : '[ BIRTHDAY PERSON NAME PLACEHOLDER ]'}
          </div>
        </div>

        <div className="comic-cover-art-frame">
          {coverImage ? (
            <img src={coverImage} alt={title} />
          ) : (
            <div className="comic-cover-placeholder">
              <div className="comic-cover-placeholder-burst">
                <Sparkles size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                50 PAGES OF MEMORIES
              </div>
              <p
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-comic)',
                  fontWeight: 700,
                  fontSize: '0.86rem',
                }}
              >
                Tap Start Reading or swipe left to open the comic book.
              </p>
            </div>
          )}
        </div>

        <div className="comic-cover-bottom">
          <div className="comic-barcode-box">
            <div className="comic-barcode-lines" />
            <div>BIRTHDAY-COMIC-001</div>
          </div>

          <button
            type="button"
            className="comic-cta-btn"
            onClick={onStartReading}
            disabled={isOpening}
          >
            <BookOpen size={19} />
            START READING
          </button>
        </div>
      </motion.div>
    </div>
  );
}
