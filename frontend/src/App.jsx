import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import Reader from './pages/Reader';
import AdminDashboard from './pages/AdminDashboard';
import PageEditor from './pages/PageEditor';

export default function App() {
  // Always true on fresh visit/refresh (no localStorage lock); stays false across internal nav
  const [showWelcome, setShowWelcome] = useState(true);

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <Home
              showWelcome={showWelcome}
              onFinishWelcome={() => setShowWelcome(false)}
              onReplayWelcome={() => setShowWelcome(true)}
            />
          }
        />
        <Route path="/read" element={<Reader />} />
        <Route path="/read/:bookId" element={<Reader />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/pages/:bookId/:pageId" element={<PageEditor />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
