import path from 'path';
import fs from 'fs/promises';
import BirthdayBook from '../models/BirthdayBook.js';
import ComicPage from '../models/ComicPage.js';
import Image from '../models/Image.js';
import cloudinary, {
  isCloudinaryConfigured,
  buildTransformedUrls,
} from '../config/cloudinary.js';
import { extractSupportedImagesFromZip, cleanupTempFiles } from '../services/zipService.js';
import { extractImageMetadata } from '../services/imageMetadataService.js';
import { detectDuplicates, hammingDistance64 } from '../services/duplicateService.js';
import {
  getChronologicalImages,
  organizeImagesIntoPageBatches,
  validateComicIntegrity,
} from '../services/imageOrganizer.js';
import { buildPageFromBatch } from '../services/pageGenerator.js';

const uploadSingleToCloudinary = async (filePath, folder, retries = 1) => {
  try {
    return await cloudinary.uploader.upload(filePath, {
      folder,
      resource_type: 'image',
      use_filename: true,
      unique_filename: true,
      timeout: 60000,
    });
  } catch (err) {
    if (retries > 0) {
      return uploadSingleToCloudinary(filePath, folder, retries - 1);
    }
    throw err;
  }
};

export const generateChronologicalPagesInternal = async (birthdayBookId) => {
  const sortedImages = await getChronologicalImages(birthdayBookId);
  const { batches, exceptionMessage } = organizeImagesIntoPageBatches(sortedImages);

  // Preserve any existing final-celebration page message/style if present
  const existingFinale = await ComicPage.findOne({
    birthdayBookId,
    $or: [{ isFinalPage: true }, { layoutType: 'final-celebration' }],
  }).lean();

  await ComicPage.deleteMany({ birthdayBookId });

  const pageDocsData = batches.map((batch) => buildPageFromBatch(birthdayBookId, batch));

  // Append dedicated final celebration page
  pageDocsData.push({
    birthdayBookId,
    pageNumber: pageDocsData.length + 1,
    layoutType: 'final-celebration',
    panels: [],
    pageTitle: existingFinale?.pageTitle || '',
    dateRangeLabel: '',
    birthdayMessage: existingFinale?.birthdayMessage || '',
    isFinalPage: true,
  });

  const insertedPages = await ComicPage.insertMany(pageDocsData);

  // Sync Image.assignedPageId and Image.assignedPanelId
  const bulkImageOps = [];
  for (const page of insertedPages) {
    if (page.isFinalPage) continue;
    for (const panel of page.panels) {
      if (panel.imageId) {
        bulkImageOps.push({
          updateOne: {
            filter: { _id: panel.imageId },
            update: {
              $set: {
                assignedPageId: page._id,
                assignedPanelId: panel.panelId,
              },
            },
          },
        });
      }
    }
  }
  if (bulkImageOps.length > 0) {
    await Image.bulkWrite(bulkImageOps);
  }

  await BirthdayBook.findByIdAndUpdate(birthdayBookId, {
    totalPages: insertedPages.length,
  });

  const integrity = await validateComicIntegrity(birthdayBookId);
  return {
    pages: insertedPages,
    exceptionMessage,
    integrity,
  };
};

export const uploadZipImages = async (req, res, next) => {
  const uploadedTempZip = req.file?.path || null;
  let sourceZipPath = uploadedTempZip;
  let sourceZipName = req.file?.originalname || '';
  let extractDir = null;

  try {
    const { birthdayBookId, localZipName, replaceExisting = 'true' } = req.body;
    if (!birthdayBookId) {
      return res.status(400).json({ message: 'birthdayBookId is required' });
    }

    if (!sourceZipPath && localZipName) {
      const safeName = path.basename(localZipName);
      if (safeName !== localZipName || !safeName.toLowerCase().endsWith('.zip')) {
        return res.status(400).json({ message: 'Invalid localZipName' });
      }
      const projectRoot = path.resolve(process.cwd(), '..');
      const candidate = path.resolve(projectRoot, safeName);
      if (!candidate.startsWith(projectRoot + path.sep)) {
        return res.status(400).json({ message: 'Invalid workspace ZIP path' });
      }
      await fs.access(candidate);
      sourceZipPath = candidate;
      sourceZipName = safeName;
    }

    if (!sourceZipPath) {
      return res.status(400).json({ message: 'No ZIP file uploaded or specified' });
    }

    const book = await BirthdayBook.findById(birthdayBookId);
    if (!book) {
      return res.status(404).json({ message: 'Birthday book not found' });
    }

    if (!isCloudinaryConfigured()) {
      return res.status(503).json({
        message: 'Cloudinary credentials are not configured in backend/.env.',
      });
    }

    if (String(replaceExisting) === 'true') {
      await Image.deleteMany({ birthdayBookId });
    }

    const extraction = await extractSupportedImagesFromZip(sourceZipPath);
    extractDir = extraction.extractDir;

    // Extract EXIF dates & perceptual hashes for all supported images
    const enrichedItems = [];
    for (const file of extraction.extractedFiles) {
      const metadata = await extractImageMetadata(file.tempPath, file.zipEntryTime);
      enrichedItems.push({
        ...file,
        ...metadata,
      });
    }

    // Multi-level duplicate detection (SHA-256 + perceptual pHash/dHash)
    const dedup = detectDuplicates(enrichedItems);

    const existingImages = await Image.find({ birthdayBookId, isDuplicate: { $ne: true } }).lean();
    const existingHashes = new Set(existingImages.map((img) => img.fileHash).filter(Boolean));

    const uploaded = [];
    const errors = [];
    const uploadFolder = `${process.env.CLOUDINARY_UPLOAD_FOLDER || 'birthday-comic'}/${birthdayBookId}`;

    // Filter out any already in DB (when replaceExisting=false)
    const itemsToUpload = [];
    for (const item of dedup.uniqueItems) {
      if (existingHashes.has(item.fileHash)) {
        dedup.exactDuplicates.push({
          duplicateFilename: item.originalFilename,
          folderPath: item.folderPath,
          keptFilename: '(already in book)',
          reason: 'Exact SHA-256 match with existing book image',
          matchType: 'exact-sha256',
        });
        continue;
      }

      const existingVisual = existingImages.find(
        (ex) =>
          ex.dHash &&
          item.dHash &&
          hammingDistance64(ex.dHash, item.dHash) <= 4 &&
          hammingDistance64(ex.aHash, item.aHash) <= 4
      );
      if (existingVisual) {
        dedup.visualDuplicates.push({
          duplicateFilename: item.originalFilename,
          folderPath: item.folderPath,
          keptFilename: existingVisual.originalFilename,
          reason: 'Visually identical to existing book image',
          matchType: 'perceptual-hash',
        });
        continue;
      }

      itemsToUpload.push(item);
    }

    // Upload unique images in controlled batches of 5
    const BATCH_SIZE = 5;
    let sortCounter = existingImages.length;

    for (let i = 0; i < itemsToUpload.length; i += BATCH_SIZE) {
      const chunk = itemsToUpload.slice(i, i + BATCH_SIZE);
      const chunkResults = await Promise.all(
        chunk.map(async (item, offset) => {
          try {
            const cloudResult = await uploadSingleToCloudinary(item.tempPath, uploadFolder);
            const { thumbnailUrl } = buildTransformedUrls(cloudResult.public_id);

            const imageDoc = await Image.create({
              birthdayBookId,
              cloudinaryPublicId: cloudResult.public_id,
              secureUrl: cloudResult.secure_url,
              thumbnailUrl,
              originalFilename: item.originalFilename,
              folderPath: item.folderPath,
              captureDate: item.captureDate,
              captureDateSource: item.captureDateSource,
              width: item.width || cloudResult.width || 0,
              height: item.height || cloudResult.height || 0,
              format: cloudResult.format || item.format,
              fileSize: item.fileSize,
              fileHash: item.fileHash,
              dHash: item.dHash,
              aHash: item.aHash,
              isDuplicate: false,
              uncertainMatchWith: item.uncertainMatchWith || [],
              sortOrder: sortCounter + offset,
            });
            return { ok: true, doc: imageDoc };
          } catch (err) {
            return {
              ok: false,
              error: {
                filename: item.originalFilename,
                reason: err.message || 'Cloudinary upload failed',
              },
            };
          }
        })
      );

      sortCounter += chunk.length;
      for (const r of chunkResults) {
        if (r.ok) uploaded.push(r.doc);
        else errors.push(r.error);
      }
    }

    // Generate chronological comic pages & run 9-point integrity validation
    const generation = await generateChronologicalPagesInternal(birthdayBookId);

    const processingReport = {
      zipFilename: sourceZipName,
      processedAt: new Date().toISOString(),
      totalZipEntries: extraction.totalEntriesCount,
      supportedImageCount: extraction.extractedFiles.length,
      ignoredNonImageCount: extraction.skippedFiles.length,
      exactDuplicatesCount: dedup.exactDuplicates.length,
      visualDuplicatesCount: dedup.visualDuplicates.length,
      uncertainMatchesCount: dedup.uncertainMatches.length,
      uniqueUploadedCount: uploaded.length,
      uploadErrorCount: errors.length,
      exactDuplicates: dedup.exactDuplicates,
      visualDuplicates: dedup.visualDuplicates,
      uncertainMatches: dedup.uncertainMatches,
      skippedFiles: extraction.skippedFiles,
      errors,
      exceptionMessage: generation.exceptionMessage,
      integrityValid: generation.integrity.valid,
      integrityReport: generation.integrity.report,
    };

    await BirthdayBook.findByIdAndUpdate(birthdayBookId, { processingReport });

    res.status(201).json({
      message: generation.integrity.valid
        ? 'ZIP processed, deduplicated, sorted chronologically, and comic pages generated'
        : 'ZIP processed with validation warnings',
      report: processingReport,
      pagesCount: generation.pages.length,
    });
  } catch (error) {
    next(error);
  } finally {
    // Only clean up temporary uploaded ZIP and temp extract dir — NEVER delete source workspace ZIP
    await cleanupTempFiles([uploadedTempZip, extractDir]);
  }
};

export const generateBookPages = async (req, res, next) => {
  try {
    const { bookId } = req.params;
    const book = await BirthdayBook.findById(bookId);
    if (!book) {
      return res.status(404).json({ message: 'Birthday book not found' });
    }

    const generation = await generateChronologicalPagesInternal(bookId);
    const updatedReport = {
      ...(book.processingReport || {}),
      regeneratedAt: new Date().toISOString(),
      exceptionMessage: generation.exceptionMessage,
      integrityValid: generation.integrity.valid,
      integrityReport: generation.integrity.report,
    };

    await BirthdayBook.findByIdAndUpdate(bookId, { processingReport: updatedReport });

    res.json({
      message: 'Chronological comic pages regenerated',
      pages: generation.pages,
      report: updatedReport,
    });
  } catch (error) {
    next(error);
  }
};

export const resolveDuplicateMatch = async (req, res, next) => {
  try {
    const { bookId } = req.params;
    const { imageId, action, reason = 'Manually confirmed duplicate' } = req.body;

    if (!imageId || !['mark-duplicate', 'keep-both'].includes(action)) {
      return res.status(400).json({ message: 'imageId and valid action are required' });
    }

    const image = await Image.findOne({ _id: imageId, birthdayBookId: bookId });
    if (!image) {
      return res.status(404).json({ message: 'Image not found' });
    }

    if (action === 'mark-duplicate') {
      image.isDuplicate = true;
      image.duplicateReason = reason;
      image.assignedPageId = null;
      image.assignedPanelId = null;
    } else {
      image.uncertainMatchWith = [];
    }

    await image.save();
    const generation = await generateChronologicalPagesInternal(bookId);

    res.json({
      message: `Duplicate resolution applied (${action}) and pages updated`,
      integrity: generation.integrity,
    });
  } catch (error) {
    next(error);
  }
};

export const getBookProcessingReport = async (req, res, next) => {
  try {
    const { bookId } = req.params;
    const book = await BirthdayBook.findById(bookId).lean();
    if (!book) {
      return res.status(404).json({ message: 'Birthday book not found' });
    }

    const integrity = await validateComicIntegrity(bookId);
    res.json({
      processingReport: book.processingReport || null,
      liveIntegrity: integrity,
    });
  } catch (error) {
    next(error);
  }
};

export const getImagesByBook = async (req, res, next) => {
  try {
    const images = await getChronologicalImages(req.params.bookId);
    res.json(images);
  } catch (error) {
    next(error);
  }
};

export const updateImageAssignment = async (req, res, next) => {
  try {
    const { assignedPageId, assignedPanelId, sortOrder } = req.body;
    const updates = {};

    if (assignedPageId !== undefined) updates.assignedPageId = assignedPageId;
    if (assignedPanelId !== undefined) updates.assignedPanelId = assignedPanelId;
    if (sortOrder !== undefined) updates.sortOrder = sortOrder;

    const image = await Image.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!image) {
      return res.status(404).json({ message: 'Image not found' });
    }

    res.json(image);
  } catch (error) {
    next(error);
  }
};

export const deleteImage = async (req, res, next) => {
  try {
    const image = await Image.findById(req.params.id);
    if (!image) {
      return res.status(404).json({ message: 'Image not found' });
    }

    if (isCloudinaryConfigured() && image.cloudinaryPublicId) {
      await cloudinary.uploader.destroy(image.cloudinaryPublicId);
    }

    await image.deleteOne();
    res.json({ message: 'Image deleted successfully' });
  } catch (error) {
    next(error);
  }
};

export const previewOrganizedPages = async (req, res, next) => {
  try {
    const sortedImages = await getChronologicalImages(req.params.bookId);
    const result = organizeImagesIntoPageBatches(sortedImages);
    res.json(result);
  } catch (error) {
    next(error);
  }
};
