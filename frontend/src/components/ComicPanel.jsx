import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Image as ImageIcon, RefreshCw } from 'lucide-react';
import { useReducedMotionPref } from '../hooks/useReducedMotionPref';

export const getOptimalPhotoUrl = (url) => {
  if (!url) return '';
  if (
    url.includes('res.cloudinary.com') &&
    url.includes('/image/upload/') &&
    !url.includes('/f_auto')
  ) {
    return url.replace('/image/upload/', '/image/upload/f_auto,q_auto:best,w_1400,c_limit/');
  }
  return url;
};

export default function ComicPanel({
  panel,
  index,
  onClick,
  isSelected = false,
}) {
  const reducedMotion = useReducedMotionPref();
  const panelRef = useRef(null);
  const imgRef = useRef(null);

  const rawUrl = panel?.imageUrl || '';
  const optimalUrl = getOptimalPhotoUrl(rawUrl);

  const [retryCount, setRetryCount] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [fitMode, setFitMode] = useState('cover');

  const displayUrl =
    retryCount === 0
      ? optimalUrl
      : retryCount === 1
        ? rawUrl
        : `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}r=${retryCount}`;

  const hasImage = Boolean(rawUrl);

  const updateFitFromImage = useCallback((img) => {
    const box = panelRef.current?.getBoundingClientRect();
    if (!box || !box.width || !box.height || !img?.naturalWidth || !img?.naturalHeight) return;
    const panelAspect = box.width / box.height;
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const aspectMismatch = Math.abs(Math.log(panelAspect / imgAspect));
    setFitMode(aspectMismatch > 0.42 ? 'contain' : 'cover');
  }, []);

  useEffect(() => {
    setRetryCount(0);
    setFailed(false);
    setLoaded(false);
    setFitMode('cover');
  }, [rawUrl]);

  // Immediately mark cached/preloaded images as loaded before paint (prevents blank 3D faces)
  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
      setFailed(false);
      updateFitFromImage(img);
    }
  }, [displayUrl, updateFitFromImage]);

  const handleImageLoad = (e) => {
    setLoaded(true);
    setFailed(false);
    updateFitFromImage(e.currentTarget);
  };

  const handleImageError = () => {
    if (retryCount < 2 && rawUrl) {
      console.warn(`[ComicPanel] Retry ${retryCount + 1} for image: ${displayUrl}`);
      setRetryCount((c) => c + 1);
    } else {
      console.error(`[ComicPanel] Failed to load image after retries: ${rawUrl}`);
      setFailed(true);
      setLoaded(false);
    }
  };

  const handleManualRetry = (e) => {
    e.stopPropagation();
    setFailed(false);
    setLoaded(false);
    setRetryCount((c) => c + 1);
  };

  const resolvedPosition =
    panel?.objectPosition && panel.objectPosition !== '50% 50%'
      ? panel.objectPosition
      : '50% 22%';

  return (
    <motion.div
      ref={panelRef}
      className={`comic-panel panel-slot-${index}`}
      onClick={onClick}
      style={{
        cursor: onClick ? 'pointer' : 'default',
        outline: isSelected ? '3px solid #ffd400' : 'none',
        outlineOffset: isSelected ? '-3px' : '0',
      }}
      initial={reducedMotion ? false : { opacity: 0.92 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
    >
      {panel?.showPanelNumber !== false && (
        <span className="comic-panel-number">{panel?.panelNumber ?? index + 1}</span>
      )}

      {hasImage ? (
        failed ? (
          <div className="comic-panel-placeholder" style={{ gap: 6 }}>
            <AlertCircle size={20} color="#e62429" />
            <div style={{ fontSize: '0.72rem', fontFamily: 'var(--font-comic)', fontWeight: 700 }}>
              Photo could not load
            </div>
            <button
              type="button"
              onClick={handleManualRetry}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 8px',
                fontSize: '0.7rem',
                fontWeight: 700,
                background: '#ffd400',
                border: '2px solid #111',
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={11} />
              Retry
            </button>
          </div>
        ) : (
          <>
            {!loaded && <div className="comic-panel-shimmer" aria-hidden="true" />}
            <img
              ref={imgRef}
              src={displayUrl}
              alt={`Comic panel ${index + 1}`}
              decoding="async"
              onLoad={handleImageLoad}
              onError={handleImageError}
              className={`comic-panel-img ${fitMode === 'contain' ? 'fit-contain' : 'fit-cover'}`}
              style={{
                opacity: loaded ? 1 : 0,
                objectPosition: fitMode === 'cover' ? resolvedPosition : '50% 50%',
                transform: fitMode === 'cover' ? `scale(${panel.cropZoom || 1})` : 'none',
              }}
            />
          </>
        )
      ) : (
        <div className="comic-panel-placeholder">
          <ImageIcon size={22} strokeWidth={2.2} style={{ marginBottom: 4, opacity: 0.7 }} />
          <div className="comic-panel-placeholder-tag">PANEL {index + 1}</div>
          <div style={{ fontSize: '0.72rem', fontFamily: 'var(--font-comic)', fontWeight: 700 }}>
            Image Placeholder
          </div>
        </div>
      )}
    </motion.div>
  );
}
