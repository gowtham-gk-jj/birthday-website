import BirthdayBook from '../models/BirthdayBook.js';
import ComicPage from '../models/ComicPage.js';

export const DEFAULT_DEDICATION_MESSAGE =
  'Dear Papa,\n\nThank you for being a special part of our lives.\n\nEvery photograph in this book holds a memory, every smile tells a story, and every moment reminds us how precious these memories are.\n\nMay your life always be filled with happiness, good health, peace and endless reasons to smile.\n\nThank you for all the love, care and beautiful memories.\n\nWishing you a very Happy Birthday, Papa!\n\nWith lots of love ❤️';

/**
 * Exactly ONE distinct, warm, heartfelt overall message per photo page (Pages 1–49).
 * Organized across the 5 existing storytelling stages, without inventing unsupported events.
 */
export const DEFAULT_PAGE_MESSAGES = {
  // Stage 1: THE BEGINNING (Pages 1–7)
  1: 'Every cherished memory book begins with quiet snapshots that still make us smile today.',
  2: 'Looking back across the passing seasons, every frame here holds a piece of our story.',
  3: 'Some days arrive softly and stay in our hearts long after they have passed.',
  4: 'A handful of honest moments, captured just as they were and treasured ever since.',
  5: 'As one year gently turned into the next, these smiles remained our brightest gift.',
  6: 'Through ordinary days and new beginnings, warmth followed everywhere you went.',
  7: 'Early pages like these remind us how rich a journey is built one moment at a time.',

  // Stage 2: GROWING MEMORIES (Pages 8–18)
  8: 'One unforgettable day filled with frame after frame worth keeping close forever.',
  9: 'Laughter lingers between these photographs, turning simple moments into lasting keepsakes.',
  10: 'Little everyday scenes that quietly became the memories we return to most often.',
  11: 'Every candid smile tells us more about happiness than words ever could.',
  12: 'With each passing week, the collection grew warmer, fuller, and even more meaningful.',
  13: 'A single day so bright with good company that it deserved a whole chapter of its own.',
  14: 'These snapshots capture the calm, steady joy that makes shared time feel timeless.',
  15: 'Simple togetherness has a gentle way of turning fleeting hours into golden memories.',
  16: 'Frame by frame, the joy of being together shines through every corner of this page.',
  17: 'From quiet pauses to wide smiles, every moment here feels deeply worth remembering.',
  18: 'The seasons moved gently forward, adding even more warmth to our growing story.',

  // Stage 3: BEAUTIFUL MOMENTS (Pages 19–31)
  19: 'There are days whose beauty stays crisp and vivid every time we open this book.',
  20: 'So many genuine smiles gathered in one place, reminding us what truly matters.',
  21: 'From one bright afternoon to the next, happiness stayed right at the center.',
  22: 'Golden days like these feel like little treasures safely tucked away in time.',
  23: 'As the year drew closer to its end, every photograph carried a quiet sense of gratitude.',
  24: 'Winter air feels warmer when it is filled with moments as heartfelt as these.',
  25: 'Some dates deserve more than one page simply because the memories shine so brightly.',
  26: 'Each snapshot here feels like pausing time to appreciate a truly lovely day.',
  27: 'Even a quiet glance across these frames brings back the comfort of that afternoon.',
  28: 'So much warmth, closeness, and ease captured effortlessly within a single day.',
  29: 'The very next day brought even more smiles to carry forward with us.',
  30: 'Moments like these remind us how lucky we are to hold such memories together.',
  31: 'Stepping toward a brand-new year with hearts full of gratitude for everything behind us.',

  // Stage 4: CELEBRATIONS & TOGETHERNESS (Pages 32–43)
  32: 'Welcoming a new year surrounded by the warmth and joy captured on this page.',
  33: 'The best chapters are always the ones shared side by side with the people we love.',
  34: 'Every new month brought fresh reasons to smile, pause, and capture another memory.',
  35: 'Lighthearted energy and effortless happiness fill every corner of this chapter.',
  36: 'From lively gatherings to peaceful moments, every frame reflects a life well cherished.',
  37: 'These months remind us that joy grows stronger whenever it is shared.',
  38: 'A full, heartwarming day preserved so we can revisit its smiles anytime we wish.',
  39: 'Togetherness is the quiet thread that ties every one of these photographs into a story.',
  40: 'From midsummer days to calmer afternoons, your presence makes every memory brighter.',
  41: 'Year-end warmth settles gently over these photographs, turning time into lasting love.',
  42: 'Closing out another wonderful year with grateful hearts and unforgettable frames.',
  43: 'As one chapter fades into the next, these memories stay forever young in our hearts.',

  // Stage 5: BIRTHDAY DEDICATION (Pages 44–49)
  44: 'Moving into a fresh year filled with more moments to smile about and hold dear.',
  45: 'Every page brings us closer to celebrating you and everything you mean to us, Papa.',
  46: 'Through every season captured here, kindness and warmth remain the heart of the story.',
  47: 'Time keeps moving forward, yet the love held inside these photographs never fades.',
  48: 'Almost five years of smiles lead gently to this final stretch of our memory book.',
  49: 'One last look back at our favorite moments before turning the page to celebrate you.',
};

const getStageTitleForPage = (pageNumber, totalPhotoPages) => {
  const ratio = pageNumber / Math.max(1, totalPhotoPages);
  if (ratio <= 0.16) return 'THE BEGINNING';
  if (ratio <= 0.38) return 'GROWING MEMORIES';
  if (ratio <= 0.65) return 'BEAUTIFUL MOMENTS';
  if (ratio <= 0.88) return 'CELEBRATIONS & TOGETHERNESS';
  return 'BIRTHDAY DEDICATION';
};

export const getDefaultMessageForPage = (pageNumber, isFinalPage = false) => {
  if (isFinalPage || pageNumber === 50) {
    return DEFAULT_DEDICATION_MESSAGE;
  }
  return (
    DEFAULT_PAGE_MESSAGES[pageNumber] ||
    `A treasured chapter of memories on page ${pageNumber}, kept close with love for Papa.`
  );
};

/**
 * Safely populates exactly ONE overall storytelling message per page
 * and removes separate captions & speech bubbles,
 * WITHOUT altering any photo URLs, image IDs, chronological order, or layouts.
 */
export const populateStorytellingForBook = async (
  birthdayBookId,
  { forceReset = true, pageNumber = null } = {}
) => {
  const book = await BirthdayBook.findById(birthdayBookId);
  if (!book) throw new Error('Birthday book not found');

  if (pageNumber === null) {
    if (forceReset || !book.birthdayHeading) {
      book.birthdayHeading = 'HAPPY BIRTHDAY, PAPA!';
    }
    if (forceReset || !book.dedicationMessage) {
      book.dedicationMessage = DEFAULT_DEDICATION_MESSAGE;
    }
    book.storytellingSettings = {
      storytellingEnabled: true,
      captionsEnabled: false,
      speechBubblesEnabled: false,
      narrationEnabled: true,
    };
    await book.save();
  }

  const query = pageNumber !== null ? { birthdayBookId, pageNumber } : { birthdayBookId };
  const pages = await ComicPage.find(query).sort({ pageNumber: 1 });
  const totalPhotoPages = await ComicPage.countDocuments({
    birthdayBookId,
    isFinalPage: { $ne: true },
    layoutType: { $ne: 'final-celebration' },
  });

  for (const page of pages) {
    if (page.isFinalPage || page.layoutType === 'final-celebration') {
      page.storyTitle = 'HAPPY BIRTHDAY, PAPA!';
      page.narration = '';
      page.birthdayMessage = '';
      page.storyEnabled = true;
      await page.save();

      if (pageNumber !== null) {
        book.birthdayHeading = 'HAPPY BIRTHDAY, PAPA!';
        book.dedicationMessage = DEFAULT_DEDICATION_MESSAGE;
        await book.save();
      }
      continue;
    }

    if (forceReset || !page.storyTitle) {
      page.storyTitle = getStageTitleForPage(page.pageNumber, totalPhotoPages);
    }

    if (forceReset || !page.narration) {
      page.narration = getDefaultMessageForPage(page.pageNumber, false);
    }
    // Guarantee no competing second message box on the page
    page.birthdayMessage = '';
    page.storyEnabled = true;

    // Remove individual photo captions & speech bubbles so each page has ONE message
    page.panels = page.panels.map((panel) => {
      const pObj = panel.toObject ? panel.toObject() : { ...panel };
      pObj.caption = '';
      pObj.captionEnabled = false;
      pObj.speechBubbles = [];
      pObj.speechBubble = { text: '', speaker: '', style: 'speech', position: 'top-left' };
      return pObj;
    });

    await page.save();
  }

  return {
    book,
    pagesUpdated: pages.length,
    updatedPage: pageNumber !== null ? pages[0] || null : null,
  };
};
