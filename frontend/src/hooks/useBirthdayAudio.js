import { useCallback, useEffect, useRef, useState } from 'react';

const SONG_URL = '/audio/Pirai-Thedum.mp3';

/**
 * Verified continuous excerpts from Pirai-Thedum.mp3 (total duration: 5:32.80).
 * Romantic Charanam 1 (02:20–02:51) is intentionally skipped for a family tribute.
 */
export const PIRAI_EXCERPT_PLAN = {
  intro: { start: 22.0, gain: 0.52, fadeMs: 1200 },       // 00:22.0 -> delicate harp/piano tail into Pallavi at 00:24
  nicknames: { start: 24.5, gain: 0.88, fadeMs: 900 },    // 00:24.5 -> Pallavi + tender pre-chorus across Ch 1–5
  revealLead: { start: 68.2, gain: 0.85, fadeMs: 950 },   // 01:08.2 -> "Naan un thaayum allava?" builds into 01:12 drop
  revealPeak: { start: 72.0, gain: 1.0, fadeMs: 380 },    // 01:12.0 -> soaring chorus climax on spotlight reveal
  letter: { start: null, gain: 0.34, fadeMs: 950 },       // Keeps playing smoothly, ducked softly while reading letter
  gift: { start: 187.2, gain: 0.96, fadeMs: 900 },        // 03:07.2 -> emotional chorus reprise swells as gift opens
  celebration: { start: null, gain: 0.48, fadeMs: 1200 }, // Plays gently across the 30s celebration; fades out at exit
};

/**
 * Synchronized dual-deck HTMLAudio crossfade controller for Pirai-Thedum.mp3,
 * paired with gentle low-volume Web Audio SFX (sparkle, flower-bloom, gift open).
 */
export const useBirthdayAudio = () => {
  const ctxRef = useRef(null);
  const decksRef = useRef([null, null]); // Dual audio elements for click-free crossfades
  const activeDeckIdxRef = useRef(0);
  const deckGainRef = useRef([0, 0]);
  const targetDeckGainRef = useRef([0, 0]);
  const fadeStateRef = useRef([null, null]);
  const rafRef = useRef(null);
  const activeStageRef = useRef('intro');
  const stageEnteredAtRef = useRef(Date.now());
  const userMutedRef = useRef(false);
  const mountedRef = useRef(true);

  const [soundEnabled, setSoundEnabled] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [volume, setVolumeState] = useState(0.65);

  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const enabledRef = useRef(soundEnabled);
  enabledRef.current = soundEnabled;

  // Apply master volume to both decks immediately without disturbing fade curves
  const applyDeckVolumes = useCallback(() => {
    const master = userMutedRef.current ? 0 : Math.max(0, Math.min(1, volumeRef.current));
    decksRef.current.forEach((audio, idx) => {
      if (!audio) return;
      const g = Math.max(0, Math.min(1, deckGainRef.current[idx] * master));
      audio.volume = g;
    });
  }, []);

  const stopFadeLoopIfIdle = useCallback(() => {
    if (!fadeStateRef.current[0] && !fadeStateRef.current[1] && rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const tickFades = useCallback(
    (now) => {
      let anyActive = false;
      [0, 1].forEach((idx) => {
        const st = fadeStateRef.current[idx];
        if (!st) return;
        const elapsed = now - st.startTime;
        const t = st.duration <= 0 ? 1 : Math.min(1, Math.max(0, elapsed / st.duration));
        // Smooth cosine easing for natural musical fades
        const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
        deckGainRef.current[idx] = st.from + (st.to - st.from) * eased;
        if (t >= 1) {
          fadeStateRef.current[idx] = null;
          if (st.pauseOnEnd) {
            const audio = decksRef.current[idx];
            if (audio) audio.pause();
          }
        } else {
          anyActive = true;
        }
      });

      applyDeckVolumes();

      if (anyActive && mountedRef.current) {
        rafRef.current = window.requestAnimationFrame(tickFades);
      } else {
        rafRef.current = null;
      }
    },
    [applyDeckVolumes]
  );

  const rampDeck = useCallback(
    (idx, toGain, durationMs, pauseOnEnd = false) => {
      targetDeckGainRef.current[idx] = toGain;
      fadeStateRef.current[idx] = {
        from: deckGainRef.current[idx],
        to: toGain,
        startTime: performance.now(),
        duration: durationMs,
        pauseOnEnd,
      };
      if (!rafRef.current && mountedRef.current) {
        rafRef.current = window.requestAnimationFrame(tickFades);
      }
    },
    [tickFades]
  );

  const ensureDecks = useCallback(() => {
    if (typeof window === 'undefined') return decksRef.current;
    if (!decksRef.current[0]) {
      const makeDeck = () => {
        const audio = new Audio(SONG_URL);
        audio.preload = 'auto';
        audio.loop = false;
        audio.volume = 0;
        // If a long 30s message outlives the end of the file, smoothly restart the current excerpt
        audio.addEventListener('ended', () => {
          if (!mountedRef.current || userMutedRef.current) return;
          const idx = decksRef.current.indexOf(audio);
          if (idx !== activeDeckIdxRef.current) return;
          const stage = activeStageRef.current;
          const fallbackStart =
            PIRAI_EXCERPT_PLAN[stage]?.start ?? (stage === 'letter' ? 72.0 : stage === 'celebration' ? 187.2 : 24.5);
          try {
            audio.currentTime = fallbackStart;
            audio.play().catch(() => {});
          } catch {
            // Ignore seek failure
          }
        });
        return audio;
      };
      decksRef.current = [makeDeck(), makeDeck()];
    }
    return decksRef.current;
  }, []);

  const ensureContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctxRef.current) ctxRef.current = new AudioCtx();
    if (ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  }, []);

  const attemptPlayStage = useCallback(
    (stageKey, { fromUserGesture = false, forceSeek = false, offsetSec = 0 } = {}) => {
      if (userMutedRef.current && !fromUserGesture) return;
      const plan = PIRAI_EXCERPT_PLAN[stageKey] || PIRAI_EXCERPT_PLAN.intro;
      const decks = ensureDecks();
      const curIdx = activeDeckIdxRef.current;
      const curAudio = decks[curIdx];
      if (!curAudio) return;

      // In-place gain adjustment when continuing the current excerpt seamlessly
      if (plan.start === null && !forceSeek) {
        if (!curAudio.paused) {
          rampDeck(curIdx, plan.gain, plan.fadeMs, plan.gain === 0);
        }
        return;
      }

      const desiredTime = Math.max(0, (plan.start ?? 24.5) + offsetSec);

      // Avoid restarting if the active deck is already playing smoothly near this cue
      if (
        !forceSeek &&
        !curAudio.paused &&
        Math.abs(curAudio.currentTime - desiredTime) < 1.8
      ) {
        rampDeck(curIdx, plan.gain, plan.fadeMs, plan.gain === 0);
        return;
      }

      const nextIdx = curIdx === 0 ? 1 : 0;
      const nextAudio = decks[nextIdx];
      if (!nextAudio) return;

      const startNext = () => {
        if (!mountedRef.current || (userMutedRef.current && !fromUserGesture)) return;
        try {
          nextAudio.currentTime = desiredTime;
        } catch {
          // Ignore seek errors before metadata is ready
        }
        deckGainRef.current[nextIdx] = 0;
        nextAudio.volume = 0;

        const playPromise = nextAudio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              if (!mountedRef.current || userMutedRef.current) {
                nextAudio.pause();
                return;
              }
              activeDeckIdxRef.current = nextIdx;
              setSoundEnabled(true);
              enabledRef.current = true;
              setAutoplayBlocked(false);

              if (!curAudio.paused) {
                rampDeck(curIdx, 0, Math.min(plan.fadeMs, 950), true);
              }
              rampDeck(nextIdx, plan.gain, plan.fadeMs, false);
            })
            .catch(() => {
              if (!mountedRef.current) return;
              // Browser autoplay policy requires first user gesture
              setSoundEnabled(false);
              enabledRef.current = false;
              setAutoplayBlocked(true);
            });
        }
      };

      if (nextAudio.readyState >= 1) {
        startNext();
      } else {
        const onReady = () => {
          nextAudio.removeEventListener('loadedmetadata', onReady);
          startNext();
        };
        nextAudio.addEventListener('loadedmetadata', onReady, { once: true });
        nextAudio.load();
        // Still attempt play right away inside a user gesture so Safari/Chrome unlock audio
        if (fromUserGesture) startNext();
      }
    },
    [ensureDecks, rampDeck]
  );

  // Public API: notify audio controller of cinematic stage changes
  const setMusicStage = useCallback(
    (stageKey, opts = {}) => {
      const normalized =
        stageKey === 1 || stageKey === 2 || stageKey === 3 || stageKey === 4 || stageKey === 5
          ? 'nicknames'
          : stageKey;

      // Ignore repeated chapter calls during continuous Pallavi/pre-chorus section
      if (normalized === 'nicknames' && activeStageRef.current === 'nicknames' && !opts.forceSeek) {
        return;
      }
      // Avoid duplicate seeks when mount/replay already initiated this exact stage
      if (normalized === activeStageRef.current && !opts.forceSeek && Date.now() - stageEnteredAtRef.current < 350) {
        return;
      }

      activeStageRef.current = normalized;
      stageEnteredAtRef.current = Date.now();
      if (userMutedRef.current) return;
      attemptPlayStage(normalized, opts);
    },
    [attemptPlayStage]
  );

  const stopMusic = useCallback(
    (fadeMs = 500) => {
      [0, 1].forEach((idx) => {
        const audio = decksRef.current[idx];
        if (audio && !audio.paused) {
          rampDeck(idx, 0, fadeMs, true);
        }
      });
    },
    [rampDeck]
  );

  // Gentle, low-volume Web Audio SFX (layered delicately below Pirai Thedum)
  const playTone = useCallback((freq, duration = 0.45, delay = 0, type = 'sine', gainScale = 0.06) => {
    if (!enabledRef.current || userMutedRef.current || volumeRef.current <= 0) return;
    const ctx = ctxRef.current;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    const peak = Math.max(0.002, volumeRef.current * gainScale * 0.42);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }, []);

  const playSparkle = useCallback(
    (index = 0) => {
      const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      const base = pentatonic[index % pentatonic.length];
      playTone(base, 0.3, 0, 'triangle', 0.055);
      playTone(base * 1.5, 0.34, 0.06, 'sine', 0.035);
    },
    [playTone]
  );

  const playFlowerBloom = useCallback(() => {
    playTone(659.25, 0.42, 0, 'sine', 0.032);
    playTone(880.0, 0.46, 0.07, 'sine', 0.028);
  }, [playTone]);

  const playSceneChange = useCallback(() => {
    playTone(392.0, 0.55, 0, 'triangle', 0.04);
    playTone(587.33, 0.65, 0.09, 'sine', 0.035);
  }, [playTone]);

  const playRevealFanfare = useCallback(() => {
    playTone(523.25, 0.9, 0.05, 'triangle', 0.055);
    playTone(783.99, 1.0, 0.14, 'sine', 0.048);
  }, [playTone]);

  const playGiftOpen = useCallback(() => {
    const arp = [523.25, 659.25, 783.99, 1046.5];
    arp.forEach((f, i) => playTone(f, 0.65, i * 0.07, 'triangle', 0.055));
  }, [playTone]);

  const setVolume = useCallback(
    (next) => {
      const clamped = Math.max(0, Math.min(1, Number(next)));
      setVolumeState(clamped);
      volumeRef.current = clamped;
      applyDeckVolumes();
    },
    [applyDeckVolumes]
  );

  const toggleSound = useCallback(() => {
    if (enabledRef.current && !userMutedRef.current) {
      userMutedRef.current = true;
      setSoundEnabled(false);
      enabledRef.current = false;
      stopMusic(280);
    } else {
      userMutedRef.current = false;
      ensureContext();
      const stage = activeStageRef.current;
      const plan = PIRAI_EXCERPT_PLAN[stage] || PIRAI_EXCERPT_PLAN.intro;
      const curAudio = decksRef.current[activeDeckIdxRef.current];
      const elapsedSec = Math.max(0, (Date.now() - stageEnteredAtRef.current) / 1000);

      // Resume seamlessly if paused during the current excerpt
      if (curAudio && plan.start === null && curAudio.currentTime > 0) {
        curAudio
          .play()
          .then(() => {
            if (!mountedRef.current || userMutedRef.current) return;
            setSoundEnabled(true);
            enabledRef.current = true;
            setAutoplayBlocked(false);
            rampDeck(activeDeckIdxRef.current, plan.gain > 0 ? plan.gain : 0.75, 400, false);
          })
          .catch(() => {});
        return;
      }

      const stageToPlay = stage === 'celebration' ? 'gift' : stage;
      const safeOffset = stageToPlay === 'nicknames' ? Math.min(elapsedSec, 34) : 0;
      attemptPlayStage(stageToPlay, {
        fromUserGesture: true,
        forceSeek: true,
        offsetSec: safeOffset,
      });
    }
  }, [attemptPlayStage, ensureContext, rampDeck, stopMusic]);

  // Attempt autoplay softly on mount, and unlock gracefully on first user gesture if blocked
  useEffect(() => {
    mountedRef.current = true;
    ensureDecks();
    attemptPlayStage('intro');

    const handleFirstGesture = (ev) => {
      // Skip button or explicit mute button controls audio itself
      if (ev.target?.closest?.('.bw-sound-pill') || ev.target?.closest?.('[data-skip-intro]')) {
        return;
      }
      if (userMutedRef.current || enabledRef.current) return;
      ensureContext();
      const elapsedSec = Math.max(0, (Date.now() - stageEnteredAtRef.current) / 1000);
      const st = activeStageRef.current;
      if (st === 'celebration') return;
      const safeOffset =
        st === 'nicknames' ? Math.min(elapsedSec, 34) : st === 'intro' ? Math.min(elapsedSec, 2.5) : 0;
      attemptPlayStage(st === 'letter' ? 'revealPeak' : st, {
        fromUserGesture: true,
        offsetSec: safeOffset,
      });
    };

    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture);

    return () => {
      mountedRef.current = false;
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
      stopFadeLoopIfIdle();
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      decksRef.current.forEach((audio) => {
        if (audio) {
          audio.pause();
          audio.src = '';
        }
      });
      decksRef.current = [null, null];
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };
  }, [attemptPlayStage, ensureContext, ensureDecks, stopFadeLoopIfIdle]);

  return {
    soundEnabled,
    autoplayBlocked,
    volume,
    setVolume,
    toggleSound,
    setMusicStage,
    stopMusic,
    playSparkle,
    playFlowerBloom,
    playSceneChange,
    playGiftOpen,
    playRevealFanfare,
  };
};
