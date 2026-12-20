export const LAYOUT_PANEL_COUNTS = {
  '4-hero-grid': 4,
  '4-two-col': 4,
  '4-diagonal-action': 4,
  '5-hero-strip': 5,
  '5-manga-split': 5,
  '6-classic-grid': 6,
  '6-asymmetric': 6,
  '7-epic-spread': 7,
  'final-celebration': 0,
};

export const createEmptyPanelsForLayout = (layoutType, existingPanels = []) => {
  const targetCount = LAYOUT_PANEL_COUNTS[layoutType] ?? 4;
  if (targetCount === 0) return [];

  const panels = [];
  for (let i = 0; i < targetCount; i += 1) {
    const prev = existingPanels[i];
    panels.push({
      panelId: prev?.panelId || `panel-${i + 1}`,
      slotIndex: i,
      imageId: prev?.imageId || null,
      imageUrl: prev?.imageUrl || '',
      caption: prev?.caption || '',
      speechBubble: prev?.speechBubble || {
        text: '',
        speaker: '',
        style: 'speech',
        position: 'top-left',
      },
      soundEffect: prev?.soundEffect || {
        text: '',
        color: '#ff2e4c',
        position: 'top-right',
        rotation: -10,
      },
      objectPosition: prev?.objectPosition || '50% 50%',
      cropZoom: prev?.cropZoom || 1,
      panelNumber: prev?.panelNumber ?? i + 1,
      showPanelNumber: prev?.showPanelNumber ?? true,
      customSize: prev?.customSize || 'auto',
    });
  }
  return panels;
};

export const buildPageFromBatch = (birthdayBookId, batch) => {
  const panels = batch.images.map((img, idx) => ({
    panelId: `panel-${idx + 1}`,
    slotIndex: idx,
    imageId: img._id,
    imageUrl: img.secureUrl,
    caption: '',
    speechBubble: { text: '', speaker: '', style: 'speech', position: 'top-left' },
    soundEffect: { text: '', color: '#ff2e4c', position: 'top-right', rotation: -10 },
    objectPosition: '50% 50%',
    cropZoom: 1,
    panelNumber: idx + 1,
    showPanelNumber: true,
    customSize: idx === 0 ? 'hero' : 'auto',
  }));

  return {
    birthdayBookId,
    pageNumber: batch.pageNumber,
    layoutType: batch.layoutType,
    panels,
    pageTitle: batch.dateRangeLabel || '',
    dateRangeLabel: batch.dateRangeLabel || '',
    isFinalPhotoException: Boolean(batch.isFinalPhotoException),
    chronologicalOverride: false,
    birthdayMessage: '',
    isFinalPage: false,
  };
};
