import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import ComicBook from '../components/ComicBook';
import { api } from '../services/api';
import {
  SAMPLE_PLACEHOLDER_BOOK,
  SAMPLE_PLACEHOLDER_PAGES,
} from '../utils/sampleBookData';

export default function Reader() {
  const { bookId } = useParams();
  const location = useLocation();
  const preloadedBook = location.state?.book;
  const preloadedPages = location.state?.pages;

  const [book, setBook] = useState(preloadedBook || SAMPLE_PLACEHOLDER_BOOK);
  const [pages, setPages] = useState(
    preloadedPages?.length ? preloadedPages : SAMPLE_PLACEHOLDER_PAGES
  );
  const [loading, setLoading] = useState(Boolean(bookId) && !preloadedBook);

  useEffect(() => {
    if (preloadedBook && preloadedPages?.length && (!bookId || preloadedBook._id === bookId)) {
      setLoading(false);
      return;
    }

    let active = true;

    const loadBook = async () => {
      try {
        if (bookId) {
          const data = await api.getBookById(bookId);
          if (active && data?.book) {
            setBook(data.book);
            setPages(data.pages?.length ? data.pages : SAMPLE_PLACEHOLDER_PAGES);
          }
        } else {
          const books = await api.getBooks('published');
          if (active && Array.isArray(books) && books.length > 0) {
            const data = await api.getBookById(books[0]._id);
            if (active && data?.book) {
              setBook(data.book);
              setPages(data.pages?.length ? data.pages : SAMPLE_PLACEHOLDER_PAGES);
            }
          }
        }
      } catch {
        // Keep structural placeholder when DB is not connected yet
      } finally {
        if (active) setLoading(false);
      }
    };

    loadBook();
    return () => {
      active = false;
    };
  }, [bookId, preloadedBook, preloadedPages]);

  if (loading) {
    return (
      <div className="reader-shell halftone-bg" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div className="comic-cover-placeholder-burst">LOADING COMIC BOOK...</div>
      </div>
    );
  }

  return <ComicBook book={book} pages={pages} />;
}
