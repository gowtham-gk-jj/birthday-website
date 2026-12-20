import mongoose from 'mongoose';

const imageSchema = new mongoose.Schema(
  {
    birthdayBookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BirthdayBook',
      required: true,
      index: true,
    },
    cloudinaryPublicId: {
      type: String,
      required: true,
      trim: true,
    },
    secureUrl: {
      type: String,
      required: true,
      trim: true,
    },
    thumbnailUrl: {
      type: String,
      trim: true,
      default: '',
    },
    originalFilename: {
      type: String,
      required: true,
      trim: true,
    },
    folderPath: {
      type: String,
      trim: true,
      default: '',
    },
    captureDate: {
      type: Date,
      default: null,
      index: true,
    },
    captureDateSource: {
      type: String,
      enum: [
        'exif-original',
        'exif-create',
        'exif-digitized',
        'embedded-metadata',
        'zip-entry-date',
        'unknown',
      ],
      default: 'unknown',
    },
    uploadDate: {
      type: Date,
      default: Date.now,
    },
    width: {
      type: Number,
      default: 0,
    },
    height: {
      type: Number,
      default: 0,
    },
    format: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    fileHash: {
      type: String,
      trim: true,
      index: true,
    },
    dHash: {
      type: String,
      trim: true,
      default: '',
    },
    aHash: {
      type: String,
      trim: true,
      default: '',
    },
    isDuplicate: {
      type: Boolean,
      default: false,
      index: true,
    },
    duplicateReason: {
      type: String,
      trim: true,
      default: '',
    },
    uncertainMatchWith: [
      {
        originalFilename: String,
        distance: Number,
        _id: false,
      },
    ],
    assignedPageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ComicPage',
      default: null,
    },
    assignedPanelId: {
      type: String,
      trim: true,
      default: null,
    },
    sortOrder: {
      type: Number,
      default: 0,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

imageSchema.index({ birthdayBookId: 1, captureDate: 1, sortOrder: 1 });
imageSchema.index({ birthdayBookId: 1, fileHash: 1 });

export default mongoose.model('Image', imageSchema);
