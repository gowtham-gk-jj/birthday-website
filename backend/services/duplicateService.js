/**
 * Hamming distance between two 16-char (64-bit) hex hashes.
 */
export const hammingDistance64 = (hexA, hexB) => {
  if (!hexA || !hexB || hexA.length !== 16 || hexB.length !== 16) return 64;
  let xor = BigInt(`0x${hexA}`) ^ BigInt(`0x${hexB}`);
  let dist = 0;
  while (xor > 0n) {
    dist += Number(xor & 1n);
    xor >>= 1n;
  }
  return dist;
};

const qualityScore = (item) => {
  const pixels = (item.width || 0) * (item.height || 0);
  return pixels * 10000000 + (item.fileSize || 0);
};

/**
 * Multi-level duplicate detection:
 *  A. Exact SHA-256 duplicates -> keep highest-quality/first, exclude rest.
 *  B. Visually identical (dHash <= 4 && aHash <= 4) -> keep highest-resolution copy, exclude rest.
 *  C. Uncertain visual matches (dHash <= 8 && aHash <= 8) -> keep both, flag for manual review.
 */
export const detectDuplicates = (items) => {
  // Sort descending by qualityScore so the highest-resolution copy is always kept first
  const sortedByQuality = [...items].sort((a, b) => qualityScore(b) - qualityScore(a));

  const kept = [];
  const exactDuplicates = [];
  const visualDuplicates = [];
  const uncertainMatches = [];

  const seenSha = new Map();

  for (const item of sortedByQuality) {
    // Level A: Exact SHA-256 match
    if (seenSha.has(item.fileHash)) {
      const original = seenSha.get(item.fileHash);
      exactDuplicates.push({
        duplicateFilename: item.originalFilename,
        folderPath: item.folderPath,
        keptFilename: original.originalFilename,
        reason: 'Exact SHA-256 content match',
        matchType: 'exact-sha256',
      });
      continue;
    }

    // Level B & C: Perceptual hash comparison against already-kept unique images
    let confirmedDuplicateOf = null;
    let confirmedDistance = null;
    const itemUncertain = [];

    for (const existing of kept) {
      if (!item.dHash || !existing.dHash) continue;

      const dDist = hammingDistance64(item.dHash, existing.dHash);
      const aDist = hammingDistance64(item.aHash, existing.aHash);

      if (dDist <= 4 && aDist <= 4) {
        confirmedDuplicateOf = existing;
        confirmedDistance = { dDist, aDist };
        break;
      }

      if (dDist <= 8 && aDist <= 8) {
        itemUncertain.push({
          originalFilename: existing.originalFilename,
          distance: Math.max(dDist, aDist),
        });
        uncertainMatches.push({
          fileA: existing.originalFilename,
          fileB: item.originalFilename,
          dHashDistance: dDist,
          aHashDistance: aDist,
        });
      }
    }

    if (confirmedDuplicateOf) {
      visualDuplicates.push({
        duplicateFilename: item.originalFilename,
        folderPath: item.folderPath,
        keptFilename: confirmedDuplicateOf.originalFilename,
        reason: `Visually identical (dHash=${confirmedDistance.dDist}, aHash=${confirmedDistance.aDist})`,
        matchType: 'perceptual-hash',
      });
      continue;
    }

    seenSha.set(item.fileHash, item);
    kept.push({
      ...item,
      uncertainMatchWith: itemUncertain,
    });
  }

  return {
    uniqueItems: kept,
    exactDuplicates,
    visualDuplicates,
    uncertainMatches,
  };
};
