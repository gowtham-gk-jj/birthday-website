import BirthdayBook from '../models/BirthdayBook.js';
import ComicPage from '../models/ComicPage.js';
import Image from '../models/Image.js';
import { createEmptyPanelsForLayout } from '../services/pageGenerator.js';
import { populateStorytellingForBook } from '../services/storytellingService.js';

export const createBook = async (req, res, next) => {
  try {
    const {
      title,
      birthdayPersonName = '',
      editionLabel = 'COLLECTOR BIRTHDAY EDITION',
      coverImage = '',
      coverImagePublicId = '',
      description = '',
      theme = 'marvel-classic',
      status = 'draft',
      initializeStarterPages = true,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Book title is required' });
    }

    const book = await BirthdayBook.create({
      title: title.trim(),
      birthdayPersonName: birthdayPersonName.trim(),
      editionLabel: editionLabel.trim(),
      coverImage,
      coverImagePublicId,
      description: description.trim(),
      theme,
      status,
      totalPages: 0,
    });

    if (initializeStarterPages) {
      const starterLayouts = [
        '4-hero-grid',
        '5-manga-split',
        '6-classic-grid',
        '7-epic-spread',
        'final-celebration',
      ];

      const pagesToInsert = starterLayouts.map((layoutType, index) => ({
        birthdayBookId: book._id,
        pageNumber: index + 1,
        layoutType,
        panels: createEmptyPanelsForLayout(layoutType),
        pageTitle: '',
        birthdayMessage: '',
        isFinalPage: layoutType === 'final-celebration',
      }));

      await ComicPage.insertMany(pagesToInsert);
      book.totalPages = pagesToInsert.length;
      await book.save();
    }

    res.status(201).json(book);
  } catch (error) {
    next(error);
  }
};

export const getBooks = async (req, res, next) => {
  try {
    const filter = req.query.status ? { status: req.query.status } : {};
    const books = await BirthdayBook.find(filter).sort({ updatedAt: -1 });
    res.json(books);
  } catch (error) {
    next(error);
  }
};

export const getBookById = async (req, res, next) => {
  try {
    const book = await BirthdayBook.findById(req.params.id);
    if (!book) {
      return res.status(404).json({ message: 'Birthday book not found' });
    }

    const pages = await ComicPage.find({ birthdayBookId: book._id }).sort({ pageNumber: 1 });
    res.json({ book, pages });
  } catch (error) {
    next(error);
  }
};

export const updateBook = async (req, res, next) => {
  try {
    const allowedFields = [
      'title',
      'birthdayPersonName',
      'editionLabel',
      'coverImage',
      'coverImagePublicId',
      'description',
      'theme',
      'status',
      'finalMessage',
      'dedication',
      'birthdayHeading',
      'dedicationMessage',
      'senderName',
      'storytellingSettings',
      'introStory',
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const book = await BirthdayBook.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!book) {
      return res.status(404).json({ message: 'Birthday book not found' });
    }

    res.json(book);
  } catch (error) {
    next(error);
  }
};

export const deleteBook = async (req, res, next) => {
  try {
    const book = await BirthdayBook.findById(req.params.id);
    if (!book) {
      return res.status(404).json({ message: 'Birthday book not found' });
    }

    await ComicPage.deleteMany({ birthdayBookId: book._id });
    await Image.deleteMany({ birthdayBookId: book._id });
    await book.deleteOne();

    res.json({ message: 'Birthday book and associated pages deleted' });
  } catch (error) {
    next(error);
  }
};

export const populateBookStorytelling = async (req, res, next) => {
  try {
    const forceReset = req.body?.forceReset !== false;
    const rawPageNum = req.body?.pageNumber;
    const pageNumber =
      rawPageNum !== undefined && rawPageNum !== null ? Number(rawPageNum) : null;
    const result = await populateStorytellingForBook(req.params.id, {
      forceReset,
      pageNumber: Number.isFinite(pageNumber) ? pageNumber : null,
    });
    res.json({
      message:
        pageNumber !== null
          ? `Original message restored for page ${pageNumber}`
          : 'Single overall storytelling message applied across all pages',
      pagesUpdated: result.pagesUpdated,
      updatedPage: result.updatedPage,
      book: result.book,
    });
  } catch (error) {
    next(error);
  }
};
