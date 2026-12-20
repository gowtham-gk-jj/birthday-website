import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import AdmZip from 'adm-zip';

const SUPPORTED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif']);
const MAX_UNCOMPRESSED_BYTES = 1024 * 1024 * 1024; // 1 GB zip-bomb guard

/**
 * Verify image binary signature (magic bytes) so renamed non-images are rejected.
 */
export const detectImageFormatByMagic = (buffer) => {
  if (!buffer || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }
  // PNG: 89 50 4E 47
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  // HEIC / HEIF: ISO Base Media File Format ("ftyp" at offset 4)
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii').toLowerCase();
    if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(brand)) {
      return brand.startsWith('he') ? 'heic' : 'heif';
    }
  }

  return null;
};

/**
 * Validate ZIP signature and extract supported images recursively into a temporary folder.
 * Preserves original filenames and subfolder paths without modifying the source ZIP.
 */
export const extractSupportedImagesFromZip = async (zipFilePath) => {
  const maxFiles = Math.max(Number(process.env.MAX_ZIP_FILES || 1000), 1000);
  const fileHandle = await fs.open(zipFilePath, 'r');
  try {
    const header = Buffer.alloc(4);
    await fileHandle.read(header, 0, 4, 0);
    const isZipSig =
      header[0] === 0x50 &&
      header[1] === 0x4b &&
      ((header[2] === 0x03 && header[3] === 0x04) ||
        (header[2] === 0x05 && header[3] === 0x06));

    if (!isZipSig) {
      throw new Error('Invalid ZIP file signature');
    }
  } finally {
    await fileHandle.close();
  }

  const extractDir = await fs.mkdtemp(path.join(os.tmpdir(), 'comic-extract-'));
  const resolvedExtractDir = path.resolve(extractDir);

  const zip = new AdmZip(zipFilePath);
  const entries = zip.getEntries();

  const extractedFiles = [];
  const skippedFiles = [];
  let totalEntriesCount = 0;
  let totalUncompressed = 0;

  for (const entry of entries) {
    if (entry.isDirectory) continue;

    const entryName = entry.entryName.replace(/\\/g, '/');

    // Ignore macOS resource forks & hidden system files
    if (
      entryName.startsWith('__MACOSX/') ||
      path.basename(entryName).startsWith('._') ||
      path.basename(entryName) === '.DS_Store'
    ) {
      continue;
    }

    totalEntriesCount += 1;

    // Path traversal protection
    if (entryName.includes('..') || path.isAbsolute(entryName)) {
      skippedFiles.push({ filename: entryName, reason: 'Blocked unsafe path' });
      continue;
    }

    const ext = path.extname(entryName).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.has(ext)) {
      skippedFiles.push({
        filename: entryName,
        reason: `Ignored non-image or unsupported extension (${ext || 'none'})`,
      });
      continue;
    }

    if (extractedFiles.length >= maxFiles) {
      skippedFiles.push({
        filename: entryName,
        reason: `Exceeded maximum file count (${maxFiles})`,
      });
      continue;
    }

    const declaredSize = entry.header?.size || 0;
    totalUncompressed += declaredSize;
    if (totalUncompressed > MAX_UNCOMPRESSED_BYTES) {
      throw new Error('ZIP uncompressed size exceeds safety limit (1 GB)');
    }

    const buffer = entry.getData();
    const detectedFormat = detectImageFormatByMagic(buffer);
    if (!detectedFormat) {
      skippedFiles.push({ filename: entryName, reason: 'Invalid image file signature' });
      continue;
    }

    const originalFilename = path.basename(entryName);
    const folderDir = path.dirname(entryName);
    const folderPath = folderDir === '.' ? '' : folderDir;

    const safeBase = originalFilename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const targetPath = path.resolve(resolvedExtractDir, `${extractedFiles.length}-${safeBase}`);

    if (!targetPath.startsWith(resolvedExtractDir + path.sep)) {
      skippedFiles.push({ filename: entryName, reason: 'Blocked path traversal target' });
      continue;
    }

    await fs.writeFile(targetPath, buffer);
    const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');

    extractedFiles.push({
      originalFilename,
      folderPath,
      tempPath: targetPath,
      format: detectedFormat,
      fileSize: buffer.length,
      fileHash,
      zipEntryTime: entry.header?.time ? new Date(entry.header.time) : null,
    });
  }

  return {
    extractDir: resolvedExtractDir,
    totalEntriesCount,
    extractedFiles,
    skippedFiles,
  };
};

export const cleanupTempFiles = async (paths = []) => {
  for (const target of paths) {
    if (!target) continue;
    try {
      await fs.rm(target, { recursive: true, force: true });
    } catch (err) {
      console.warn(`[Cleanup] Failed to remove ${target}: ${err.message}`);
    }
  }
};
