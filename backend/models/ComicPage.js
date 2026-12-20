import mongoose from 'mongoose';

const speechBubbleSchema = new mongoose.Schema(
  {
    text: { type: String, trim: true, maxlength: 240, default: '' },
    speaker: { type: String, trim: true, maxlength: 60, default: '' },
    style: {
      type: String,
      enum: ['speech', 'thought', 'shout', 'caption-box'],
      default: 'speech',
    },
    position: {
      type: String,
      enum: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
      default: 'top-left',
    },
  },
  { _id: false }
);

const soundEffectSchema = new mongoose.Schema(
  {
    text: { type: String, trim: true, maxlength: 30, default: '' },
    color: { type: String, trim: true, default: '#ff2e4c' },
    position: {
      type: String,
      enum: ['top-left', 'top-right', 'center', 'bottom-left', 'bottom-right'],
      default: 'top-right',
    },
    rotation: { type: Number, default: -10, min: -45, max: 45 },
  },
  { _id: false }
);

const speechBubbleItemSchema = new mongoose.Schema(
  {
    id: { type: String, trim: true, default: () => `bubble-${Date.now()}` },
    text: { type: String, trim: true, maxlength: 240, default: '' },
    type: {
      type: String,
      enum: ['speech', 'thought', 'shout', 'whisper', 'narration', 'emotional'],
      default: 'speech',
    },
    positionX: { type: Number, default: 10, min: 0, max: 85 },
    positionY: { type: Number, default: 10, min: 0, max: 85 },
    width: { type: Number, default: 140, min: 70, max: 260 },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const panelSchema = new mongoose.Schema(
  {
    panelId: {
      type: String,
      required: true,
      trim: true,
    },
    slotIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    imageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Image',
      default: null,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    caption: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    captionPosition: {
      type: String,
      enum: ['bottom', 'top', 'top-left', 'bottom-right'],
      default: 'bottom',
    },
    captionEnabled: {
      type: Boolean,
      default: true,
    },
    speechBubble: {
      type: speechBubbleSchema,
      default: () => ({}),
    },
    speechBubbles: {
      type: [speechBubbleItemSchema],
      default: [],
    },
    soundEffect: {
      type: soundEffectSchema,
      default: () => ({}),
    },
    objectPosition: {
      type: String,
      trim: true,
      default: '50% 50%',
    },
    cropZoom: {
      type: Number,
      default: 1,
      min: 1,
      max: 2.5,
    },
    panelNumber: {
      type: Number,
      default: null,
    },
    showPanelNumber: {
      type: Boolean,
      default: true,
    },
    customSize: {
      type: String,
      enum: ['auto', 'hero', 'wide', 'tall', 'compact'],
      default: 'auto',
    },
  },
  { _id: false }
);

const comicPageSchema = new mongoose.Schema(
  {
    birthdayBookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BirthdayBook',
      required: true,
      index: true,
    },
    pageNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    layoutType: {
      type: String,
      required: true,
      enum: [
        '4-hero-grid',
        '4-two-col',
        '4-diagonal-action',
        '5-hero-strip',
        '5-manga-split',
        '6-classic-grid',
        '6-asymmetric',
        '7-epic-spread',
        'final-celebration',
      ],
      default: '4-hero-grid',
    },
    panels: {
      type: [panelSchema],
      default: [],
      validate: {
        validator: function (arr) {
          if (this.layoutType === 'final-celebration') return true;
          return arr.length >= 0 && arr.length <= 7;
        },
        message: 'A comic page can have at most 7 panels',
      },
    },
    pageTitle: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    storyTitle: {
      type: String,
      trim: true,
      maxlength: 140,
      default: '',
    },
    narration: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    storyEnabled: {
      type: Boolean,
      default: true,
    },
    dateRangeLabel: {
      type: String,
      trim: true,
      maxlength: 140,
      default: '',
    },
    isFinalPhotoException: {
      type: Boolean,
      default: false,
    },
    chronologicalOverride: {
      type: Boolean,
      default: false,
    },
    birthdayMessage: {
      type: String,
      trim: true,
      maxlength: 1200,
      default: '',
    },
    messageStyle: {
      fontFamily: {
        type: String,
        enum: ['comic', 'bangers', 'modern'],
        default: 'comic',
      },
      position: {
        type: String,
        enum: ['top', 'bottom', 'overlay'],
        default: 'bottom',
      },
    },
    isFinalPage: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

comicPageSchema.index({ birthdayBookId: 1, pageNumber: 1 }, { unique: true });

export default mongoose.model('ComicPage', comicPageSchema);
