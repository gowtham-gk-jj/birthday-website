import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, ArrowLeft, Settings, Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router-dom';
import ComicPage from './ComicPage';
import { getOptimalPhotoUrl } from './ComicPanel';
import PageTurn from './PageTurn';
import BookNavigation from './BookNavigation';
import { PAGE_PHYSICS_CONFIG } from '../utils/pagePhysicsConfig';
import { prewarmPageTexture } from '../utils/pageTextureRenderer';
import { useKeyboardNav } from '../hooks/useKeyboardNav';
import { useReducedMotionPref } from '../hooks/useReducedMotionPref';
import { usePageSound } from '../hooks/usePageSound';

export default function ComicBook({ book, pages = [] }) {
  const containerRef = useRef(null);
  const frameRef = useRef(null);
  const dragRef = useRef(null);
  const progressRef = useRef(0);
  const gripYRef = useRef(0.25);
  const glRendererRef = useRef(null);
  const reducedMotion = useReducedMotionPref();

  const handleRendererReady = useCallback((renderer) => {
    glRendererRef.current = renderer;
  }, []);

  const {
    soundEnabled,
    volume,
    setVolume,
    toggleSound,
    playFlipSound,
    ensureAudioReady,
  } = usePageSound();

  const [isDesktopSpread, setIsDesktopSpread] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 960 : true
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [turnState, setTurnState] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onResize = () => setIsDesktopSpread(window.innerWidth >= 960);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const spreads = useMemo(() => {
    if (!isDesktopSpread) {
      return pages.map((p) => ({ left: p, right: null }));
    }
    const list = [];
    list.push({ left: null, right: pages[0] || null, isInsideCover: true });
    for (let i = 1; i < pages.length; i += 2) {
      list.push({
        left: pages[i] || null,
        right: pages[i + 1] || null,
      });
    }
    return list;
  }, [pages, isDesktopSpread]);

  const maxIndex = Math.max(0, spreads.length - 1);
  const safeIndex = Math.min(stepIndex, maxIndex);

  useEffect(() => {
    if (stepIndex > maxIndex) setStepIndex(maxIndex);
  }, [stepIndex, maxIndex]);

  // Preload photos AND pre-warm WebGL CanvasTextures for current, next, and previous spreads
  useEffect(() => {
    const targets = [
      spreads[safeIndex],
      spreads[safeIndex + 1],
      spreads[safeIndex - 1],
    ].filter(Boolean);

    const urls = [];
    for (const sp of targets) {
      for (const half of [sp.left, sp.right]) {
        if (!half?.panels) continue;
        for (const p of half.panels) {
          if (p.imageUrl) urls.push(getOptimalPhotoUrl(p.imageUrl));
        }
      }
    }
    urls.forEach((src) => {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      img.src = src;
    });

    const warmTextures = () => {
      const renderer = glRendererRef.current;
      for (const sp of targets) {
        if (sp.isInsideCover) {
          prewarmPageTexture(null, book, true, renderer);
        } else if (sp.left) {
          prewarmPageTexture(sp.left, book, false, renderer);
        }
        if (sp.right) {
          prewarmPageTexture(sp.right, book, false, renderer);
        }
      }
    };

    if (typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(warmTextures, { timeout: 350 });
      return () => window.cancelIdleCallback(idleId);
    }
    const timerId = window.setTimeout(warmTextures, 80);
    return () => window.clearTimeout(timerId);
  }, [safeIndex, spreads, book]);

  const resolveTurnPages = useCallback(
    (fromIdx, toIdx, direction) => {
      const fromSp = spreads[fromIdx] || { left: null, right: null };
      const toSp = spreads[toIdx] || { left: null, right: null };

      if (!isDesktopSpread) {
        if (direction === 'next') {
          return {
            frontPage: fromSp.left,
            backPage: toSp.left,
            frontIsInsideCover: Boolean(fromSp.isInsideCover),
            backIsInsideCover: Boolean(toSp.isInsideCover),
          };
        }
        return {
          frontPage: toSp.left,
          backPage: fromSp.left,
          frontIsInsideCover: Boolean(toSp.isInsideCover),
          backIsInsideCover: Boolean(fromSp.isInsideCover),
        };
      }

      if (direction === 'next') {
        return {
          frontPage: fromSp.right,
          backPage: toSp.left,
          frontIsInsideCover: false,
          backIsInsideCover: Boolean(toSp.isInsideCover),
        };
      }
      return {
        frontPage: fromSp.left,
        backPage: toSp.right,
        frontIsInsideCover: Boolean(fromSp.isInsideCover),
        backIsInsideCover: false,
      };
    },
    [spreads, isDesktopSpread]
  );

  const renderHalf = useCallback(
    (page, isInsideCover = false) => {
      if (isInsideCover) {
        return (
          <div className="comic-page-sheet comic-paper-surface">
            <div className="book-blank-inside">
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '2rem',
                  letterSpacing: '0.06em',
                  color: 'var(--comic-ink)',
                }}
              >
                {book?.title || 'BIRTHDAY CHRONICLES'}
              </div>
              <p style={{ fontFamily: 'var(--font-comic)', fontWeight: 700, maxWidth: 280 }}>
                {book?.birthdayPersonName
                  ? `A Special Interactive Comic Book for ${book.birthdayPersonName}`
                  : '[ BIRTHDAY EDITION DEDICATION ]'}
              </p>
              <div
                style={{
                  marginTop: 12,
                  border: '2px solid #111',
                  background: 'var(--comic-yellow)',
                  padding: '6px 14px',
                  fontFamily: 'var(--font-display)',
                  letterSpacing: '0.06em',
                }}
              >
                TURN THE PAGE TO BEGIN →
              </div>
            </div>
          </div>
        );
      }
      return (
        <ComicPage
          page={page}
          book={book}
          onReplay={() => {
            playFlipSound('prev');
            setStepIndex(0);
          }}
        />
      );
    },
    [book, playFlipSound]
  );

  const turnTo = useCallback(
    (targetIdx, direction) => {
      if (turnState || targetIdx < 0 || targetIdx > maxIndex || targetIdx === safeIndex) {
        return;
      }

      ensureAudioReady();
      playFlipSound(direction);

      if (reducedMotion) {
        setStepIndex(targetIdx);
        return;
      }

      const pagesMeta = resolveTurnPages(safeIndex, targetIdx, direction);
      progressRef.current = 0.0;
      gripYRef.current = 0.25;
      setTurnState({
        direction,
        fromIndex: safeIndex,
        toIndex: targetIdx,
        ...pagesMeta,
        releaseState: { targetProgress: 1, cancelled: false, initialVelocity: 0.65 },
      });
    },
    [turnState, maxIndex, safeIndex, reducedMotion, ensureAudioReady, playFlipSound, resolveTurnPages]
  );

  const handleNext = useCallback(() => turnTo(safeIndex + 1, 'next'), [turnTo, safeIndex]);
  const handlePrev = useCallback(() => turnTo(safeIndex - 1, 'prev'), [turnTo, safeIndex]);
  const handleFirst = useCallback(() => {
    if (!turnState && safeIndex !== 0) {
      playFlipSound('prev');
      setStepIndex(0);
    }
  }, [turnState, safeIndex, playFlipSound]);
  const handleLast = useCallback(() => {
    if (!turnState && safeIndex !== maxIndex) {
      playFlipSound('next');
      setStepIndex(maxIndex);
    }
  }, [turnState, safeIndex, maxIndex, playFlipSound]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen permission errors
    }
  }, []);

  useKeyboardNav({
    onNext: handleNext,
    onPrev: handlePrev,
    onFirst: handleFirst,
    onLast: handleLast,
    onToggleFullscreen: toggleFullscreen,
  });

  // Pointer-captured real-time drag-to-curl with velocity-seeded spring release
  const onPointerDown = (e) => {
    if (turnState || reducedMotion) return;
    if (e.target.closest('button, a, input, select, .final-message-box')) return;
    if (window.getSelection && window.getSelection().toString().length > 0) return;

    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return;

    ensureAudioReady();
    try {
      frameRef.current?.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore unsupported capture
    }

    const normY = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    gripYRef.current = normY;

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastProgress: 0,
      lastTime: performance.now(),
      velocity: 0,
      rectLeft: rect.left,
      rectTop: rect.top,
      width: rect.width,
      height: rect.height,
      activeDirection: null,
    };
  };

  const onPointerMove = (e) => {
    const info = dragRef.current;
    if (!info || e.pointerId !== info.pointerId) return;
    if (turnState && turnState.releaseState) return;

    info.lastX = e.clientX;
    const dx = e.clientX - info.startX;
    const dy = e.clientY - info.startY;

    if (!info.activeDirection) {
      if (Math.abs(dx) < 10 || Math.abs(dy) > Math.abs(dx)) return;
      const dir = dx < 0 ? 'next' : 'prev';
      if ((dir === 'next' && safeIndex >= maxIndex) || (dir === 'prev' && safeIndex <= 0)) {
        return;
      }
      const targetIdx = dir === 'next' ? safeIndex + 1 : safeIndex - 1;
      const pagesMeta = resolveTurnPages(safeIndex, targetIdx, dir);
      info.activeDirection = dir;
      progressRef.current = 0;
      setTurnState({
        direction: dir,
        fromIndex: safeIndex,
        toIndex: targetIdx,
        ...pagesMeta,
        releaseState: null,
      });
    }

    const pageSpan = isDesktopSpread ? info.width / 2 : info.width;
    const rawProgress = Math.abs(dx) / Math.max(120, pageSpan * PAGE_PHYSICS_CONFIG.dragResistance);
    const nextProgress = Math.min(0.98, Math.max(0, rawProgress));

    const now = performance.now();
    const dt = Math.max(0.008, (now - info.lastTime) / 1000);
    // Smooth instantaneous velocity estimate
    const instantVel = (nextProgress - info.lastProgress) / dt;
    info.velocity = info.velocity * 0.45 + instantVel * 0.55;
    info.lastProgress = nextProgress;
    info.lastTime = now;

    // Direct ref mutation: zero React re-renders during drag!
    progressRef.current = nextProgress;
    gripYRef.current = Math.max(0, Math.min(1, 1 - (e.clientY - info.rectTop) / info.height));
  };

  const onPointerUpOrCancel = (e) => {
    const info = dragRef.current;
    if (!info) return;
    dragRef.current = null;

    try {
      frameRef.current?.releasePointerCapture?.(info.pointerId);
    } catch {
      // Ignore release errors
    }

    if (!info.activeDirection) {
      if (e?.type === 'pointerup') {
        const moved = Math.abs((info.lastX ?? info.startX) - info.startX);
        if (moved < 10 && info.width > 0) {
          const relX = (info.startX - info.rectLeft) / info.width;
          if (relX >= 0.82 && safeIndex < maxIndex) {
            handleNext();
          } else if (relX <= 0.18 && safeIndex > 0) {
            handlePrev();
          }
        }
      }
      return;
    }

    const { releaseDistanceThreshold, releaseVelocityThreshold } = PAGE_PHYSICS_CONFIG;
    const shouldComplete =
      progressRef.current >= releaseDistanceThreshold ||
      (progressRef.current >= 0.12 && info.velocity >= releaseVelocityThreshold);

    if (shouldComplete) {
      playFlipSound(info.activeDirection);
    }

    const clampedVel = Math.max(-2.5, Math.min(3.5, info.velocity));
    setTurnState((prev) =>
      prev
        ? {
            ...prev,
            releaseState: {
              targetProgress: shouldComplete ? 1 : 0,
              cancelled: !shouldComplete,
              initialVelocity: clampedVel,
            },
          }
        : null
    );
  };

  const handleTurnComplete = useCallback(
    (completed) => {
      setTurnState((prev) => {
        if (completed && prev) {
          setStepIndex(prev.toIndex);
        }
        return null;
      });
      progressRef.current = 0;
    },
    []
  );

  const activeSpread = spreads[safeIndex] || { left: null, right: null };
  const targetSpread = turnState ? spreads[turnState.toIndex] : null;

  let staticLeft;
  let staticRight = null;

  if (!isDesktopSpread) {
    if (turnState?.direction === 'next' && targetSpread) {
      staticLeft = renderHalf(targetSpread.left, targetSpread.isInsideCover);
    } else {
      staticLeft = renderHalf(activeSpread.left, activeSpread.isInsideCover);
    }
  } else {
    staticLeft =
      turnState?.direction === 'prev' && targetSpread
        ? renderHalf(targetSpread.left, targetSpread.isInsideCover)
        : renderHalf(activeSpread.left, activeSpread.isInsideCover);

    staticRight =
      turnState?.direction === 'next' && targetSpread
        ? renderHalf(targetSpread.right)
        : renderHalf(activeSpread.right);
  }

  const leafFrontDom = turnState
    ? renderHalf(turnState.frontPage, turnState.frontIsInsideCover)
    : null;
  const leafBackDom = turnState
    ? renderHalf(turnState.backPage, turnState.backIsInsideCover)
    : null;

  const currentLabel = useMemo(() => {
    if (pages.length === 0) return 'NO PAGES';
    if (!isDesktopSpread) {
      return `PAGE ${safeIndex + 1} OF ${pages.length}`;
    }
    const leftNum = activeSpread.left?.pageNumber;
    const rightNum = activeSpread.right?.pageNumber;
    if (leftNum && rightNum) return `PAGES ${leftNum}–${rightNum} OF ${pages.length}`;
    if (rightNum) return `COVER / PAGE ${rightNum} OF ${pages.length}`;
    if (leftNum) return `PAGE ${leftNum} OF ${pages.length}`;
    return `SPREAD ${safeIndex + 1} OF ${spreads.length}`;
  }, [pages.length, isDesktopSpread, safeIndex, activeSpread, spreads.length]);

  const isAnimating = Boolean(turnState && turnState.releaseState);

  return (
    <div ref={containerRef} className="reader-shell halftone-bg">
      <header className="reader-topbar">
        <Link to="/" className="reader-brand-link">
          <ArrowLeft size={17} />
          COVER
        </Link>

        <div className="reader-toolbar-actions">
          <div className="reader-sound-group" title="Page-flip sound controls">
            <button
              type="button"
              className="reader-icon-btn"
              style={{ boxShadow: 'none', border: 'none', padding: '4px 8px' }}
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Mute page flip sounds' : 'Enable page flip sounds'}
            >
              {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              {soundEnabled ? 'Sound On' : 'Muted'}
            </button>
            {soundEnabled && (
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="reader-volume-slider"
                aria-label="Sound volume"
              />
            )}
          </div>

          <Link to="/admin" className="reader-icon-btn">
            <Settings size={15} />
            Admin
          </Link>

          <button
            type="button"
            className="reader-icon-btn"
            onClick={toggleFullscreen}
            title="Toggle Fullscreen (F)"
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            {isFullscreen ? 'Exit' : 'Fullscreen'}
          </button>
        </div>
      </header>

      <main className="book-stage">
        <div
          ref={frameRef}
          className={`book-spread-frame ${!isDesktopSpread ? 'single-mode' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUpOrCancel}
          onPointerCancel={onPointerUpOrCancel}
        >
          <div className={`book-half ${isDesktopSpread ? 'book-half-left' : ''}`}>
            {staticLeft}
          </div>

          {isDesktopSpread && (
            <>
              <div className="book-spine-crease" />
              <div className="book-half book-half-right">{staticRight}</div>
            </>
          )}

          {/* Persistent single WebGL context — NEVER recreated between page turns */}
          <PageTurn
            turnState={turnState}
            book={book}
            isSingleMode={!isDesktopSpread}
            progressRef={progressRef}
            gripYRef={gripYRef}
            frontContent={leafFrontDom}
            backContent={leafBackDom}
            onRendererReady={handleRendererReady}
            onComplete={handleTurnComplete}
          />
        </div>
      </main>

      <BookNavigation
        currentLabel={currentLabel}
        canPrev={safeIndex > 0 && !isAnimating}
        canNext={safeIndex < maxIndex && !isAnimating}
        onFirst={handleFirst}
        onPrev={handlePrev}
        onNext={handleNext}
        onLast={handleLast}
      />
    </div>
  );
}
