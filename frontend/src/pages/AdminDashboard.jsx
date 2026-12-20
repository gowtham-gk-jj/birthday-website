import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  BookOpen,
  Database,
  Cloud,
  Edit3,
  Eye,
  FileArchive,
  Image as ImageIcon,
  LayoutGrid,
  MessageSquareHeart,
  Plus,
  Save,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import { COMIC_LAYOUTS } from '../utils/comicLayouts';
import StoryEditorPanel from '../components/StoryEditorPanel';
import WelcomeStoryEditor from '../components/WelcomeStoryEditor';

export default function AdminDashboard() {
  const [health, setHealth] = useState(null);

  const [activeTab, setActiveTab] = useState('overview');
  const [books, setBooks] = useState([]);
  const [booksLoading, setBooksLoading] = useState(true);
  const [booksError, setBooksError] = useState('');
  const [selectedBookId, setSelectedBookId] = useState('');
  const [bookForm, setBookForm] = useState(null);
  const [pages, setPages] = useState([]);
  const [images, setImages] = useState([]);
  const [newBookTitle, setNewBookTitle] = useState('');

  const [zipFile, setZipFile] = useState(null);
  const [zipReport, setZipReport] = useState(null);
  const [liveIntegrity, setLiveIntegrity] = useState(null);
  const [organizePreview, setOrganizePreview] = useState(null);
  const [chronologicalOverrideWarning, setChronologicalOverrideWarning] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const loadHealth = useCallback(async () => {
    try {
      const h = await api.health();
      setHealth(h);
    } catch {
      setHealth(null);
    }
  }, []);

  const loadBooks = useCallback(async () => {
    setBooksLoading(true);
    setBooksError('');
    try {
      const list = await api.getBooks();
      const safeList = Array.isArray(list) ? list : [];
      setBooks(safeList);
      if (safeList.length > 0) {
        setSelectedBookId((prev) => prev || safeList[0]._id);
      }
    } catch (err) {
      const msg = err?.message || 'Unable to load birthday books.';
      setBooksError(msg);
      setErrorMessage(msg);
    } finally {
      setBooksLoading(false);
    }
  }, []);

  const loadBookDetails = useCallback(async (bookId) => {
    if (!bookId) return;
    try {
      const [{ book, pages: pageList }, imageList, reportData] = await Promise.all([
        api.getBookById(bookId),
        api.getImagesByBook(bookId).catch(() => []),
        api.getProcessingReport(bookId).catch(() => null),
      ]);
      setBookForm(book);
      setPages(pageList || []);
      setImages(imageList || []);
      setZipReport(reportData?.processingReport || book?.processingReport || null);
      setLiveIntegrity(reportData?.liveIntegrity || null);
    } catch (err) {
      setErrorMessage(err.message);
    }
  }, []);

  useEffect(() => {
    loadHealth();
    loadBooks();
  }, [loadHealth, loadBooks]);

  useEffect(() => {
    if (selectedBookId) {
      loadBookDetails(selectedBookId);
    }
  }, [selectedBookId, loadBookDetails]);

  const notify = (msg) => {
    setErrorMessage('');
    setStatusMessage(msg);
  };

  const handleCreateBook = async (e) => {
    e.preventDefault();
    if (!newBookTitle.trim()) return;
    setBusy(true);
    try {
      const created = await api.createBook({
        title: newBookTitle.trim(),
        initializeStarterPages: true,
      });
      setNewBookTitle('');
      await loadBooks();
      setSelectedBookId(created._id);
      notify(`Created "${created.title}" with starter comic pages.`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBook = async (nextStatus) => {
    if (!bookForm?._id) return;
    setBusy(true);
    try {
      const payload = {
        ...bookForm,
        ...(nextStatus ? { status: nextStatus } : {}),
      };
      const updated = await api.updateBook(bookForm._id, payload);
      setBookForm(updated);
      await loadBooks();
      notify(nextStatus ? `Book status updated to ${nextStatus}.` : 'Book settings saved.');
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddPage = async (layoutType = '4-hero-grid') => {
    if (!selectedBookId) return;
    setBusy(true);
    try {
      await api.createPage({
        birthdayBookId: selectedBookId,
        layoutType,
        isFinalPage: layoutType === 'final-celebration',
      });
      await loadBookDetails(selectedBookId);
      notify('New comic page added.');
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleChangePageLayout = async (pageId, layoutType) => {
    setBusy(true);
    try {
      await api.updatePage(pageId, { layoutType });
      await loadBookDetails(selectedBookId);
      notify('Page layout updated.');
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleMovePage = async (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= pages.length) return;
    const reordered = [...pages];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);
    setBusy(true);
    try {
      const updated = await api.reorderPages({
        birthdayBookId: selectedBookId,
        orderedPageIds: reordered.map((p) => p._id),
      });
      setPages(updated);
      setChronologicalOverrideWarning(true);
      notify('Page order updated. Warning: manual reorder overrides the chronological sequence.');
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePage = async (pageId) => {
    if (!window.confirm('Delete this comic page?')) return;
    setBusy(true);
    try {
      await api.deletePage(pageId);
      await loadBookDetails(selectedBookId);
      notify('Page deleted.');
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleUploadZip = async (e) => {
    e.preventDefault();
    if (!zipFile || !selectedBookId) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('birthdayBookId', selectedBookId);
      fd.append('zipFile', zipFile);
      const result = await api.uploadZip(fd);
      setZipReport(result.report || result);
      setZipFile(null);
      setChronologicalOverrideWarning(false);
      await loadBookDetails(selectedBookId);
      notify(result.message || 'ZIP archive processed and comic pages generated.');
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleProcessWorkspacePapaZip = async () => {
    if (!selectedBookId) return;
    setBusy(true);
    try {
      const result = await api.processWorkspaceZip({
        birthdayBookId: selectedBookId,
        localZipName: 'papa.zip',
      });
      setZipReport(result.report || result);
      setChronologicalOverrideWarning(false);
      await loadBookDetails(selectedBookId);
      notify(result.message || 'papa.zip processed and comic pages generated.');
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegeneratePages = async () => {
    if (!selectedBookId) return;
    setBusy(true);
    try {
      const result = await api.generateBookPages(selectedBookId);
      setZipReport(result.report || null);
      setChronologicalOverrideWarning(false);
      await loadBookDetails(selectedBookId);
      notify('Chronological comic pages regenerated.');
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleResolveDuplicate = async (imageId, action) => {
    if (!selectedBookId) return;
    setBusy(true);
    try {
      await api.resolveDuplicate(selectedBookId, { imageId, action });
      await loadBookDetails(selectedBookId);
      notify(`Duplicate match resolved (${action}).`);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handlePreviewOrganize = async () => {
    if (!selectedBookId) return;
    setBusy(true);
    try {
      const res = await api.organizeImagesPreview(selectedBookId);
      setOrganizePreview(res);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <div className="admin-brand">
          <h1 className="admin-brand-title">BIRTHDAY COMIC STUDIO</h1>
          {health && (
            <>
              <span className={`status-pill ${health.database?.connected ? 'ok' : 'warn'}`}>
                <Database size={13} />
                {health.database?.connected ? 'MongoDB Atlas OK' : 'MongoDB Off'}
              </span>
              <span className={`status-pill ${health.cloudinary?.configured ? 'ok' : 'warn'}`}>
                <Cloud size={13} />
                {health.cloudinary?.verified
                  ? 'Cloudinary Verified'
                  : health.cloudinary?.configured
                    ? 'Cloudinary Configured'
                    : 'Cloudinary Pending'}
              </span>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <Link to="/" className="admin-btn admin-btn-secondary">
            <ArrowLeft size={15} />
            Cover
          </Link>
          <Link
            to={selectedBookId ? `/read/${selectedBookId}` : '/read'}
            className="admin-btn admin-btn-primary"
          >
            <Eye size={15} />
            Preview Reader
          </Link>
        </div>
      </header>

      <main className="admin-container">
        {statusMessage && (
          <div className="admin-card" style={{ borderColor: '#22c55e', padding: '10px 14px' }}>
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div className="admin-card" style={{ borderColor: '#e62429', padding: '10px 14px' }}>
            {errorMessage}
          </div>
        )}

        <div className="admin-tabs">
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <BookOpen size={15} />
            Overview
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={15} />
            Book Settings
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === 'pages' ? 'active' : ''}`}
            onClick={() => setActiveTab('pages')}
          >
            <LayoutGrid size={15} />
            Comic Pages ({pages.length})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === 'images' ? 'active' : ''}`}
            onClick={() => setActiveTab('images')}
          >
            <ImageIcon size={15} />
            Images & ZIP ({images.length})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === 'story' ? 'active' : ''}`}
            onClick={() => setActiveTab('story')}
          >
            <MessageSquareHeart size={15} />
            Birthday Story & Messages
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === 'welcome' ? 'active' : ''}`}
            onClick={() => setActiveTab('welcome')}
          >
            <Sparkles size={15} />
            Welcome Story
          </button>
        </div>

        {activeTab === 'overview' && (
          <div className="admin-grid-2">
            <div className="admin-card">
              <h2 style={{ marginTop: 0 }}>Select or Create Birthday Book</h2>
              <div className="admin-field">
                <label htmlFor="book-select">Active Birthday Book</label>
                {booksError ? (
                  <div
                    role="alert"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                      padding: '10px 12px',
                      borderRadius: 6,
                      border: '1px solid #e62429',
                      background: 'rgba(230, 36, 41, 0.12)',
                      color: '#fecaca',
                      fontSize: '0.88rem',
                    }}
                  >
                    <span>Failed to load books: {booksError}</span>
                    <button
                      type="button"
                      className="admin-btn admin-btn-secondary"
                      onClick={loadBooks}
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <select
                    id="book-select"
                    className="admin-select"
                    value={booksLoading ? '' : selectedBookId}
                    disabled={booksLoading || books.length === 0}
                    onChange={(e) => setSelectedBookId(e.target.value)}
                    aria-busy={booksLoading}
                  >
                    {booksLoading && <option value="">Loading books...</option>}
                    {!booksLoading && books.length === 0 && (
                      <option value="">No books created yet</option>
                    )}
                    {!booksLoading &&
                      books.map((b) => (
                        <option key={b._id} value={b._id}>
                          {b.title} ({b.status})
                        </option>
                      ))}
                  </select>
                )}
              </div>

              <form onSubmit={handleCreateBook} style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="New comic book title..."
                  value={newBookTitle}
                  onChange={(e) => setNewBookTitle(e.target.value)}
                  style={{ flex: 1 }}
                />
                <button type="submit" className="admin-btn admin-btn-primary" disabled={busy}>
                  <Plus size={16} />
                  Create Book
                </button>
              </form>
            </div>

            {bookForm && (
              <div className="admin-card">
                <h2 style={{ marginTop: 0 }}>Publish Status</h2>
                <p style={{ color: '#cbd5e1', fontSize: '0.92rem' }}>
                  Current status: <strong>{bookForm.status.toUpperCase()}</strong> •{' '}
                  {pages.length} page(s) • {images.length} image(s)
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary"
                    disabled={busy}
                    onClick={() =>
                      handleSaveBook(bookForm.status === 'published' ? 'draft' : 'published')
                    }
                  >
                    <Sparkles size={15} />
                    {bookForm.status === 'published' ? 'Unpublish to Draft' : 'Publish Book'}
                  </button>
                  <Link to={`/read/${bookForm._id}`} className="admin-btn admin-btn-secondary">
                    <Eye size={15} />
                    Open Reader
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'settings' && bookForm && (
          <div className="admin-card">
            <h2 style={{ marginTop: 0 }}>Birthday Book & Cover Settings</h2>
            <div className="admin-grid-2">
              <div className="admin-field">
                <label>Comic Book Title</label>
                <input
                  className="admin-input"
                  value={bookForm.title || ''}
                  onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
                />
              </div>
              <div className="admin-field">
                <label>Birthday Person&apos;s Name</label>
                <input
                  className="admin-input"
                  placeholder="Leave empty until ready..."
                  value={bookForm.birthdayPersonName || ''}
                  onChange={(e) =>
                    setBookForm({ ...bookForm, birthdayPersonName: e.target.value })
                  }
                />
              </div>
              <div className="admin-field">
                <label>Edition Label</label>
                <input
                  className="admin-input"
                  value={bookForm.editionLabel || ''}
                  onChange={(e) => setBookForm({ ...bookForm, editionLabel: e.target.value })}
                />
              </div>
              <div className="admin-field">
                <label>Cover Image URL (Optional)</label>
                <input
                  className="admin-input"
                  placeholder="https://res.cloudinary.com/..."
                  value={bookForm.coverImage || ''}
                  onChange={(e) => setBookForm({ ...bookForm, coverImage: e.target.value })}
                />
              </div>
            </div>

            <div className="admin-field">
              <label>Final Page Birthday Message</label>
              <textarea
                rows={4}
                className="admin-textarea"
                placeholder="Write the final birthday celebration message when ready..."
                value={bookForm.finalMessage || ''}
                onChange={(e) => setBookForm({ ...bookForm, finalMessage: e.target.value })}
              />
            </div>

            <div className="admin-field">
              <label>Special Dedication</label>
              <input
                className="admin-input"
                placeholder="Dedication line for the final page..."
                value={bookForm.dedication || ''}
                onChange={(e) => setBookForm({ ...bookForm, dedication: e.target.value })}
              />
            </div>

            <button
              type="button"
              className="admin-btn admin-btn-primary"
              disabled={busy}
              onClick={() => handleSaveBook()}
            >
              <Save size={15} />
              Save Book Settings
            </button>
          </div>
        )}

        {activeTab === 'pages' && (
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
              <h2 style={{ margin: 0 }}>Comic Pages & Panel Layouts</h2>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="admin-btn admin-btn-primary"
                  disabled={busy || !selectedBookId}
                  onClick={() => handleAddPage('4-hero-grid')}
                >
                  <Plus size={15} />
                  Add Comic Page
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary"
                  disabled={busy || !selectedBookId}
                  onClick={() => handleAddPage('final-celebration')}
                >
                  <Sparkles size={15} />
                  Add Final Page
                </button>
              </div>
            </div>

            {chronologicalOverrideWarning && (
              <div
                style={{
                  background: 'rgba(250, 204, 21, 0.14)',
                  border: '1px solid #fde047',
                  color: '#fde047',
                  padding: '8px 12px',
                  borderRadius: 4,
                  marginBottom: 12,
                  fontSize: '0.88rem',
                }}
              >
                Warning: Chronological sequence is being overridden by manual page reordering.
              </div>
            )}

            {pages.map((page, idx) => (
              <div key={page._id} className="admin-page-row">
                <div>
                  <strong>Page {page.pageNumber}</strong>{' '}
                  <span style={{ color: '#94a3b8' }}>
                    {page.pageTitle ? `— ${page.pageTitle}` : '(Untitled)'}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <select
                    className="admin-select"
                    value={page.layoutType}
                    onChange={(e) => handleChangePageLayout(page._id, e.target.value)}
                  >
                    {COMIC_LAYOUTS.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    disabled={idx === 0 || busy}
                    onClick={() => handleMovePage(idx, -1)}
                    title="Move Up"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    disabled={idx === pages.length - 1 || busy}
                    onClick={() => handleMovePage(idx, 1)}
                    title="Move Down"
                  >
                    <ArrowDown size={14} />
                  </button>

                  <Link
                    to={`/admin/pages/${selectedBookId}/${page._id}`}
                    className="admin-btn admin-btn-primary"
                  >
                    <Edit3 size={14} />
                    Edit Panels & Message
                  </Link>

                  <button
                    type="button"
                    className="admin-btn admin-btn-danger"
                    disabled={busy}
                    onClick={() => handleDeletePage(page._id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'images' && (
          <div>
            <div className="admin-grid-2">
              <div className="admin-card">
                <h2 style={{ marginTop: 0 }}>ZIP Photo Upload & Processing</h2>
                <p style={{ color: '#cbd5e1', fontSize: '0.88rem' }}>
                  Supports JPG, JPEG, PNG, WEBP, HEIC, and HEIF recursively. Performs SHA-256 +
                  perceptual hash deduplication, EXIF date sorting, Cloudinary upload, and 4–7
                  panel chronological comic generation.
                </p>

                <form onSubmit={handleUploadZip}>
                  <div className="admin-field">
                    <label htmlFor="zip-input">Select Photo ZIP Archive</label>
                    <input
                      id="zip-input"
                      type="file"
                      accept=".zip,application/zip"
                      className="admin-input"
                      onChange={(e) => setZipFile(e.target.files?.[0] || null)}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="submit"
                      className="admin-btn admin-btn-primary"
                      disabled={!zipFile || !selectedBookId || busy}
                    >
                      <FileArchive size={15} />
                      {busy ? 'Processing...' : 'Process & Upload ZIP'}
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn-secondary"
                      disabled={!selectedBookId || busy}
                      onClick={handleProcessWorkspacePapaZip}
                    >
                      <Sparkles size={15} />
                      Process Workspace papa.zip
                    </button>
                  </div>
                </form>
              </div>

              <div className="admin-card">
                <h2 style={{ marginTop: 0 }}>Chronological Comic Generation</h2>
                <p style={{ color: '#cbd5e1', fontSize: '0.88rem' }}>
                  Regenerate all comic pages from oldest to newest using every unique photo exactly
                  once.
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary"
                    disabled={!selectedBookId || busy || images.length === 0}
                    onClick={handleRegeneratePages}
                  >
                    <Sparkles size={15} />
                    Regenerate Comic Pages
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-secondary"
                    disabled={!selectedBookId || busy}
                    onClick={handlePreviewOrganize}
                  >
                    Preview Timeline Plan
                  </button>
                </div>

                {organizePreview && (
                  <div style={{ marginTop: 14, fontSize: '0.88rem' }}>
                    <div>Planned Photo Pages: {organizePreview.batches?.length || 0}</div>
                    {organizePreview.exceptionMessage && (
                      <div style={{ color: '#fde047', marginTop: 6 }}>
                        {organizePreview.exceptionMessage}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {(zipReport || liveIntegrity) && (
              <div className="admin-card">
                <h2 style={{ marginTop: 0 }}>Processing & Data Integrity Report</h2>
                <div className="admin-grid-3" style={{ fontSize: '0.88rem', color: '#cbd5e1' }}>
                  <div>
                    <strong>ZIP File:</strong> {zipReport?.zipFilename || '—'}
                  </div>
                  <div>
                    <strong>Total Entries:</strong> {zipReport?.totalZipEntries ?? '—'}
                  </div>
                  <div>
                    <strong>Supported Images:</strong> {zipReport?.supportedImageCount ?? '—'}
                  </div>
                  <div>
                    <strong>Exact Duplicates:</strong> {zipReport?.exactDuplicatesCount ?? 0}
                  </div>
                  <div>
                    <strong>Visual Duplicates:</strong> {zipReport?.visualDuplicatesCount ?? 0}
                  </div>
                  <div>
                    <strong>Uncertain Matches:</strong> {zipReport?.uncertainMatchesCount ?? 0}
                  </div>
                  <div>
                    <strong>Unique Photos:</strong>{' '}
                    {liveIntegrity?.report?.totalUniquePhotos ?? images.length}
                  </div>
                  <div>
                    <strong>Dated (EXIF/Meta):</strong>{' '}
                    {liveIntegrity?.report?.totalDatedPhotos ??
                      images.filter((i) => i.captureDate).length}
                  </div>
                  <div>
                    <strong>Date Unknown:</strong>{' '}
                    {liveIntegrity?.report?.totalUndatedPhotos ??
                      images.filter((i) => !i.captureDate).length}
                  </div>
                  <div>
                    <strong>Pages Generated:</strong>{' '}
                    {liveIntegrity?.report?.totalGeneratedPhotoPages ?? '—'}
                  </div>
                  <div>
                    <strong>Photos Assigned:</strong>{' '}
                    {liveIntegrity?.report?.totalPhotosAssigned ?? '—'}
                  </div>
                  <div>
                    <strong>Integrity Check:</strong>{' '}
                    <span style={{ color: liveIntegrity?.valid ? '#86efac' : '#fde047' }}>
                      {liveIntegrity?.valid ? 'PASS (0 missing, 0 repeated)' : 'CHECK WARNINGS'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {images.some((i) => i.uncertainMatchWith?.length > 0) && (
              <div className="admin-card">
                <h2 style={{ marginTop: 0 }}>Uncertain Visual Matches (Manual Review)</h2>
                {images
                  .filter((i) => i.uncertainMatchWith?.length > 0)
                  .map((img) => (
                    <div key={img._id} className="admin-page-row">
                      <div>
                        <strong>{img.originalFilename}</strong> similar to{' '}
                        {img.uncertainMatchWith.map((m) => m.originalFilename).join(', ')}
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="admin-btn admin-btn-danger"
                          disabled={busy}
                          onClick={() => handleResolveDuplicate(img._id, 'mark-duplicate')}
                        >
                          Exclude as Duplicate
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn-secondary"
                          disabled={busy}
                          onClick={() => handleResolveDuplicate(img._id, 'keep-both')}
                        >
                          Keep Both
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {images.length > 0 && (
              <div className="admin-card">
                <h2 style={{ marginTop: 0 }}>Chronological Photo Timeline ({images.length})</h2>
                <div className="admin-grid-3">
                  {images.map((img, idx) => (
                    <div
                      key={img._id}
                      style={{
                        background: '#11131a',
                        border: '1px solid #2d3245',
                        borderRadius: 4,
                        padding: 8,
                        fontSize: '0.8rem',
                      }}
                    >
                      <img
                        src={img.thumbnailUrl || img.secureUrl}
                        alt={img.originalFilename}
                        style={{
                          width: '100%',
                          height: 120,
                          objectFit: 'cover',
                          borderRadius: 3,
                          marginBottom: 6,
                        }}
                      />
                      <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        #{idx + 1} {img.originalFilename}
                      </div>
                      <div style={{ color: '#94a3b8' }}>
                        {img.captureDate
                          ? new Date(img.captureDate).toLocaleString()
                          : 'Date Unknown'}{' '}
                        ({img.captureDateSource})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'story' && (
          <StoryEditorPanel
            book={bookForm}
            pages={pages}
            onBookUpdated={(updated) => setBookForm(updated)}
            onPagesUpdated={() => loadBookDetails(selectedBookId)}
            onNotify={notify}
            onError={setErrorMessage}
          />
        )}

        {activeTab === 'welcome' && (
          <WelcomeStoryEditor
            book={bookForm}
            onBookUpdated={(updated) => setBookForm(updated)}
            onNotify={notify}
            onError={setErrorMessage}
          />
        )}
      </main>
    </div>
  );
}
