import ComicPanel from './ComicPanel';
import FinalBirthdayPage from './FinalBirthdayPage';

export default function ComicPage({
  page,
  book,
  onReplay,
  onSelectPanel,
  selectedPanelId,
}) {
  if (!page) {
    return (
      <div className="comic-page-sheet comic-paper-surface">
        <div className="book-blank-inside">
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', letterSpacing: '0.06em' }}>
            END OF ISSUE
          </div>
        </div>
      </div>
    );
  }

  if (page.isFinalPage || page.layoutType === 'final-celebration') {
    return <FinalBirthdayPage book={book} page={page} onReplay={onReplay} />;
  }

  const storySettings = book?.storytellingSettings || {};
  const showOverallMessage =
    storySettings.storytellingEnabled !== false &&
    storySettings.narrationEnabled !== false &&
    page.storyEnabled !== false;

  // Exactly ONE overall storytelling message per page (prefers narration, falls back to birthdayMessage)
  const overallMessage = (page.narration?.trim() || page.birthdayMessage?.trim() || '');

  const panels = Array.isArray(page.panels) ? page.panels : [];
  const layoutClass = `layout-${page.layoutType || '4-hero-grid'}`;

  const headingText =
    page.storyTitle?.trim() ||
    page.pageTitle?.trim() ||
    page.dateRangeLabel?.trim() ||
    `CHAPTER ${page.pageNumber}`;

  return (
    <div className="comic-page-sheet comic-paper-surface">
      <div className="comic-page-header">
        <h2 className="comic-page-title">{headingText}</h2>
        <span className="comic-page-badge">PAGE {page.pageNumber}</span>
      </div>

      <div className={`comic-panels-grid ${layoutClass}`}>
        {panels.map((panel, index) => (
          <ComicPanel
            key={panel.panelId || index}
            panel={panel}
            index={index}
            isSelected={selectedPanelId && selectedPanelId === panel.panelId}
            onClick={onSelectPanel ? () => onSelectPanel(panel) : undefined}
          />
        ))}
      </div>

      {showOverallMessage && overallMessage && (
        <div className="comic-overall-message-box" role="note" aria-label={`Page ${page.pageNumber} story message`}>
          <p className="comic-overall-message-text">{overallMessage}</p>
        </div>
      )}
    </div>
  );
}
