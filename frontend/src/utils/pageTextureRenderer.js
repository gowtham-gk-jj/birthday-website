import * as THREE from 'three';
import { getOptimalPhotoUrl } from '../components/ComicPanel';
import { PAGE_PHYSICS_CONFIG } from './pagePhysicsConfig';

const TEX_W = 720;
const TEX_H = 1080; // Exact 2:3 comic ratio

const MAX_CACHED_IMAGES = 32;
const imageCache = new Map();
const pageTextureCache = new Map();

/**
 * 1x1 warm-white dummy DataTexture bound on mount so Three.js compiles the
 * USE_MAP PBR shader ONCE up-front — zero mid-turn shader recompilation!
 */
export const createDummyWhiteTexture = () => {
  const data = new Uint8Array([253, 250, 240, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
};

const configureFastCanvasTexture = (canvas) => {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Disabling mipmaps eliminates heavy GPU mipmap generation during upload
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
};

const getTextureCacheKey = (page, book, isInsideCover) => {
  if (isInsideCover) return `inside-cover::${book?._id || 'sample'}`;
  if (!page) return 'empty-page';
  const msgSig = (page.narration || page.birthdayMessage || '').slice(0, 16);
  const titleSig = (page.storyTitle || page.pageTitle || '').slice(0, 16);
  return `${page._id || `p-${page.pageNumber}`}::${titleSig}::${msgSig}`;
};

const loadCorsImage = (url) => {
  if (!url) return Promise.resolve(null);
  const optUrl = getOptimalPhotoUrl(url);

  if (imageCache.has(optUrl)) {
    const cached = imageCache.get(optUrl);
    imageCache.delete(optUrl);
    imageCache.set(optUrl, cached);
    return cached;
  }

  const promise = new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      // Decode off the main animation path when supported
      if (typeof img.decode === 'function') {
        await img.decode().catch(() => {});
      }
      resolve(img);
    };
    img.onerror = () => {
      if (optUrl !== url) {
        const rawImg = new window.Image();
        rawImg.crossOrigin = 'anonymous';
        rawImg.onload = () => resolve(rawImg);
        rawImg.onerror = () => resolve(null);
        rawImg.src = url;
      } else {
        resolve(null);
      }
    };
    img.src = optUrl;
  });

  if (imageCache.size >= MAX_CACHED_IMAGES) {
    const oldestKey = imageCache.keys().next().value;
    imageCache.delete(oldestKey);
  }
  imageCache.set(optUrl, promise);
  return promise;
};

const computePanelRects = (layoutType, count, areaX, areaY, areaW, areaH, gap = 10) => {
  const rects = [];
  const gridBox = (cols, rows, spans) => {
    const colW = (areaW - gap * (cols - 1)) / cols;
    const rowH = (areaH - gap * (rows - 1)) / rows;
    return spans.map(([c0, c1, r0, r1]) => ({
      x: areaX + c0 * (colW + gap),
      y: areaY + r0 * (rowH + gap),
      w: (c1 - c0) * colW + (c1 - c0 - 1) * gap,
      h: (r1 - r0) * rowH + (r1 - r0 - 1) * gap,
    }));
  };

  switch (layoutType) {
    case '4-hero-grid':
      return gridBox(3, 2, [
        [0, 3, 0, 1],
        [0, 1, 1, 2],
        [1, 2, 1, 2],
        [2, 3, 1, 2],
      ]);
    case '4-two-col':
    case '4-diagonal-action':
      return gridBox(2, 2, [
        [0, 1, 0, 1],
        [1, 2, 0, 1],
        [0, 1, 1, 2],
        [1, 2, 1, 2],
      ]);
    case '5-hero-strip':
      return gridBox(6, 2, [
        [0, 3, 0, 1],
        [3, 6, 0, 1],
        [0, 2, 1, 2],
        [2, 4, 1, 2],
        [4, 6, 1, 2],
      ]);
    case '5-manga-split':
      return gridBox(3, 2, [
        [0, 1, 0, 2],
        [1, 2, 0, 1],
        [2, 3, 0, 1],
        [1, 2, 1, 2],
        [2, 3, 1, 2],
      ]);
    case '6-classic-grid':
      return gridBox(2, 3, [
        [0, 1, 0, 1],
        [1, 2, 0, 1],
        [0, 1, 1, 2],
        [1, 2, 1, 2],
        [0, 1, 2, 3],
        [1, 2, 2, 3],
      ]);
    case '6-asymmetric':
      return gridBox(5, 3, [
        [0, 3, 0, 1],
        [3, 5, 0, 1],
        [0, 2, 1, 2],
        [2, 5, 1, 2],
        [0, 2, 2, 3],
        [2, 5, 2, 3],
      ]);
    case '7-epic-spread':
      return gridBox(6, 3, [
        [0, 3, 0, 1],
        [3, 6, 0, 1],
        [0, 2, 1, 2],
        [2, 4, 1, 2],
        [4, 6, 1, 2],
        [0, 3, 2, 3],
        [3, 6, 2, 3],
      ]);
    default: {
      const cols = 2;
      const rows = Math.max(1, Math.ceil(count / 2));
      for (let i = 0; i < count; i += 1) {
        const c = i % cols;
        const r = Math.floor(i / cols);
        rects.push(...gridBox(cols, rows, [[c, c + 1, r, r + 1]]));
      }
      return rects;
    }
  }
};

const drawWrappedText = (ctx, text, x, y, maxWidth, lineHeight, maxLines = 4, align = 'left') => {
  ctx.textAlign = align;
  const words = (text || '').split(/\s+/);
  let line = '';
  let currY = y;
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i += 1) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, currY);
      currY += lineHeight;
      linesDrawn += 1;
      line = words[i];
      if (linesDrawn >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, currY);
  }
};

/**
 * Render a ComicPage (or inside-cover / finale) onto a fast non-mipmapped CanvasTexture
 * matching the single overall message-box design with zero panel captions or bubbles.
 */
export const renderPageToTexture = async (page, book, isInsideCover = false) => {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fdfaf0';
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  ctx.fillStyle = 'rgba(17, 17, 17, 0.04)';
  for (let y = 12; y < TEX_H; y += 18) {
    for (let x = 12; x < TEX_W; x += 18) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  ctx.strokeStyle = '#26231d';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, TEX_W - 3, TEX_H - 3);

  if (isInsideCover) {
    ctx.fillStyle = '#111111';
    ctx.textAlign = 'center';
    ctx.font = 'bold 42px Bangers, Impact, sans-serif';
    ctx.fillText((book?.title || 'BIRTHDAY CHRONICLES').toUpperCase(), TEX_W / 2, TEX_H * 0.44);

    ctx.font = 'bold 20px "Comic Neue", sans-serif';
    const sub = book?.birthdayPersonName
      ? `A Special Interactive Comic Book for ${book.birthdayPersonName}`
      : 'COLLECTOR BIRTHDAY EDITION';
    ctx.fillText(sub, TEX_W / 2, TEX_H * 0.51);

    ctx.fillStyle = '#ffd400';
    ctx.fillRect(TEX_W / 2 - 140, TEX_H * 0.56, 280, 44);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.strokeRect(TEX_W / 2 - 140, TEX_H * 0.56, 280, 44);
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 20px Bangers, sans-serif';
    ctx.fillText('TURN THE PAGE TO BEGIN →', TEX_W / 2, TEX_H * 0.56 + 29);

    return configureFastCanvasTexture(canvas);
  }

  if (!page) {
    ctx.fillStyle = '#4f4b40';
    ctx.textAlign = 'center';
    ctx.font = 'bold 32px Bangers, sans-serif';
    ctx.fillText('END OF ISSUE', TEX_W / 2, TEX_H / 2);
    return configureFastCanvasTexture(canvas);
  }

  if (page.isFinalPage || page.layoutType === 'final-celebration') {
    ctx.fillStyle = '#e62429';
    ctx.fillRect(70, 80, TEX_W - 140, 74);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 4;
    ctx.strokeRect(70, 80, TEX_W - 140, 74);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 38px Bangers, Impact, sans-serif';
    ctx.fillText(book?.birthdayHeading || 'HAPPY BIRTHDAY, PAPA!', TEX_W / 2, 130);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(70, 190, TEX_W - 140, 620);
    ctx.strokeRect(70, 190, TEX_W - 140, 620);
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 21px "Comic Neue", sans-serif';
    const msg = (book?.dedicationMessage || page.birthdayMessage || '').split('\n');
    let my = 240;
    for (const para of msg) {
      if (!para.trim()) {
        my += 16;
        continue;
      }
      drawWrappedText(ctx, para, 98, my, TEX_W - 196, 28, 4, 'left');
      my += 54;
      if (my > 760) break;
    }

    return configureFastCanvasTexture(canvas);
  }

  const padX = 24;
  let cursorY = 24;
  const heading = (
    page.storyTitle?.trim() ||
    page.pageTitle?.trim() ||
    page.dateRangeLabel?.trim() ||
    `CHAPTER ${page.pageNumber}`
  ).toUpperCase();

  ctx.fillStyle = '#111111';
  ctx.textAlign = 'left';
  ctx.font = 'bold 24px Bangers, Impact, sans-serif';
  ctx.fillText(heading, padX, cursorY + 22);

  ctx.fillStyle = '#111111';
  ctx.fillRect(TEX_W - padX - 92, cursorY, 92, 28);
  ctx.fillStyle = '#ffd400';
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px Bangers, sans-serif';
  ctx.fillText(`PAGE ${page.pageNumber}`, TEX_W - padX - 46, cursorY + 20);

  cursorY += 36;
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(padX, cursorY);
  ctx.lineTo(TEX_W - padX, cursorY);
  ctx.stroke();
  cursorY += 12;

  const storySettings = book?.storytellingSettings || {};
  const showOverallMessage =
    storySettings.storytellingEnabled !== false &&
    storySettings.narrationEnabled !== false &&
    page.storyEnabled !== false;
  const overallMessage = (page.narration?.trim() || page.birthdayMessage?.trim() || '');
  const messageBoxH = showOverallMessage && overallMessage ? 76 : 0;

  const panels = Array.isArray(page.panels) ? page.panels : [];
  const gridH = TEX_H - cursorY - 22 - (messageBoxH ? messageBoxH + 14 : 0);
  const rects = computePanelRects(
    page.layoutType,
    panels.length,
    padX,
    cursorY,
    TEX_W - padX * 2,
    gridH,
    11
  );

  const loadedImgs = await Promise.all(
    panels.map((p) => (p.imageUrl ? loadCorsImage(p.imageUrl) : Promise.resolve(null)))
  );

  for (let i = 0; i < panels.length; i += 1) {
    const panel = panels[i];
    const r = rects[i];
    if (!r) continue;

    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();

    ctx.fillStyle = '#f5efe0';
    ctx.fillRect(r.x, r.y, r.w, r.h);

    const img = loadedImgs[i];
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      const panelAspect = r.w / r.h;
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const mismatch = Math.abs(Math.log(panelAspect / imgAspect));

      if (mismatch > 0.42) {
        ctx.fillStyle = '#17171d';
        ctx.fillRect(r.x, r.y, r.w, r.h);
        const scale = Math.min(r.w / img.naturalWidth, r.h / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.drawImage(img, r.x + (r.w - dw) / 2, r.y + (r.h - dh) / 2, dw, dh);
      } else {
        const scale = Math.max(r.w / img.naturalWidth, r.h / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        const dx = r.x + (r.w - dw) / 2;
        const dy = r.y + (r.h - dh) * 0.22;
        ctx.drawImage(img, dx, dy, dw, dh);
      }
    }

    if (panel.showPanelNumber !== false) {
      ctx.fillStyle = '#111111';
      ctx.fillRect(r.x + 6, r.y + 6, 22, 22);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 14px Bangers, sans-serif';
      ctx.fillText(String(panel.panelNumber ?? i + 1), r.x + 17, r.y + 22);
    }

    ctx.restore();

    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
  }

  if (showOverallMessage && overallMessage) {
    const boxY = TEX_H - 22 - messageBoxH;
    const boxW = TEX_W - padX * 2;
    ctx.fillStyle = '#111111';
    ctx.fillRect(padX + 4, boxY + 4, boxW, messageBoxH);
    ctx.fillStyle = '#fff5cc';
    ctx.fillRect(padX, boxY, boxW, messageBoxH);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.strokeRect(padX, boxY, boxW, messageBoxH);

    ctx.fillStyle = '#111111';
    ctx.font = 'italic bold 19px "Comic Neue", sans-serif';
    drawWrappedText(ctx, overallMessage, TEX_W / 2, boxY + 32, boxW - 36, 24, 2, 'center');
  }

  return configureFastCanvasTexture(canvas);
};

export const getOrRenderPageTexture = (page, book, isInsideCover = false, renderer = null) => {
  const key = getTextureCacheKey(page, book, isInsideCover);
  if (pageTextureCache.has(key)) {
    const entry = pageTextureCache.get(key);
    pageTextureCache.delete(key);
    pageTextureCache.set(key, entry);
    return entry.promise;
  }

  const promise = renderPageToTexture(page, book, isInsideCover).then((tex) => {
    const existing = pageTextureCache.get(key);
    if (existing) {
      existing.texture = tex;
      // Upload to GPU off the active animation loop when renderer is active & context not lost
      if (renderer && !existing.uploaded) {
        try {
          const gl = renderer.getContext?.();
          if (gl && !gl.isContextLost()) {
            renderer.initTexture(tex);
            existing.uploaded = true;
          }
        } catch {
          // Ignore if renderer already disposed
        }
      }
    }
    return tex;
  });

  if (pageTextureCache.size >= PAGE_PHYSICS_CONFIG.maxCachedTextures) {
    const oldestKey = pageTextureCache.keys().next().value;
    const evicted = pageTextureCache.get(oldestKey);
    pageTextureCache.delete(oldestKey);
    evicted?.texture?.dispose();
  }

  pageTextureCache.set(key, { promise, texture: null, uploaded: false });
  return promise;
};

export const getSyncCachedTexture = (page, book, isInsideCover = false) => {
  const key = getTextureCacheKey(page, book, isInsideCover);
  return pageTextureCache.get(key)?.texture || null;
};

export const prewarmPageTexture = (page, book, isInsideCover = false, renderer = null) => {
  if (!page && !isInsideCover) return;
  getOrRenderPageTexture(page, book, isInsideCover, renderer).catch(() => {});
};

export const disposeAllCachedPageTextures = () => {
  for (const [, entry] of pageTextureCache) {
    entry?.texture?.dispose();
  }
  pageTextureCache.clear();
};
