import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';

export default function BookNavigation({
  currentLabel,
  canPrev,
  canNext,
  onFirst,
  onPrev,
  onNext,
  onLast,
}) {
  return (
    <nav className="book-nav-bar" aria-label="Comic book page navigation">
      <button
        type="button"
        className="book-nav-btn"
        onClick={onFirst}
        disabled={!canPrev}
        title="First Page (Home)"
      >
        <ChevronsLeft size={18} />
        FIRST
      </button>

      <button
        type="button"
        className="book-nav-btn"
        onClick={onPrev}
        disabled={!canPrev}
        title="Previous Page (Left Arrow)"
      >
        <ChevronLeft size={18} />
        PREV
      </button>

      <div className="book-page-indicator">{currentLabel}</div>

      <button
        type="button"
        className="book-nav-btn"
        onClick={onNext}
        disabled={!canNext}
        title="Next Page (Right Arrow)"
      >
        NEXT
        <ChevronRight size={18} />
      </button>

      <button
        type="button"
        className="book-nav-btn"
        onClick={onLast}
        disabled={!canNext}
        title="Last Page (End)"
      >
        LAST
        <ChevronsRight size={18} />
      </button>
    </nav>
  );
}
