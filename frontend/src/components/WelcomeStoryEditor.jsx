import { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { api } from '../services/api';
import {
  DEFAULT_INTRO_STORY,
  mergeIntroStory,
} from '../utils/birthdayIntroDefaults';

const CHAPTER_NICKNAMES = [
  ['Thanga pulla', 'thanga poneyy...', 'thangom'],
  ['chellom', 'patuuu', 'patuu ma'],
  ['chella kutty', 'mameyy', 'ammu'],
  ['en amma', 'amma', 'appuney'],
  ['laddu', 'mewo..', 'patuu kutty'],
];

const cloneStory = (story) => JSON.parse(JSON.stringify(mergeIntroStory(story)));

export default function WelcomeStoryEditor({ book, onBookUpdated, onNotify, onError }) {
  const [draft, setDraft] = useState(() => cloneStory(book?.introStory));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(cloneStory(book?.introStory));
  }, [book?._id, book?.introStory]);

  if (!book) {
    return (
      <div className="admin-card">
        <p>Select or create a birthday book first.</p>
      </div>
    );
  }

  const updateChapter = (index, field, value) => {
    setDraft((prev) => {
      const nextChapters = prev.chapters.map((ch, idx) =>
        idx === index ? { ...ch, [field]: value } : ch
      );
      return { ...prev, chapters: nextChapters };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await api.updateBook(book._id, { introStory: draft });
      onBookUpdated?.(updated);
      onNotify?.('Welcome Story saved! Changes will appear on the birthday intro.');
    } catch (err) {
      onError?.(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreDefaults = async () => {
    if (
      !window.confirm(
        'Restore all Welcome Story messages (opening, chapters, reveal lines, letter, and gift message) back to defaults?'
      )
    ) {
      return;
    }
    const defaults = cloneStory(DEFAULT_INTRO_STORY);
    setDraft(defaults);
    setSaving(true);
    try {
      const updated = await api.updateBook(book._id, { introStory: null });
      onBookUpdated?.(updated);
      onNotify?.('Welcome Story restored to defaults.');
    } catch (err) {
      onError?.(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="admin-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div>
            <h2 style={{ margin: 0 }}>Birthday Welcome Story</h2>
            <p style={{ margin: '6px 0 0', color: '#94a3b8', fontSize: '0.88rem' }}>
              Edit the opening tribute, 5 chapter reflection messages, spotlight reveal lines,
              heartfelt birthday letter, and gift-box surprise message. Comic pages and the 50
              overall page messages are unaffected.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              disabled={saving}
              onClick={handleRestoreDefaults}
            >
              <RotateCcw size={15} />
              Restore Defaults
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-primary"
              disabled={saving}
              onClick={handleSave}
            >
              <Save size={15} />
              {saving ? 'Saving...' : 'Save Welcome Story'}
            </button>
          </div>
        </div>

        <div className="admin-field">
          <label htmlFor="ws-opening">Opening Message</label>
          <textarea
            id="ws-opening"
            rows={2}
            className="admin-textarea"
            value={draft.openingMessage}
            onChange={(e) => setDraft({ ...draft, openingMessage: e.target.value })}
          />
        </div>

        <div className="admin-grid-2">
          <div className="admin-field">
            <label htmlFor="ws-reveal-1">Grand Reveal Lead-In Line 1</label>
            <input
              id="ws-reveal-1"
              className="admin-input"
              value={draft.revealLine1}
              onChange={(e) => setDraft({ ...draft, revealLine1: e.target.value })}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="ws-reveal-2">Grand Reveal Lead-In Line 2</label>
            <input
              id="ws-reveal-2"
              className="admin-input"
              value={draft.revealLine2}
              onChange={(e) => setDraft({ ...draft, revealLine2: e.target.value })}
            />
          </div>
        </div>
      </div>

      <div className="admin-card">
        <h2 style={{ marginTop: 0 }}>Five Emotional Chapters</h2>
        <p style={{ color: '#94a3b8', fontSize: '0.86rem', marginTop: -6 }}>
          All 15 special nicknames stay in their exact spelling and order. Each chapter closes with
          its reflection message below.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {draft.chapters.map((chapter, idx) => (
            <div
              key={chapter.id || idx + 1}
              style={{
                background: '#11131a',
                border: '1px solid #2d3245',
                borderRadius: 6,
                padding: 14,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  flexWrap: 'wrap',
                  marginBottom: 10,
                }}
              >
                <strong style={{ color: '#fde047' }}>Chapter {idx + 1}</strong>
                <span style={{ color: '#94a3b8', fontSize: '0.82rem' }}>
                  Nicknames: {CHAPTER_NICKNAMES[idx]?.join(' • ')}
                </span>
              </div>

              <div className="admin-field">
                <label htmlFor={`ws-ch-title-${idx}`}>Chapter {idx + 1} Title</label>
                <input
                  id={`ws-ch-title-${idx}`}
                  className="admin-input"
                  value={chapter.title}
                  onChange={(e) => updateChapter(idx, 'title', e.target.value)}
                />
              </div>

              <div className="admin-field" style={{ marginBottom: 0 }}>
                <label htmlFor={`ws-ch-msg-${idx}`}>Chapter {idx + 1} Closing Message</label>
                <textarea
                  id={`ws-ch-msg-${idx}`}
                  rows={2}
                  className="admin-textarea"
                  value={chapter.message}
                  onChange={(e) => updateChapter(idx, 'message', e.target.value)}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="admin-card">
        <h2 style={{ marginTop: 0 }}>Heartfelt Birthday Letter & Gift Surprise</h2>

        <div className="admin-field">
          <label htmlFor="ws-letter">Birthday Letter (revealed line by line inside envelope)</label>
          <textarea
            id="ws-letter"
            rows={10}
            className="admin-textarea"
            value={draft.birthdayLetter}
            onChange={(e) => setDraft({ ...draft, birthdayLetter: e.target.value })}
          />
        </div>

        <div className="admin-field">
          <label htmlFor="ws-gift">Gift Box Surprise Message</label>
          <textarea
            id="ws-gift"
            rows={3}
            className="admin-textarea"
            value={draft.giftMessage}
            onChange={(e) => setDraft({ ...draft, giftMessage: e.target.value })}
          />
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            disabled={saving}
            onClick={handleSave}
          >
            <Save size={15} />
            {saving ? 'Saving...' : 'Save Welcome Story'}
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            disabled={saving}
            onClick={handleRestoreDefaults}
          >
            <RotateCcw size={15} />
            Restore Defaults
          </button>
        </div>
      </div>
    </div>
  );
}
