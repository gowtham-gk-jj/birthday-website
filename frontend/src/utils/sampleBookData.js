import { createPlaceholderPanels } from './comicLayouts';

/**
 * Structural placeholder book shown when no published book is loaded from MongoDB yet.
 * Contains zero invented birthday names, photographs, or personal messages.
 */
export const SAMPLE_PLACEHOLDER_BOOK = {
  _id: 'sample-preview',
  title: 'BIRTHDAY CHRONICLES',
  birthdayPersonName: '',
  editionLabel: 'COLLECTOR BIRTHDAY EDITION',
  coverImage: '',
  description: '',
  theme: 'marvel-classic',
  status: 'draft',
  finalMessage: '',
  dedication: '',
  totalPages: 5,
};

export const SAMPLE_PLACEHOLDER_PAGES = [
  {
    _id: 'sample-page-1',
    pageNumber: 1,
    layoutType: '4-hero-grid',
    pageTitle: '',
    birthdayMessage: '',
    isFinalPage: false,
    panels: createPlaceholderPanels('4-hero-grid'),
  },
  {
    _id: 'sample-page-2',
    pageNumber: 2,
    layoutType: '5-manga-split',
    pageTitle: '',
    birthdayMessage: '',
    isFinalPage: false,
    panels: createPlaceholderPanels('5-manga-split'),
  },
  {
    _id: 'sample-page-3',
    pageNumber: 3,
    layoutType: '6-asymmetric',
    pageTitle: '',
    birthdayMessage: '',
    isFinalPage: false,
    panels: createPlaceholderPanels('6-asymmetric'),
  },
  {
    _id: 'sample-page-4',
    pageNumber: 4,
    layoutType: '7-epic-spread',
    pageTitle: '',
    birthdayMessage: '',
    isFinalPage: false,
    panels: createPlaceholderPanels('7-epic-spread'),
  },
  {
    _id: 'sample-page-5',
    pageNumber: 5,
    layoutType: 'final-celebration',
    pageTitle: '',
    birthdayMessage: '',
    isFinalPage: true,
    panels: [],
  },
];
