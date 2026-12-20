import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RotateCcw, Shield } from 'lucide-react';
import ComicCover from '../components/ComicCover';
import { getOptimalPhotoUrl } from '../components/ComicPanel';
import BirthdayWelcome from '../components/welcome/BirthdayWelcome';
import { api } from '../services/api';
import { usePageSound } from '../hooks/usePageSound';
import {
  SAMPLE_PLACEHOLDER_BOOK,
  SAMPLE_PLACEHOLDER_PAGES,
} from '../utils/sampleBookData';

export default function Home({
  showWelcome = false,
  onFinishWelcome,
  onReplayWelcome,
}) {
  const navigate = useNavigate();
  const [book, setBook] = useState(SAMPLE_PLACEHOLDER_BOOK);
  const [pages, setPages] = useState(SAMPLE_PLACEHOLDER_PAGES);
  const [isOpening, setIsOpening] = useState(false);
  const { playFlipSound, ensureAudioReady } = usePageSound();

  useEffect(() => {
    let active = true;
    api
      .getBooks('published')
      .then(async (books) => {
        if (!active || !Array.isArray(books) || books.length === 0) return;
        const full = await api.getBookById(books[0]._id).catch(() => null);
        if (!active) return;
        if (full?.book) {
          setBook(full.book);
          if (full.pages?.length) {
            setPages(full.pages);
            for (const p of full.pages[0].panels || []) {
              if (p.imageUrl) {
                const img = new window.Image();
                img.crossOrigin = 'anonymous';
                img.src = getOptimalPhotoUrl(p.imageUrl);
              }
            }
          }
        } else {
          setBook(books[0]);
        }
      })
      .catch(() => {
        // Fallback to structural placeholder when DB is not configured yet
      });
    return () => {
      active = false;
    };
  }, []);

  const handleStartReading = () => {
    if (isOpening) return;
    ensureAudioReady();
    playFlipSound('next');
    setIsOpening(true);
  };

  const handleOpenComplete = () => {
    if (book?._id && book._id !== 'sample-preview') {
      navigate(`/read/${book._id}`, { state: { book, pages } });
    } else {
      navigate('/read');
    }
  };

  if (showWelcome) {
    return <BirthdayWelcome book={book} onFinish={onFinishWelcome} />;
  }

  return (
    <div className="comic-cover-stage halftone-bg">
      <div
        style={{
          position: 'absolute',
          top: 'calc(12px + env(safe-area-inset-top))',
          left: 'calc(12px + env(safe-area-inset-left))',
          zIndex: 10,
        }}
      >
        {onReplayWelcome && (
          <button type="button" className="reader-icon-btn" onClick={onReplayWelcome}>
            <RotateCcw size={14} />
            Replay Intro
          </button>
        )}
      </div>

      <div
        style={{
          position: 'absolute',
          top: 'calc(12px + env(safe-area-inset-top))',
          right: 'calc(12px + env(safe-area-inset-right))',
          zIndex: 10,
        }}
      >
        <Link to="/admin" className="reader-icon-btn">
          <Shield size={15} />
          Admin
        </Link>
      </div>

      <ComicCover
        book={book}
        firstPage={pages[0] || null}
        isOpening={isOpening}
        onStartReading={handleStartReading}
        onOpenComplete={handleOpenComplete}
      />
    </div>
  );
}
