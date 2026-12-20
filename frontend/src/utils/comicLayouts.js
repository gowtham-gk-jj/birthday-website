export const COMIC_LAYOUTS = [
  {
    id: '4-hero-grid',
    label: '4 Panels — Hero Top + Trio',
    panelCount: 4,
    description: 'Large wide hero panel on top with three equal panels below.',
  },
  {
    id: '4-two-col',
    label: '4 Panels — Unequal Two-Column',
    panelCount: 4,
    description: 'Asymmetric two-column layout with wider left panels.',
  },
  {
    id: '4-diagonal-action',
    label: '4 Panels — Dynamic Diagonal',
    panelCount: 4,
    description: 'Action-angled top panels with solid base panels.',
  },
  {
    id: '5-hero-strip',
    label: '5 Panels — Dual Top + Trio',
    panelCount: 5,
    description: 'Two featured upper panels above three story beats.',
  },
  {
    id: '5-manga-split',
    label: '5 Panels — Manga Tall Left',
    panelCount: 5,
    description: 'Tall vertical anchor panel on the left with four grid panels.',
  },
  {
    id: '6-classic-grid',
    label: '6 Panels — Classic 2×3 Grid',
    panelCount: 6,
    description: 'Traditional three-row comic book storytelling grid.',
  },
  {
    id: '6-asymmetric',
    label: '6 Panels — Asymmetric Feature',
    panelCount: 6,
    description: 'Varied panel widths for pacing and dramatic emphasis.',
  },
  {
    id: '7-epic-spread',
    label: '7 Panels — Epic Finale Grid',
    panelCount: 7,
    description: 'Dense seven-panel montage across three dynamic rows.',
  },
  {
    id: 'final-celebration',
    label: 'Final Page — Birthday Celebration',
    panelCount: 0,
    description: 'Dedicated celebration page with message, dedication, and confetti.',
  },
];

export const getLayoutMeta = (layoutType) =>
  COMIC_LAYOUTS.find((l) => l.id === layoutType) || COMIC_LAYOUTS[0];

export const createPlaceholderPanels = (layoutType) => {
  const meta = getLayoutMeta(layoutType);
  return Array.from({ length: meta.panelCount }, (_, idx) => ({
    panelId: `panel-${idx + 1}`,
    slotIndex: idx,
    imageId: null,
    imageUrl: '',
    caption: '',
    speechBubble: {
      text: '',
      speaker: '',
      style: 'speech',
      position: 'top-left',
    },
    soundEffect: {
      text: '',
      color: '#ff2e4c',
      position: 'top-right',
      rotation: -10,
    },
    objectPosition: '50% 50%',
    cropZoom: 1,
    panelNumber: idx + 1,
    showPanelNumber: true,
    customSize: 'auto',
  }));
};
