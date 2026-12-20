import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import ComicPage from '../components/ComicPage';
import { api } from '../services/api';
import { COMIC_LAYOUTS } from '../utils/comicLayouts';

export default function PageEditor() {
  const { bookId, pageId } = useParams();
  const [book, setBook] = useState(null);
  const [page, setPage] = useState(null);
  const [images, setImages] = useState([]);
  const [selectedPanelId, setSelectedPanelId] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getBookById(bookId),
      api.getImagesByBook(bookId).catch(() => []),
    ])
      .then(([bookData, imgList]) => {
        if (!active) return;
        setBook(bookData.book);
        const found = bookData.pages?.find((p) => p._id === pageId);
        setPage(found || null);
        if (found?.panels?.length) {
          setSelectedPanelId(found.panels[0].panelId);
        }
        setImages(imgList || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [bookId, pageId]);

  const selectedPanel = page?.panels?.find((p) => p.panelId === selectedPanelId) || null;

  const updateSelectedPanel = (patch) => {
    if (!page || !selectedPanelId) return;
    setPage({
      ...page,
      panels: page.panels.map((p) => (p.panelId === selectedPanelId ? { ...p, ...patch } : p)),
    });
  };

  const handleSave = async () => {
    if (!page) return;
    setSaving(true);
    setError('');
    setStatus('');
    try {
      const updated = await api.updatePage(page._id, {
        layoutType: page.layoutType,
        storyTitle: page.storyTitle,
        pageTitle: page.pageTitle,
        narration: page.narration,
        birthdayMessage: '',
        storyEnabled: page.storyEnabled !== false,
        panels: page.panels,
      });
      setPage(updated);
      setStatus('Page layout, panels, and overall message saved!');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!page) {
    return (
      <div className="admin-shell" style={{ padding: 32 }}>
        <Link to="/admin" className="admin-btn admin-btn-secondary" style={{ width: 'fit-content' }}>
          <ArrowLeft size={15} />
          Back to Admin
        </Link>
        <p style={{ marginTop: 18 }}>{error || 'Loading page editor...'}</p>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="admin-brand">
          <Link to="/admin" className="admin-btn admin-btn-secondary">
            <ArrowLeft size={15} />
            Back
          </Link>
          <h1 className="admin-brand-title">PAGE {page.pageNumber} EDITOR</h1>
        </div>
        <button
          type="button"
          className="admin-btn admin-btn-primary"
          disabled={saving}
          onClick={handleSave}
        >
          <Save size={15} />
          {saving ? 'Saving...' : 'Save Page Changes'}
        </button>
      </header>

      <main className="admin-container">
        {status && (
          <div className="admin-card" style={{ borderColor: '#22c55e', padding: '10px 14px' }}>
            {status}
          </div>
        )}
        {error && (
          <div className="admin-card" style={{ borderColor: '#e62429', padding: '10px 14px' }}>
            {error}
          </div>
        )}

        <div className="admin-grid-2">
          <div>
            <div
              style={{
                aspectRatio: '3 / 4',
                maxHeight: 680,
                background: '#fff',
                border: '4px solid #000',
                boxShadow: '8px 8px 0 #000',
              }}
            >
              <ComicPage
                page={page}
                book={book}
                selectedPanelId={selectedPanelId}
                onSelectPanel={(p) => setSelectedPanelId(p.panelId)}
              />
            </div>
          </div>

          <div>
            <div className="admin-card">
              <h2 style={{ marginTop: 0 }}>Page & Message Settings</h2>
              <div className="admin-field">
                <label>Panel Layout</label>
                <select
                  className="admin-select"
                  value={page.layoutType}
                  onChange={(e) => setPage({ ...page, layoutType: e.target.value })}
                >
                  {COMIC_LAYOUTS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="admin-field">
                <label>Page Title</label>
                <input
                  className="admin-input"
                  placeholder="Optional chapter/page title..."
                  value={page.pageTitle || ''}
                  onChange={(e) => setPage({ ...page, pageTitle: e.target.value })}
                />
              </div>
              <div className="admin-field">
                <label>Overall Page Message</label>
                <textarea
                  rows={3}
                  className="admin-textarea"
                  placeholder="One meaningful overall message for this page..."
                  value={page.narration || ''}
                  onChange={(e) =>
                    setPage({ ...page, narration: e.target.value, birthdayMessage: '' })
                  }
                />
              </div>
            </div>

            {selectedPanel && (
              <div className="admin-card">
                <h2 style={{ marginTop: 0 }}>Selected Panel ({selectedPanel.panelId})</h2>

                {images.length > 0 && (
                  <div className="admin-field">
                    <label>Assign Uploaded Image</label>
                    <select
                      className="admin-select"
                      value={selectedPanel.imageId || ''}
                      onChange={(e) => {
                        const img = images.find((i) => i._id === e.target.value);
                        updateSelectedPanel({
                          imageId: img?._id || null,
                          imageUrl: img?.secureUrl || '',
                        });
                      }}
                    >
                      <option value="">-- Empty Placeholder --</option>
                      {images.map((img) => (
                        <option key={img._id} value={img._id}>
                          {img.originalFilename}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="admin-grid-2">
                  <div className="admin-field">
                    <label>Image Position</label>
                    <select
                      className="admin-select"
                      value={selectedPanel.objectPosition || '50% 50%'}
                      onChange={(e) => updateSelectedPanel({ objectPosition: e.target.value })}
                    >
                      <option value="50% 50%">Center</option>
                      <option value="50% 15%">Top</option>
                      <option value="50% 85%">Bottom</option>
                      <option value="15% 50%">Left</option>
                      <option value="85% 50%">Right</option>
                    </select>
                  </div>
                  <div className="admin-field">
                    <label>Crop Zoom ({selectedPanel.cropZoom || 1}x)</label>
                    <input
                      type="range"
                      min="1"
                      max="2.2"
                      step="0.1"
                      value={selectedPanel.cropZoom || 1}
                      onChange={(e) =>
                        updateSelectedPanel({ cropZoom: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
