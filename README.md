# Birthday Comic Book — Interactive Digital Storybook

A full-stack interactive digital comic book web application built with **React + Vite + Framer Motion** on the frontend and **Node.js + Express + MongoDB Atlas + Cloudinary** on the backend.

## Features Implemented (Milestone 1)

- **Comic Book Cover (`/`)**: Marvel & manga-inspired cover with halftone textures, issue badge, edition banner, title & birthday person placeholders, and animated entrance.
- **3D Interactive Comic Book Reader (`/read` & `/read/:bookId`)**:
  - Realistic 3D CSS/Framer Motion page-turning animation.
  - Desktop two-page open-book spread with spine shadow; mobile/tablet single-page mode.
  - First, Previous, Page Indicator, Next, Last navigation, keyboard arrows (`ArrowLeft`, `ArrowRight`, `Home`, `End`, `F`), touch swipe, and Fullscreen mode.
  - Respects `prefers-reduced-motion`.
- **Reusable Comic Page Layout Engine**:
  - Supports 4–7 panels per page across 8 distinct layouts (`4-hero-grid`, `4-two-col`, `4-diagonal-action`, `5-hero-strip`, `5-manga-split`, `6-classic-grid`, `6-asymmetric`, `7-epic-spread`) plus `final-celebration`.
  - Panels support placeholders, image positioning/zoom, captions, speech bubbles, sound effects, and panel numbers.
- **Final Birthday Celebration Page**: Dedicated finale with confetti animation, message placeholder, dedication area, and Replay button.
- **Protected Admin Dashboard (`/admin` & `/admin/pages/:bookId/:pageId`)**:
  - JWT + `httpOnly` cookie authentication with `bcrypt` password hashing.
  - Create/edit birthday books, manage pages, reorder pages, switch panel layouts, edit captions/speech bubbles/sound effects, and publish.
- **Phase 2 ZIP + EXIF + Cloudinary Foundation**:
  - Secure ZIP upload endpoint (`POST /api/images/upload-zip`) with magic-byte validation, path traversal prevention, file-count & size guards, EXIF `DateTimeOriginal` extraction, duplicate hash detection, Cloudinary upload, and chronological 4–7 panel page organization service.

## Setup & Installation

### 1. Backend Configuration

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` with your real credentials:
- `MONGODB_URI`: Your MongoDB Atlas connection string.
- `JWT_SECRET`: A long random secret string.
- `ADMIN_EMAIL` / `ADMIN_PASSWORD`: Initial admin credentials (auto-seeded on first login if no admin exists).
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: Your Cloudinary credentials.

Run the backend:
```bash
npm run dev
```

### 2. Frontend Configuration

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
