import path from 'path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

import { connectDB } from '../config/db.js';
import cloudinary, { initCloudinary, buildTransformedUrls } from '../config/cloudinary.js';
import BirthdayBook from '../models/BirthdayBook.js';
import Image from '../models/Image.js';
import { extractSupportedImagesFromZip, cleanupTempFiles } from '../services/zipService.js';
import { extractImageMetadata } from '../services/imageMetadataService.js';
import { detectDuplicates } from '../services/duplicateService.js';
import { organizeImagesIntoPageBatches } from '../services/imageOrganizer.js';
import { generateChronologicalPagesInternal } from '../controllers/imageController.js';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const uploadSingle = async (filePath, folder, retries = 1) => {
  try {
    return await cloudinary.uploader.upload(filePath, {
      folder,
      resource_type: 'image',
      use_filename: true,
      unique_filename: true,
      timeout: 60000,
    });
  } catch (err) {
    if (retries > 0) return uploadSingle(filePath, folder, retries - 1);
    throw err;
  }
};

const run = async () => {
  const zipPath = path.resolve(process.cwd(), '..', 'papa.zip');
  let extractDir = null;

  try {
    console.log('[1/5] Extracting supported images from papa.zip...');
    const extraction = await extractSupportedImagesFromZip(zipPath);
    extractDir = extraction.extractDir;
    console.log(
      `  Total entries: ${extraction.totalEntriesCount}, Supported images: ${extraction.extractedFiles.length}, Ignored/skipped: ${extraction.skippedFiles.length}`
    );

    console.log('[2/5] Extracting EXIF dates and perceptual hashes (dHash/aHash)...');
    const enriched = [];
    for (const file of extraction.extractedFiles) {
      const meta = await extractImageMetadata(file.tempPath, file.zipEntryTime);
      enriched.push({ ...file, ...meta });
    }

    console.log('[3/5] Running multi-level duplicate detection (SHA-256 + perceptual hash)...');
    const dedup = detectDuplicates(enriched);

    // Sort unique items chronologically (oldest -> newest, undated at end by filename)
    const sortedUnique = [...dedup.uniqueItems].sort((a, b) => {
      const aHas = Boolean(a.captureDate);
      const bHas = Boolean(b.captureDate);
      if (aHas && bHas) {
        const diff = new Date(a.captureDate).getTime() - new Date(b.captureDate).getTime();
        if (diff !== 0) return diff;
      } else if (aHas !== bHas) {
        return aHas ? -1 : 1;
      }
      return (a.originalFilename || '').localeCompare(b.originalFilename || '', undefined, {
        numeric: true,
        sensitivity: 'base',
      });
    });

    const datedCount = sortedUnique.filter((i) => Boolean(i.captureDate)).length;
    const undatedCount = sortedUnique.length - datedCount;
    const { batches, exceptionMessage } = organizeImagesIntoPageBatches(sortedUnique);
    const assignedInBatches = batches.reduce((sum, b) => sum + b.images.length, 0);

    const localSummary = {
      zipFilename: 'papa.zip',
      totalZipEntries: extraction.totalEntriesCount,
      supportedImageCount: extraction.extractedFiles.length,
      ignoredNonImageCount: extraction.skippedFiles.length,
      skippedFiles: extraction.skippedFiles,
      exactDuplicatesCount: dedup.exactDuplicates.length,
      visualDuplicatesCount: dedup.visualDuplicates.length,
      uncertainMatchesCount: dedup.uncertainMatches.length,
      exactDuplicates: dedup.exactDuplicates,
      visualDuplicates: dedup.visualDuplicates,
      uncertainMatches: dedup.uncertainMatches,
      uniquePhotosCount: sortedUnique.length,
      datedPhotosCount: datedCount,
      undatedPhotosCount: undatedCount,
      plannedPhotoPagesCount: batches.length,
      plannedAssignedCount: assignedInBatches,
      exceptionMessage,
    };

    console.log('[4/5] Connecting to MongoDB Atlas & Cloudinary...');
    const dbRes = await connectDB();
    const cloudOk = initCloudinary();

    if (!dbRes.connected || !cloudOk) {
      console.log('\n=== PAPA.ZIP LOCAL PROCESSING SUMMARY (DB/CLOUD BLOCKED) ===');
      console.log(
        JSON.stringify(
          {
            ...localSummary,
            dbConnected: dbRes.connected,
            dbError: dbRes.reason || null,
            cloudinaryConfigured: cloudOk,
          },
          null,
          2
        )
      );
      return;
    }

    console.log('[5/5] Uploading unique photos to Cloudinary & saving to MongoDB Atlas...');
    let book = await BirthdayBook.findOne({ title: 'PAPA BIRTHDAY CHRONICLES' });
    if (!book) {
      book = await BirthdayBook.create({
        title: 'PAPA BIRTHDAY CHRONICLES',
        birthdayPersonName: 'Papa',
        editionLabel: 'COLLECTOR BIRTHDAY EDITION',
        status: 'published',
      });
    }

    await Image.deleteMany({ birthdayBookId: book._id });

    const uploadFolder = `${process.env.CLOUDINARY_UPLOAD_FOLDER || 'birthday-comic'}/${book._id}`;
    const uploadedDocs = [];
    const uploadErrors = [];
    const BATCH_SIZE = 5;

    for (let i = 0; i < sortedUnique.length; i += BATCH_SIZE) {
      const chunk = sortedUnique.slice(i, i + BATCH_SIZE);
      const resList = await Promise.all(
        chunk.map(async (item, offset) => {
          try {
            const cloudResult = await uploadSingle(item.tempPath, uploadFolder);
            const { thumbnailUrl } = buildTransformedUrls(cloudResult.public_id);
            const doc = await Image.create({
              birthdayBookId: book._id,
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
              sortOrder: i + offset,
            });
            return { ok: true, doc };
          } catch (err) {
            return { ok: false, error: { filename: item.originalFilename, reason: err.message } };
          }
        })
      );
      for (const r of resList) {
        if (r.ok) uploadedDocs.push(r.doc);
        else uploadErrors.push(r.error);
      }
      if ((i + BATCH_SIZE) % 50 === 0 || i + BATCH_SIZE >= sortedUnique.length) {
        console.log(
          `  Uploaded ${Math.min(i + BATCH_SIZE, sortedUnique.length)} / ${sortedUnique.length}...`
        );
      }
    }

    const generation = await generateChronologicalPagesInternal(book._id);
    const processingReport = {
      ...localSummary,
      uniqueUploadedCount: uploadedDocs.length,
      uploadErrorCount: uploadErrors.length,
      errors: uploadErrors,
      integrityValid: generation.integrity.valid,
      integrityReport: generation.integrity.report,
    };

    await BirthdayBook.findByIdAndUpdate(book._id, {
      processingReport,
      status: 'published',
    });

    console.log('\n=== PAPA.ZIP FULL PROCESSING & INTEGRITY REPORT ===');
    console.log(JSON.stringify({ bookId: book._id, ...processingReport }, null, 2));
  } finally {
    await cleanupTempFiles([extractDir]);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

run().catch((err) => {
  console.error('papa.zip processor failed:', err.message);
  process.exit(1);
});
