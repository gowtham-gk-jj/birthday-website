import { useCallback, useEffect, useRef, useState } from 'react';

const SESSION_SOUND_KEY = 'comic_sound_enabled';
const SESSION_VOLUME_KEY = 'comic_sound_volume';

/**
 * Generates realistic soft paper-flip sound effects using the Web Audio API.
 * Never autoplays before user gesture; remembers session preferences.
 */
export const usePageSound = () => {
  const ctxRef = useRef(null);
  const noiseBufferRef = useRef(null);

  const [soundEnabled, setSoundEnabled] = useState(() => {
    const saved = sessionStorage.getItem(SESSION_SOUND_KEY);
    return saved === null ? true : saved === 'true';
  });

  const [volume, setVolume] = useState(() => {
    const saved = sessionStorage.getItem(SESSION_VOLUME_KEY);
    const parsed = saved !== null ? Number(saved) : 0.45;
    return Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0.45;
  });

  useEffect(() => {
    sessionStorage.setItem(SESSION_SOUND_KEY, String(soundEnabled));
  }, [soundEnabled]);

  useEffect(() => {
    sessionStorage.setItem(SESSION_VOLUME_KEY, String(volume));
  }, [volume]);

  const ensureAudioReady = useCallback(() => {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!ctxRef.current) {
      ctxRef.current = new AudioCtx();
    }
    if (ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {});
    }

    if (!noiseBufferRef.current) {
      const ctx = ctxRef.current;
      const sampleRate = ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.28);
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      noiseBufferRef.current = buffer;
    }

    return ctxRef.current;
  }, []);

  const playFlipSound = useCallback(
    (direction = 'next') => {
      if (!soundEnabled || volume <= 0) return;

      const ctx = ensureAudioReady();
      if (!ctx || !noiseBufferRef.current) return;

      const now = ctx.currentTime;
      const duration = direction === 'next' ? 0.19 : 0.21;

      const source = ctx.createBufferSource();
      source.buffer = noiseBufferRef.current;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(1.4, now);

      if (direction === 'next') {
        filter.frequency.setValueAtTime(900, now);
        filter.frequency.exponentialRampToValueAtTime(2400, now + duration);
      } else {
        filter.frequency.setValueAtTime(1900, now);
        filter.frequency.exponentialRampToValueAtTime(700, now + duration);
      }

      const gain = ctx.createGain();
      const peakGain = Math.max(0.01, volume * 0.22);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      source.start(now);
      source.stop(now + duration + 0.02);
    },
    [soundEnabled, volume, ensureAudioReady]
  );

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) ensureAudioReady();
      return next;
    });
  }, [ensureAudioReady]);

  return {
    soundEnabled,
    volume,
    setVolume,
    toggleSound,
    playFlipSound,
    ensureAudioReady,
  };
};
