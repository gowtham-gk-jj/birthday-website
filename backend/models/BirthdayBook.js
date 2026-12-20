import mongoose from 'mongoose';

const birthdayBookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Book title is required'],
      trim: true,
      maxlength: 140,
      default: 'BIRTHDAY CHRONICLES',
    },
    birthdayPersonName: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    editionLabel: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'COLLECTOR BIRTHDAY EDITION',
    },
    coverImage: {
      type: String,
      trim: true,
      default: '',
    },
    coverImagePublicId: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    theme: {
      type: String,
      enum: ['marvel-classic', 'manga-ink', 'pop-art', 'golden-age'],
      default: 'marvel-classic',
    },
    totalPages: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
    },
    finalMessage: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    dedication: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    birthdayHeading: {
      type: String,
      trim: true,
      maxlength: 140,
      default: 'HAPPY BIRTHDAY, PAPA!',
    },
    dedicationMessage: {
      type: String,
      trim: true,
      maxlength: 3000,
      default:
        'Dear Papa,\n\nThank you for being a special part of our lives.\n\nEvery photograph in this book holds a memory, every smile tells a story, and every moment reminds us how precious these memories are.\n\nMay your life always be filled with happiness, good health, peace and endless reasons to smile.\n\nThank you for all the love, care and beautiful memories.\n\nWishing you a very Happy Birthday, Papa!\n\nWith lots of love ❤️',
    },
    senderName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    storytellingSettings: {
      storytellingEnabled: { type: Boolean, default: true },
      captionsEnabled: { type: Boolean, default: true },
      speechBubblesEnabled: { type: Boolean, default: true },
      narrationEnabled: { type: Boolean, default: true },
    },
    processingReport: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    introStory: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

birthdayBookSchema.index({ status: 1, updatedAt: -1 });

export default mongoose.model('BirthdayBook', birthdayBookSchema);
