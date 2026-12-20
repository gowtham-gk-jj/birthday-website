import { useEffect } from 'react';

export const useKeyboardNav = ({ onNext, onPrev, onFirst, onLast, onToggleFullscreen }) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNext?.();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onPrev?.();
      } else if (e.key === 'Home') {
        e.preventDefault();
        onFirst?.();
      } else if (e.key === 'End') {
        e.preventDefault();
        onLast?.();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        onToggleFullscreen?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onNext, onPrev, onFirst, onLast, onToggleFullscreen]);
};
