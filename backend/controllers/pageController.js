import ComicPage from '../models/ComicPage.js';
import BirthdayBook from '../models/BirthdayBook.js';
import { createEmptyPanelsForLayout } from '../services/pageGenerator.js';

const syncTotalPages = async (birthdayBookId) => {
  const count = await ComicPage.countDocuments({ birthdayBookId });
  await BirthdayBook.findByIdAndUpdate(birthdayBookId, { totalPages: count });
};

export const createPage = async (req, res, next) => {
  try {
    const {
      birthdayBookId,
      layoutType = '4-hero-grid',
      pageTitle = '',
      birthdayMessage = '',
      panels,
      isFinalPage = false,
    } = req.body;

    if (!birthdayBookId) {
      return res.status(400).json({ message: 'birthdayBookId is required' });
    }

    const book = await BirthdayBook.findById(birthdayBookId);
    if (!book) {
      return res.status(404).json({ message: 'Birthday book not found' });
    }

    const existingCount = await ComicPage.countDocuments({ birthdayBookId });
    const pageNumber = req.body.pageNumber || existingCount + 1;

    const resolvedLayout = isFinalPage ? 'final-celebration' : layoutType;
    const resolvedPanels =
      Array.isArray(panels) && panels.length > 0
        ? panels
        : createEmptyPanelsForLayout(resolvedLayout);

    const page = await ComicPage.create({
      birthdayBookId,
      pageNumber,
      layoutType: resolvedLayout,
      panels: resolvedPanels,
      pageTitle,
      birthdayMessage,
      isFinalPage: resolvedLayout === 'final-celebration',
    });

    await syncTotalPages(birthdayBookId);
    res.status(201).json(page);
  } catch (error) {
    next(error);
  }
};

export const getPagesByBook = async (req, res, next) => {
  try {
    const pages = await ComicPage.find({ birthdayBookId: req.params.bookId }).sort({
      pageNumber: 1,
    });
    res.json(pages);
  } catch (error) {
    next(error);
  }
};

export const updatePage = async (req, res, next) => {
  try {
    const page = await ComicPage.findById(req.params.id);
    if (!page) {
      return res.status(404).json({ message: 'Comic page not found' });
    }

    const {
      layoutType,
      panels,
      pageTitle,
      storyTitle,
      narration,
      storyEnabled,
      birthdayMessage,
      messageStyle,
      isFinalPage,
    } = req.body;

    if (layoutType && layoutType !== page.layoutType) {
      page.layoutType = layoutType;
      page.isFinalPage = layoutType === 'final-celebration';
      if (!panels) {
        page.panels = createEmptyPanelsForLayout(layoutType, page.panels);
      }
    }

    if (Array.isArray(panels)) {
      page.panels = panels;
    }
    if (pageTitle !== undefined) page.pageTitle = pageTitle;
    if (storyTitle !== undefined) page.storyTitle = storyTitle;
    if (narration !== undefined) page.narration = narration;
    if (storyEnabled !== undefined) page.storyEnabled = storyEnabled;
    if (birthdayMessage !== undefined) page.birthdayMessage = birthdayMessage;
    if (messageStyle !== undefined) page.messageStyle = messageStyle;
    if (isFinalPage !== undefined) page.isFinalPage = isFinalPage;

    const updated = await page.save();
    res.json(updated);
  } catch (error) {
    next(error);
  }
};

export const updatePageMessage = async (req, res, next) => {
  try {
    const page = await ComicPage.findById(req.params.id);
    if (!page) {
      return res.status(404).json({ message: 'Comic page not found' });
    }

    const {
      pageTitle,
      storyTitle,
      narration,
      storyEnabled,
      birthdayMessage,
      messageStyle,
      panelAnnotations,
    } = req.body;

    if (pageTitle !== undefined) page.pageTitle = pageTitle;
    if (storyTitle !== undefined) page.storyTitle = storyTitle;
    if (narration !== undefined) page.narration = narration;
    if (storyEnabled !== undefined) page.storyEnabled = storyEnabled;
    if (birthdayMessage !== undefined) page.birthdayMessage = birthdayMessage;
    if (messageStyle !== undefined) page.messageStyle = messageStyle;

    if (Array.isArray(panelAnnotations)) {
      page.panels = page.panels.map((panel) => {
        const ann = panelAnnotations.find((a) => a.panelId === panel.panelId);
        if (!ann) return panel;
        return {
          ...panel.toObject(),
          caption: ann.caption ?? panel.caption,
          captionPosition: ann.captionPosition ?? panel.captionPosition,
          captionEnabled: ann.captionEnabled ?? panel.captionEnabled,
          speechBubble: ann.speechBubble ?? panel.speechBubble,
          speechBubbles: ann.speechBubbles ?? panel.speechBubbles,
          soundEffect: ann.soundEffect ?? panel.soundEffect,
        };
      });
    }

    const updated = await page.save();
    res.json(updated);
  } catch (error) {
    next(error);
  }
};

export const reorderPages = async (req, res, next) => {
  try {
    const { birthdayBookId, orderedPageIds } = req.body;
    if (!birthdayBookId || !Array.isArray(orderedPageIds) || orderedPageIds.length === 0) {
      return res.status(400).json({ message: 'birthdayBookId and orderedPageIds array are required' });
    }

    // Offset pageNumbers temporarily to avoid unique compound index collisions
    const tempOffset = 10000;
    await Promise.all(
      orderedPageIds.map((pageId, index) =>
        ComicPage.findOneAndUpdate(
          { _id: pageId, birthdayBookId },
          { pageNumber: tempOffset + index + 1 }
        )
      )
    );

    await Promise.all(
      orderedPageIds.map((pageId, index) =>
        ComicPage.findOneAndUpdate({ _id: pageId, birthdayBookId }, { pageNumber: index + 1 })
      )
    );

    const pages = await ComicPage.find({ birthdayBookId }).sort({ pageNumber: 1 });
    res.json(pages);
  } catch (error) {
    next(error);
  }
};

export const deletePage = async (req, res, next) => {
  try {
    const page = await ComicPage.findById(req.params.id);
    if (!page) {
      return res.status(404).json({ message: 'Comic page not found' });
    }

    const bookId = page.birthdayBookId;
    await page.deleteOne();

    const remaining = await ComicPage.find({ birthdayBookId: bookId }).sort({ pageNumber: 1 });
    await Promise.all(
      remaining.map((p, idx) =>
        ComicPage.findByIdAndUpdate(p._id, { pageNumber: idx + 1 })
      )
    );

    await syncTotalPages(bookId);
    res.json({ message: 'Page deleted and remaining pages renumbered' });
  } catch (error) {
    next(error);
  }
};
