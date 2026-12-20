import Image from '../models/Image.js';
import ComicPage from '../models/ComicPage.js';

const LAYOUTS_BY_COUNT = {
  4: ['4-hero-grid', '4-two-col', '4-diagonal-action'],
  5: ['5-hero-strip', '5-manga-split'],
  6: ['6-classic-grid', '6-asymmetric'],
  7: ['7-epic-spread'],
};

const formatDateShort = (date) =>
  new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

export const buildDateRangeLabel = (images) => {
  const dated = images.filter((img) => Boolean(img.captureDate));
  const hasUndated = images.some((img) => !img.captureDate);

  if (dated.length === 0) return 'Date Unknown';

  const timestamps = dated.map((img) => new Date(img.captureDate).getTime());
  const minDate = formatDateShort(Math.min(...timestamps));
  const maxDate = formatDateShort(Math.max(...timestamps));
  const rangeStr = minDate === maxDate ? minDate : `${minDate} – ${maxDate}`;

  return hasUndated ? `${rangeStr} (+ Date Unknown)` : rangeStr;
};

/**
 * Retrieve all unique (non-duplicate) images sorted strictly chronologically:
 *  - Dated images oldest -> newest, tie-broken by originalFilename (numeric).
 *  - Undated images placed after dated images in originalFilename order.
 */
export const getChronologicalImages = async (birthdayBookId) => {
  const images = await Image.find({
    birthdayBookId,
    isDuplicate: { $ne: true },
  }).lean();

  return images.sort((a, b) => {
    const aHasDate = Boolean(a.captureDate);
    const bHasDate = Boolean(b.captureDate);

    if (aHasDate && bHasDate) {
      const diff = new Date(a.captureDate).getTime() - new Date(b.captureDate).getTime();
      if (diff !== 0) return diff;
    } else if (aHasDate !== bHasDate) {
      return aHasDate ? -1 : 1;
    }

    return (a.originalFilename || '').localeCompare(b.originalFilename || '', undefined, {
      numeric: true,
      sensitivity: 'base',
    });
  });
};

/**
 * Partition N >= 4 images into batches of 4–7 without ever dropping or duplicating a photo.
 * If total < 4, creates a single documented exception page.
 */
export const organizeImagesIntoPageBatches = (sortedImages) => {
  const total = sortedImages.length;

  if (total === 0) {
    return {
      batches: [],
      exceptionMessage: 'No unique images available to organize.',
    };
  }

  if (total < 4) {
    const fallbackLayout = '4-hero-grid';
    return {
      batches: [
        {
          pageNumber: 1,
          layoutType: fallbackLayout,
          images: sortedImages,
          dateRangeLabel: buildDateRangeLabel(sortedImages),
          isFinalPhotoException: true,
        },
      ],
      exceptionMessage: `Only ${total} unique image(s) available; created a smaller exception page because 4–7 panels is mathematically impossible.`,
    };
  }

  // Exact partition of any N >= 4 into {4, 5, 6, 7}
  const counts = [];
  let remaining = total;
  const cycle = [5, 6, 4, 7];
  let step = 0;

  while (remaining > 0) {
    if (remaining >= 4 && remaining <= 7) {
      counts.push(remaining);
      remaining = 0;
    } else if (remaining === 8) {
      counts.push(4, 4);
      remaining = 0;
    } else if (remaining === 9) {
      counts.push(5, 4);
      remaining = 0;
    } else if (remaining === 10) {
      counts.push(5, 5);
      remaining = 0;
    } else if (remaining === 11) {
      counts.push(6, 5);
      remaining = 0;
    } else {
      // Pick next varied size ensuring remaining - size >= 4
      let chosen = cycle[step % cycle.length];
      if (remaining - chosen < 4) {
        chosen = 4;
      }
      counts.push(chosen);
      remaining -= chosen;
      step += 1;
    }
  }

  let cursor = 0;
  const batches = counts.map((count, idx) => {
    const slice = sortedImages.slice(cursor, cursor + count);
    cursor += count;
    const candidates = LAYOUTS_BY_COUNT[count] || ['4-hero-grid'];
    const layoutType = candidates[idx % candidates.length];

    return {
      pageNumber: idx + 1,
      layoutType,
      images: slice,
      dateRangeLabel: buildDateRangeLabel(slice),
      isFinalPhotoException: false,
    };
  });

  return {
    batches,
    exceptionMessage: null,
  };
};

/**
 * Verify all 9 data-integrity and chronological rules before marking generation complete.
 */
export const validateComicIntegrity = async (birthdayBookId) => {
  const allImages = await Image.find({ birthdayBookId }).lean();
  const uniqueImages = allImages.filter((img) => !img.isDuplicate);
  const duplicateImages = allImages.filter((img) => img.isDuplicate);
  const duplicateIds = new Set(duplicateImages.map((d) => String(d._id)));

  const pages = await ComicPage.find({ birthdayBookId }).sort({ pageNumber: 1 }).lean();
  const photoPages = pages.filter((p) => !p.isFinalPage && p.layoutType !== 'final-celebration');

  const missingCloudinaryUrl = uniqueImages.filter((img) => !img.secureUrl).length;

  const assignedIds = [];
  const repeatedIds = new Set();
  const seenIds = new Set();
  let duplicateAppearedInComic = 0;
  const layoutViolations = [];

  for (const page of photoPages) {
    const panelsWithImages = (page.panels || []).filter((p) => Boolean(p.imageId));
    if (
      !page.isFinalPhotoException &&
      (panelsWithImages.length < 4 || panelsWithImages.length > 7)
    ) {
      layoutViolations.push({
        pageNumber: page.pageNumber,
        count: panelsWithImages.length,
      });
    }

    for (const panel of panelsWithImages) {
      const idStr = String(panel.imageId);
      if (duplicateIds.has(idStr)) {
        duplicateAppearedInComic += 1;
      }
      if (seenIds.has(idStr)) {
        repeatedIds.add(idStr);
      } else {
        seenIds.add(idStr);
      }
      assignedIds.push(idStr);
    }
  }

  const uniqueIdSet = new Set(uniqueImages.map((u) => String(u._id)));
  const missingImages = uniqueImages
    .filter((u) => !seenIds.has(String(u._id)))
    .map((u) => u.originalFilename);

  // Check chronological order across assigned panels
  const imageById = new Map(uniqueImages.map((u) => [String(u._id), u]));
  let lastTimestamp = -Infinity;
  let sawUndated = false;
  let chronologicalValid = true;

  for (const idStr of assignedIds) {
    const img = imageById.get(idStr);
    if (!img) continue;
    if (img.captureDate) {
      if (sawUndated) {
        chronologicalValid = false;
        break;
      }
      const ts = new Date(img.captureDate).getTime();
      if (ts < lastTimestamp) {
        chronologicalValid = false;
        break;
      }
      lastTimestamp = ts;
    } else {
      sawUndated = true;
    }
  }

  const datedCount = uniqueImages.filter((u) => Boolean(u.captureDate)).length;
  const undatedCount = uniqueImages.length - datedCount;

  const valid =
    missingCloudinaryUrl === 0 &&
    missingImages.length === 0 &&
    repeatedIds.size === 0 &&
    duplicateAppearedInComic === 0 &&
    chronologicalValid &&
    layoutViolations.length === 0 &&
    uniqueIdSet.size === seenIds.size;

  return {
    valid,
    report: {
      totalUniquePhotos: uniqueImages.length,
      totalDatedPhotos: datedCount,
      totalUndatedPhotos: undatedCount,
      totalGeneratedPhotoPages: photoPages.length,
      totalGeneratedPagesIncludingFinale: pages.length,
      totalPhotosAssigned: assignedIds.length,
      missingPhotosCount: missingImages.length,
      missingPhotos: missingImages,
      repeatedPhotosCount: repeatedIds.size,
      duplicateAppearedInComic,
      missingCloudinaryUrl,
      chronologicalValid,
      layoutViolations,
    },
  };
};
