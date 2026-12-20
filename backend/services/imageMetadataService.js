import exifr from 'exifr';
import sharp from 'sharp';

const parseValidDate = (value) => {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  // Guard against corrupt epoch/1980 DOS defaults or far-future dates
  const year = d.getFullYear();
  if (year < 1985 || year > 2035) return null;
  return d;
};

/**
 * Compute 64-bit dHash (difference hash) and 64-bit aHash (average hash)
 * returned as 16-character hex strings for perceptual duplicate detection.
 */
const computePerceptualHashes = async (filePath) => {
  try {
    // dHash: 9x8 grayscale, compare adjacent horizontal pixels
    const dBuf = await sharp(filePath)
      .rotate()
      .resize(9, 8, { fit: 'fill' })
      .greyscale()
      .raw()
      .toBuffer();

    let dBits = 0n;
    for (let y = 0; y < 8; y += 1) {
      for (let x = 0; x < 8; x += 1) {
        const left = dBuf[y * 9 + x];
        const right = dBuf[y * 9 + x + 1];
        dBits = (dBits << 1n) | (left > right ? 1n : 0n);
      }
    }

    // aHash: 8x8 grayscale, compare each pixel against mean luminance
    const aBuf = await sharp(filePath)
      .rotate()
      .resize(8, 8, { fit: 'fill' })
      .greyscale()
      .raw()
      .toBuffer();

    let sum = 0;
    for (let i = 0; i < 64; i += 1) sum += aBuf[i];
    const mean = sum / 64;

    let aBits = 0n;
    for (let i = 0; i < 64; i += 1) {
      aBits = (aBits << 1n) | (aBuf[i] >= mean ? 1n : 0n);
    }

    return {
      dHash: dBits.toString(16).padStart(16, '0'),
      aHash: aBits.toString(16).padStart(16, '0'),
    };
  } catch {
    return { dHash: '', aHash: '' };
  }
};

/**
 * Extracts EXIF metadata & perceptual hashes without ever inventing a capture date.
 * Priority:
 *  1. EXIF DateTimeOriginal
 *  2. EXIF CreateDate
 *  3. EXIF DateTimeDigitized
 *  4. Other reliable embedded creation-date metadata
 *  5. ZIP entry creation time fallback (never ModifyDate as primary)
 *  6. Unknown (null)
 */
export const extractImageMetadata = async (filePath, zipEntryTime = null) => {
  let width = 0;
  let height = 0;

  try {
    const meta = await sharp(filePath).metadata();
    const isRotated = meta.orientation && [5, 6, 7, 8].includes(meta.orientation);
    width = (isRotated ? meta.height : meta.width) || 0;
    height = (isRotated ? meta.width : meta.height) || 0;
  } catch {
    // Fallback to EXIF dimensions if sharp cannot decode
  }

  const { dHash, aHash } = await computePerceptualHashes(filePath);

  try {
    const exif = await exifr.parse(filePath, {
      pick: [
        'DateTimeOriginal',
        'CreateDate',
        'DateTimeDigitized',
        'DateCreated',
        'CreationDate',
        'MediaCreateDate',
        'TrackCreateDate',
        'SubSecDateTimeOriginal',
        'ExifImageWidth',
        'ExifImageHeight',
        'ImageWidth',
        'ImageHeight',
      ],
    });

    if (!width) width = Number(exif?.ExifImageWidth || exif?.ImageWidth || 0);
    if (!height) height = Number(exif?.ExifImageHeight || exif?.ImageHeight || 0);

    let captureDate = parseValidDate(exif?.DateTimeOriginal || exif?.SubSecDateTimeOriginal);
    let captureDateSource = captureDate ? 'exif-original' : 'unknown';

    if (!captureDate) {
      captureDate = parseValidDate(exif?.CreateDate);
      if (captureDate) captureDateSource = 'exif-create';
    }

    if (!captureDate) {
      captureDate = parseValidDate(exif?.DateTimeDigitized);
      if (captureDate) captureDateSource = 'exif-digitized';
    }

    if (!captureDate) {
      captureDate = parseValidDate(
        exif?.DateCreated ||
          exif?.CreationDate ||
          exif?.MediaCreateDate ||
          exif?.TrackCreateDate
      );
      if (captureDate) captureDateSource = 'embedded-metadata';
    }

    if (!captureDate) {
      const fallbackZipDate = parseValidDate(zipEntryTime);
      if (fallbackZipDate) {
        captureDate = fallbackZipDate;
        captureDateSource = 'zip-entry-date';
      }
    }

    return {
      captureDate,
      captureDateSource,
      width,
      height,
      dHash,
      aHash,
    };
  } catch {
    const fallbackZipDate = parseValidDate(zipEntryTime);
    return {
      captureDate: fallbackZipDate,
      captureDateSource: fallbackZipDate ? 'zip-entry-date' : 'unknown',
      width,
      height,
      dHash,
      aHash,
    };
  }
};
