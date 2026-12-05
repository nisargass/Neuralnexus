import crypto from 'crypto';
import { Jimp } from 'jimp';

export interface ComputedImageHash {
  sha256: string;
  dhash: string;
  fileName: string;
}

export interface StoredFingerprintCandidate {
  id: string;
  incidentId: string;
  reportId?: string | null;
  imageUrl: string;
  fileName: string;
  sha256: string;
  dhash: string;
}

export interface ImageDuplicateMatch {
  matchType: 'EXACT' | 'SIMILAR';
  similarity: number; // 0.0 to 1.0
  hammingDistance: number; // 0 to 64
  incidentId: string;
  reportId?: string | null;
  matchedImageUrl: string;
  uploadedFileName: string;
}

export function getImageSimilarityThreshold(): number {
  const raw = Number(process.env.IMAGE_SIMILARITY_THRESHOLD ?? '0.86');
  if (!Number.isFinite(raw)) return 0.86;
  return Math.max(0.5, Math.min(0.99, raw));
}

/**
 * Computes exact SHA-256 hash and a 64-bit perceptual difference hash (dHash)
 * by resizing the image to 9x8 grayscale and comparing horizontal pixel gradients.
 */
export async function computeImageHashes(
  buffer: Buffer,
  fileName = 'image.jpg'
): Promise<ComputedImageHash> {
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  let dhash = '';
  try {
    const img = await Jimp.read(buffer);
    img.greyscale().resize({ w: 9, h: 8 });

    let bits = '';
    for (let y = 0; y < 8; y += 1) {
      for (let x = 0; x < 8; x += 1) {
        const leftPixel = img.getPixelColor(x, y);
        const rightPixel = img.getPixelColor(x + 1, y);
        // After greyscale(), R=G=B in top byte (0xRRGGBBAA)
        const leftLuma = (leftPixel >>> 24) & 0xff;
        const rightLuma = (rightPixel >>> 24) & 0xff;
        bits += leftLuma > rightLuma ? '1' : '0';
      }
    }

    // Convert 64-bit binary string into 16-char hex
    dhash = BigInt('0b' + bits)
      .toString(16)
      .padStart(16, '0');
  } catch {
    // Fallback deterministic 64-bit fingerprint derived from SHA-256 if an unusual codec fails decoding
    dhash = sha256.slice(0, 16);
  }

  return { sha256, dhash, fileName };
}

export function hammingDistance64(hexA: string, hexB: string): number {
  if (!hexA || !hexB || hexA.length !== 16 || hexB.length !== 16) {
    return 64;
  }
  try {
    let xor = BigInt('0x' + hexA) ^ BigInt('0x' + hexB);
    let dist = 0;
    while (xor > 0n) {
      dist += Number(xor & 1n);
      xor >>= 1n;
    }
    return dist;
  } catch {
    return 64;
  }
}

export function visualSimilarityFromDhash(hexA: string, hexB: string): {
  similarity: number;
  hammingDistance: number;
} {
  const dist = hammingDistance64(hexA, hexB);
  const similarity = Number(((64 - dist) / 64).toFixed(4));
  return { similarity, hammingDistance: dist };
}

/**
 * Checks uploaded image hashes against stored image fingerprints.
 * Exact SHA-256 matches are returned first; visually similar dHash matches above
 * IMAGE_SIMILARITY_THRESHOLD are returned as review flags (not hard rejections).
 */
export function findBestImageDuplicate(
  uploaded: ComputedImageHash[],
  existing: StoredFingerprintCandidate[],
  threshold = getImageSimilarityThreshold()
): ImageDuplicateMatch | null {
  if (uploaded.length === 0 || existing.length === 0) return null;

  let bestSimilar: ImageDuplicateMatch | null = null;

  for (const up of uploaded) {
    for (const ex of existing) {
      // 1. Exact binary SHA-256 match
      if (up.sha256 === ex.sha256) {
        return {
          matchType: 'EXACT',
          similarity: 1.0,
          hammingDistance: 0,
          incidentId: ex.incidentId,
          reportId: ex.reportId,
          matchedImageUrl: ex.imageUrl,
          uploadedFileName: up.fileName,
        };
      }

      // 2. Perceptual dHash match (catches re-compressed, resized, or slightly edited copies)
      const { similarity, hammingDistance } = visualSimilarityFromDhash(up.dhash, ex.dhash);
      if (similarity >= threshold) {
        if (!bestSimilar || similarity > bestSimilar.similarity) {
          bestSimilar = {
            matchType: 'SIMILAR',
            similarity,
            hammingDistance,
            incidentId: ex.incidentId,
            reportId: ex.reportId,
            matchedImageUrl: ex.imageUrl,
            uploadedFileName: up.fileName,
          };
        }
      }
    }
  }

  return bestSimilar;
}
