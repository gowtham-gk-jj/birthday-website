/**
 * Standardised minimum reading duration (ms) applied AFTER each message's
 * entrance animation completes. Entrance animation time is never counted.
 */
export const MESSAGE_READ_DURATION = 30000;

export const DEFAULT_INTRO_STORY = {
  openingMessage: 'Some people make life more beautiful simply by being part of it...',
  revealLine1: 'Today is not just another day...',
  revealLine2: 'Today, we celebrate someone truly special.',
  chapters: [
    {
      id: 1,
      title: 'A Special Person',
      message:
        'Some names are more than words. They carry love, laughter and countless beautiful feelings.',
    },
    {
      id: 2,
      title: 'Little Names, Endless Love',
      message:
        'Every little nickname holds a special place in our hearts. Every smile becomes a memory worth keeping forever.',
    },
    {
      id: 3,
      title: 'Beautiful Little Memories',
      message:
        'Life becomes beautiful through the little moments we share, the laughter we remember and the happiness we create together.',
    },
    {
      id: 4,
      title: 'Love Beyond Words',
      message:
        'Words can never fully express how special someone is. Some feelings are simply too precious to explain.',
    },
    {
      id: 5,
      title: 'A Day Made Special',
      message:
        'Today is a celebration of you, the happiness you bring and all the beautiful memories still waiting to be made.',
    },
  ],
  birthdayLetter: `To our dearest PAPA,

Some people make ordinary moments unforgettable. Your presence makes memories more beautiful, and your place in our hearts is truly special.

Every little nickname carries affection, every smile holds a memory, and every moment together becomes something precious.

On your birthday, we wish you endless happiness, good health, peace and countless reasons to smile.

May the coming days bring you beautiful memories, wonderful surprises and all the love you deserve.

Happy Birthday, PAPA!

With endless love.`,
  giftMessage:
    'To someone who makes every memory special,\nmay your birthday be filled with endless love,\nhappiness and beautiful moments.',
};

export const mergeIntroStory = (custom) => {
  if (!custom || typeof custom !== 'object') return DEFAULT_INTRO_STORY;
  const chapters = DEFAULT_INTRO_STORY.chapters.map((def, idx) => {
    const c = custom.chapters?.[idx];
    return {
      ...def,
      ...(c?.title ? { title: c.title } : {}),
      ...(c?.message ? { message: c.message } : {}),
    };
  });
  return {
    openingMessage: custom.openingMessage || DEFAULT_INTRO_STORY.openingMessage,
    revealLine1: custom.revealLine1 || DEFAULT_INTRO_STORY.revealLine1,
    revealLine2: custom.revealLine2 || DEFAULT_INTRO_STORY.revealLine2,
    chapters,
    birthdayLetter: custom.birthdayLetter || DEFAULT_INTRO_STORY.birthdayLetter,
    giftMessage: custom.giftMessage || DEFAULT_INTRO_STORY.giftMessage,
  };
};
