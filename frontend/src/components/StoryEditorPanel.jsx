import { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import ComicPage from './ComicPage';
import { api } from '../services/api';

export default function StoryEditorPanel({
  book,
  pages = [],
  onBookUpdated,
  onPagesUpdated,
  onNotify,
  onError,
}) {
  const [bookDraft, setBookDraft] = useState(book || null);
  const [selectedPageId, setSelectedPageId] = useState(pages[0]?._id || '');
  const [pageDraft, setPageDraft] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBookDraft(book || null);
  }, [book]);

  useEffect(() => {
    if (pages.length > 0 && !pages.some((p) => p._id === selectedPageId)) {
      setSelectedPageId(pages[0]._id);
    }
  }, [pages, selectedPageId]);

  useEffect(() => {
    const found = pages.find((p) => p._id === selectedPageId) || null;
    setPageDraft(found ? JSON.parse(JSON.stringify(found)) : null);
  }, [pages, selectedPageId]);

  if (!bookDraft) {
    return (
      <div className="admin-card">
        <p>Select or create a birthday book first.</p>
      </div>
    );
  }

  const isFinaleSelected = Boolean(
    pageDraft && (pageDraft.isFinalPage || pageDraft.layoutType === 'final-celebration')
  );

  const settings = bookDraft.storytellingSettings || {
    storytellingEnabled: true,
    narrationEnabled: true,
    captionsEnabled: false,
    speechBubblesEnabled: false,
  };

  const handleSaveGlobalToggle = async (checked) => {
    setSaving(true);
    try {
      const updated = await api.updateBook(bookDraft._id, {
        storytellingSettings: {
          ...settings,
          storytellingEnabled: checked,
          narrationEnabled: checked,
          captionsEnabled: false,
          speechBubblesEnabled: false,
        },
      });
      setBookDraft(updated);
      onBookUpdated?.(updated);
      onNotify?.(checked ? 'Overall page messages enabled.' : 'Overall page messages hidden.');
    } catch (err) {
      onError?.(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCurrentMessage = async () => {
    if (!pageDraft) return;
    setSaving(true);
    try {
      if (isFinaleSelected) {
        const updated = await api.updateBook(bookDraft._id, {
          birthdayHeading: bookDraft.birthdayHeading,
          dedicationMessage: bookDraft.dedicationMessage,
          senderName: bookDraft.senderName,
        });
        setBookDraft(updated);
        onBookUpdated?.(updated);
        onNotify?.('Saved final dedication message for Page 50.');
      } else {
        await api.updatePageMessage(pageDraft._id, {
          storyTitle: pageDraft.storyTitle,
          narration: pageDraft.narration,
          birthdayMessage: '',
          storyEnabled: pageDraft.storyEnabled !== false,
        });
        await onPagesUpdated?.();
        onNotify?.(`Saved overall message for Page ${pageDraft.pageNumber}.`);
      }
    } catch (err) {
      onError?.(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreOriginalPageMessage = async () => {
    if (!pageDraft) return;
    if (
      !window.confirm(
        `Restore the original default message for Page ${pageDraft.pageNumber}?`
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      const res = await api.populateStorytelling(bookDraft._id, true, pageDraft.pageNumber);
      if (res?.book) {
        setBookDraft(res.book);
        onBookUpdated?.(res.book);
      }
      if (res?.updatedPage) {
        setPageDraft(JSON.parse(JSON.stringify(res.updatedPage)));
      }
      await onPagesUpdated?.();
      onNotify?.(`Restored original message for Page ${pageDraft.pageNumber}.`);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreAllDefaults = async () => {
    if (
      !window.confirm(
        'Restore original overall messages across all 50 pages? Your 270 photos, chronological order, and layouts will NOT be changed.'
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      const res = await api.populateStorytelling(bookDraft._id, true, null);
      if (res?.book) {
        setBookDraft(res.book);
        onBookUpdated?.(res.book);
      }
      await onPagesUpdated?.();
      onNotify?.('Restored all 50 original overall page messages.');
    } catch (err) {
      onError?.(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="admin-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h2 style={{ margin: '0 0 6px' }}>Birthday Story & Messages</h2>
            <p style={{ margin: 0, color: '#cbd5e1', fontSize: '0.88rem' }}>
              Each of the {pages.length} pages displays exactly <strong>one</strong> overall
              storytelling message. Select any page below to edit or restore its message.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.storytellingEnabled !== false && settings.narrationEnabled !== false}
                disabled={saving}
                onChange={(e) => handleSaveGlobalToggle(e.target.checked)}
              />
              Show Overall Page Messages
            </label>
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              disabled={saving}
              onClick={handleRestoreAllDefaults}
            >
              <RotateCcw size={15} />
              Restore All 50 Defaults
            </button>
          </div>
        </div>
      </div>

      <div className="admin-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <label htmlFor="story-page-select" style={{ fontWeight: 700 }}>
              Select Page:
            </label>
            <select
              id="story-page-select"
              className="admin-select"
              value={selectedPageId}
              onChange={(e) => setSelectedPageId(e.target.value)}
            >
              {pages.map((p) => (
                <option key={p._id} value={p._id}>
                  Page {p.pageNumber}{' '}
                  {p.isFinalPage || p.layoutType === 'final-celebration'
                    ? '— HAPPY BIRTHDAY, PAPA! (Final Dedication)'
                    : p.storyTitle
                      ? `— ${p.storyTitle}`
                      : ''}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              disabled={saving || !pageDraft}
              onClick={handleRestoreOriginalPageMessage}
            >
              <RotateCcw size={15} />
              Restore Original Message
            </button>
            <button
              type="button"
              className="admin-btn admin-btn-primary"
              disabled={saving || !pageDraft}
              onClick={handleSaveCurrentMessage}
            >
              <Save size={15} />
              {saving ? 'Saving...' : 'Save Message'}
            </button>
          </div>
        </div>

        {pageDraft && (
          <div className="admin-grid-2">
            <div>
              <div
                style={{
                  aspectRatio: '2 / 3',
                  maxHeight: 620,
                  background: '#fff',
                  border: '4px solid #000',
                  boxShadow: '6px 6px 0 #000',
                  margin: '0 auto',
                }}
              >
                <ComicPage page={pageDraft} book={bookDraft} />
              </div>
            </div>

            <div>
              {isFinaleSelected ? (
                <>
                  <div className="admin-field">
                    <label htmlFor="finale-heading">Birthday Heading</label>
                    <input
                      id="finale-heading"
                      className="admin-input"
                      value={bookDraft.birthdayHeading || ''}
                      onChange={(e) =>
                        setBookDraft({ ...bookDraft, birthdayHeading: e.target.value })
                      }
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="finale-message">Overall Dedication Message (Page 50)</label>
                    <textarea
                      id="finale-message"
                      rows={10}
                      className="admin-textarea"
                      value={bookDraft.dedicationMessage || ''}
                      onChange={(e) =>
                        setBookDraft({ ...bookDraft, dedicationMessage: e.target.value })
                      }
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="finale-sender">Sender Signature (Optional)</label>
                    <input
                      id="finale-sender"
                      className="admin-input"
                      placeholder="Leave empty or enter your name..."
                      value={bookDraft.senderName || ''}
                      onChange={(e) =>
                        setBookDraft({ ...bookDraft, senderName: e.target.value })
                      }
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="admin-field">
                    <label htmlFor="page-stage-title">Story Stage Heading</label>
                    <input
                      id="page-stage-title"
                      className="admin-input"
                      value={pageDraft.storyTitle || ''}
                      onChange={(e) =>
                        setPageDraft({ ...pageDraft, storyTitle: e.target.value })
                      }
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="overall-page-message">
                      Overall Page Message (Page {pageDraft.pageNumber})
                    </label>
                    <textarea
                      id="overall-page-message"
                      rows={5}
                      className="admin-textarea"
                      placeholder="Write one meaningful overall message for this page..."
                      value={pageDraft.narration || ''}
                      onChange={(e) =>
                        setPageDraft({
                          ...pageDraft,
                          narration: e.target.value,
                          birthdayMessage: '',
                        })
                      }
                    />
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={pageDraft.storyEnabled !== false}
                      onChange={(e) =>
                        setPageDraft({ ...pageDraft, storyEnabled: e.target.checked })
                      }
                    />
                    Display message on Page {pageDraft.pageNumber}
                  </label>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
