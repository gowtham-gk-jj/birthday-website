import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FastForward, Volume2, VolumeX } from 'lucide-react';
import BirthdayEffects from './BirthdayEffects';
import NicknameSequence from './NicknameSequence';
import BirthdayReveal from './BirthdayReveal';
import BirthdayLetterReveal from './BirthdayLetterReveal';
import GiftBoxReveal from './GiftBoxReveal';
import BirthdayCelebration from './BirthdayCelebration';
import { MESSAGE_READ_DURATION, mergeIntroStory } from '../../utils/birthdayIntroDefaults';
import { useBirthdayAudio } from '../../hooks/useBirthdayAudio';
import { useReducedMotionPref } from '../../hooks/useReducedMotionPref';

/**
 * Phase 14 Emotional Birthday Storytelling & Cinematic Experience.
 * Sequence:
 *   opening -> 5 chapters (3 nicknames + reflection msg each)
 *           -> golden spotlight HAPPY BIRTHDAY PAPA!
 *           -> heartfelt sealed envelope & rising birthday letter
 *           -> animated gift box opening
 *           -> final celebration -> automatic smooth fade to Comic Cover.
 */
export default function BirthdayWelcome({ book, onFinish }) {
  const reducedMotion = useReducedMotionPref();
  const story = mergeIntroStory(book?.introStory);

  const [stage, setStage] = useState('intro'); // intro | nicknames | reveal | letter | gift | celebration
  const [sceneId, setSceneId] = useState(1);
  const [runKey, setRunKey] = useState(0);
  const [exiting, setExiting] = useState(false);

  const {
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
  } = useBirthdayAudio();

  useEffect(() => {
    if (stage !== 'intro' || exiting) return undefined;
    setMusicStage('intro');
    const entranceMs = reducedMotion ? 0 : 650;
    const t = window.setTimeout(
      () => setStage('nicknames'),
      entranceMs + MESSAGE_READ_DURATION
    );
    return () => window.clearTimeout(t);
  }, [stage, exiting, runKey, reducedMotion, setMusicStage]);

  const handleNicknameChange = useCallback(
    (idx) => {
      playSparkle(idx);
      playFlowerBloom();
    },
    [playSparkle, playFlowerBloom]
  );

  const handleSceneChange = useCallback(
    (nextScene) => {
      setSceneId(nextScene);
      setMusicStage('nicknames');
      playSceneChange();
    },
    [setMusicStage, playSceneChange]
  );

  const handleNicknamesComplete = useCallback(() => {
    setSceneId('spotlight');
    setStage('reveal');
    setMusicStage('revealLead');
  }, [setMusicStage]);

  const handleSpotlightStart = useCallback(() => {
    setMusicStage('revealPeak');
    playRevealFanfare();
  }, [setMusicStage, playRevealFanfare]);

  const handleRevealComplete = useCallback(() => {
    setSceneId(4);
    setMusicStage('letter');
    setStage('letter');
  }, [setMusicStage]);

  const handleLetterComplete = useCallback(() => {
    setSceneId(5);
    setMusicStage('gift');
    setStage('gift');
  }, [setMusicStage]);

  const handleGiftComplete = useCallback(() => {
    setSceneId(5);
    setMusicStage('celebration');
    setStage('celebration');
  }, [setMusicStage]);

  const handleReplay = useCallback(() => {
    setExiting(false);
    setSceneId(1);
    setRunKey((k) => k + 1);
    setStage('intro');
    setMusicStage('intro', { forceSeek: true });
  }, [setMusicStage]);

  const handleCelebrationFadeOut = useCallback(() => {
    stopMusic(4200);
  }, [stopMusic]);

  const handleExitToCover = useCallback(() => {
    if (exiting) return;
    setExiting(true);
    stopMusic(550);
    window.setTimeout(() => onFinish?.(), 650);
  }, [exiting, onFinish, stopMusic]);

  const activeDataScene = stage === 'intro' ? '1' : String(sceneId);
  const intensify =
    stage === 'reveal' || stage === 'letter' || stage === 'gift' || stage === 'celebration';

  return (
    <motion.div
      className="bw-overlay"
      data-scene={activeDataScene}
      role="dialog"
      aria-label="Birthday Welcome Celebration for Papa"
      initial={{ opacity: 0 }}
      animate={{ opacity: exiting ? 0 : 1 }}
      transition={{ duration: 0.65, ease: 'easeInOut' }}
    >
      <BirthdayEffects intensify={intensify} />

      {stage === 'reveal' && !reducedMotion && (
        <motion.div
          className="bw-spotlight-cone"
          initial={{ opacity: 0, scaleX: 0.4 }}
          animate={{ opacity: [0, 1, 0.85], scaleX: [0.4, 1.05, 1] }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
          aria-hidden="true"
        />
      )}

      <div className="bw-topbar">
        <div className="bw-sound-pill">
          <button
            type="button"
            className="bw-control-btn"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Mute birthday music' : 'Play birthday music'}
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            {soundEnabled ? 'Music On' : autoplayBlocked ? 'Tap for Music' : 'Sound Off'}
          </button>
          {soundEnabled && (
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="bw-volume-slider"
              aria-label="Birthday music volume"
            />
          )}
        </div>

        <button
          type="button"
          className="bw-control-btn"
          data-skip-intro="true"
          onClick={handleExitToCover}
        >
          Skip Intro
          <FastForward size={14} />
        </button>
      </div>

      <div className="bw-stage">
        <AnimatePresence mode="wait">
          {stage === 'intro' && (
            <motion.div
              key={`intro-${runKey}`}
              data-message-section="opening"
              data-read-duration={MESSAGE_READ_DURATION}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -16 }}
              transition={{ duration: reducedMotion ? 0 : 0.65 }}
            >
              <p className="bw-intro-text" style={{ maxWidth: 640 }}>
                {story.openingMessage}
              </p>
            </motion.div>
          )}

          {stage === 'nicknames' && (
            <motion.div
              key={`nicks-${runKey}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.35 }}
              style={{ width: '100%' }}
            >
              <NicknameSequence
                chapters={story.chapters}
                onComplete={handleNicknamesComplete}
                onNicknameChange={handleNicknameChange}
                onSceneChange={handleSceneChange}
              />
            </motion.div>
          )}

          {stage === 'reveal' && (
            <motion.div
              key={`reveal-${runKey}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.4 }}
            >
              <BirthdayReveal
                revealLine1={story.revealLine1}
                revealLine2={story.revealLine2}
                onSpotlightStart={handleSpotlightStart}
                onComplete={handleRevealComplete}
              />
            </motion.div>
          )}

          {stage === 'letter' && (
            <motion.div
              key={`letter-${runKey}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.45 }}
              style={{ width: '100%', display: 'flex', justifyContent: 'center' }}
            >
              <BirthdayLetterReveal
                letterText={story.birthdayLetter}
                onComplete={handleLetterComplete}
              />
            </motion.div>
          )}

          {stage === 'gift' && (
            <motion.div
              key={`gift-${runKey}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.4 }}
            >
              <GiftBoxReveal
                message={story.giftMessage}
                onOpenSound={playGiftOpen}
                onComplete={handleGiftComplete}
              />
            </motion.div>
          )}

          {stage === 'celebration' && (
            <motion.div
              key={`celebration-${runKey}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
            >
              <BirthdayCelebration
                onPrepareExit={handleCelebrationFadeOut}
                onEnterComic={handleExitToCover}
                onReplay={handleReplay}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
