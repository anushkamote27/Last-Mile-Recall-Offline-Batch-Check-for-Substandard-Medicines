import { NOT_LISTED_MESSAGE } from '../types/index.ts';
import type { AlertRecord, BatchCheckResult } from '../types/index.ts';

/**
 * Normalizes text for strict comparison: lowercase, strips punctuation and extra spaces.
 */
export function normalizeText(value: string | undefined | null): string {
  if (!value) return '';
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Normalizes batch number for exact matching: uppercase alphanumeric only.
 */
export function normalizeBatchNumber(value: string | undefined | null): string {
  if (!value) return '';
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Canonicalizes visually confusable OCR characters (O->0, I/L->1, S->5, B->8)
 * ONLY for detecting NEAR MATCH candidates — never for declaring an exact MATCH.
 */
function foldConfusables(code: string): string {
  return normalizeBatchNumber(code)
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/S/g, '5')
    .replace(/B/g, '8')
    .replace(/Z/g, '2');
}

/**
 * Standard Levenshtein edit distance.
 */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1).fill(0);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

/**
 * Checks whether medicine name / manufacturer strings match strictly.
 * Allows exact normalized equality or strong token overlap (e.g. "Paracetamol 500mg" vs "Paracetamol 500").
 */
function namesStronglyMatch(a: string, b: string): boolean {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return false;
  if (na === nb) return true;

  // Strip common legal/unit suffixes for manufacturer/product comparison
  const stripSuffix = (s: string) =>
    s
      .replace(/\b(pvt|private|ltd|limited|pharma|pharmaceuticals|laboratories|labs|india|inc|corp|tablets|tablet|capsules|capsule|syrup|mg|ml|tab|cap|ip|bp|usp)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const sa = stripSuffix(na);
  const sb = stripSuffix(nb);
  if (sa && sb && sa === sb) return true;
  if (sa && sb && sa.length >= 4 && sb.length >= 4) {
    const tokensA = new Set(sa.split(' '));
    const tokensB = new Set(sb.split(' '));
    let common = 0;
    for (const t of tokensA) {
      if (tokensB.has(t)) common++;
    }
    const maxLen = Math.max(tokensA.size, tokensB.size);
    if (common / maxLen >= 0.8) return true;
  }
  return false;
}

function namesPartiallyOverlap(a: string, b: string): boolean {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return false;
  if (na.includes(nb) || nb.includes(na)) return true;
  const tokensA = na.split(' ').filter((t) => t.length >= 3);
  const tokensB = new Set(nb.split(' ').filter((t) => t.length >= 3));
  return tokensA.some((t) => tokensB.has(t));
}

export interface BatchMatchInput {
  batchNumber: string;
  medicineName: string;
  manufacturer: string;
  gtin?: string;
}

/**
 * STRICT BATCH MATCHING ENGINE
 * Rules:
 * 1. Verdicts are ONLY: 'MATCH', 'NEAR MATCH', or 'NOT LISTED'.
 * 2. MATCH requires exact normalized batchNumber AND matching (medicineName + manufacturer)
 *    OR exact batchNumber + matching GTIN.
 * 3. NEAR MATCH catches visually confusable characters (O/0, I/1/L), Levenshtein distance <= 2,
 *    substring overlaps, or exact batch number with mismatched manufacturer/medicine.
 *    A NEAR MATCH is NEVER treated as a MATCH.
 * 4. NOT LISTED never claims the batch is safe, genuine, or approved.
 */
export function checkBatchAgainstAlerts(
  input: BatchMatchInput,
  alerts: AlertRecord[]
): BatchCheckResult {
  const inBatch = normalizeBatchNumber(input.batchNumber);
  const inGtin = normalizeBatchNumber(input.gtin);

  if (!inBatch) {
    return {
      verdict: 'NOT LISTED',
      nearMatches: [],
      summaryMessage: NOT_LISTED_MESSAGE,
      nextStep: 'Enter a valid printed batch number to run a check against the available alert database.',
    };
  }

  let exactMatch: AlertRecord | undefined;
  const nearMatches: Array<{ alert: AlertRecord; reason: string; score: number }> = [];

  for (const alert of alerts) {
    const alBatch = normalizeBatchNumber(alert.batchNumber);
    const alGtin = normalizeBatchNumber(alert.gtin);
    if (!alBatch) continue;

    const sameBatch = inBatch === alBatch;
    const gtinMatch = Boolean(inGtin && alGtin && inGtin === alGtin);
    const medMatch = namesStronglyMatch(input.medicineName, alert.medicineName);
    const mfgMatch = namesStronglyMatch(input.manufacturer, alert.manufacturer);

    // 1. Strict MATCH
    if (sameBatch && ((medMatch && mfgMatch) || gtinMatch)) {
      exactMatch = alert;
      break;
    }

    // 2. NEAR MATCH checks (strictly NOT upgraded to MATCH)
    if (sameBatch && (!medMatch || !mfgMatch)) {
      const missing: string[] = [];
      if (!medMatch) missing.push('medicine name');
      if (!mfgMatch) missing.push('manufacturer');
      nearMatches.push({
        alert,
        reason: `Exact batch number "${alert.batchNumber}" matches, but ${missing.join(' and ')} differ. Verify the printed label carefully.`,
        score: 95,
      });
      continue;
    }

    const dist = levenshtein(inBatch, alBatch);
    const confusableMatch = foldConfusables(inBatch) === foldConfusables(alBatch);
    const partialOverlap =
      inBatch.length >= 4 &&
      alBatch.length >= 4 &&
      (inBatch.includes(alBatch) || alBatch.includes(inBatch));

    const anyProductSignal =
      gtinMatch ||
      medMatch ||
      mfgMatch ||
      namesPartiallyOverlap(input.medicineName, alert.medicineName) ||
      namesPartiallyOverlap(input.manufacturer, alert.manufacturer);

    if (confusableMatch) {
      nearMatches.push({
        alert,
        reason: `Possible look-alike characters between "${input.batchNumber}" and listed batch "${alert.batchNumber}" (e.g., O/0 or I/1/L). Verify the printed batch physically.`,
        score: 90,
      });
    } else if (dist === 1 && (anyProductSignal || inBatch.length >= 5)) {
      nearMatches.push({
        alert,
        reason: `Batch number differs by 1 character from listed batch "${alert.batchNumber}". Verify the printed batch before accepting or selling.`,
        score: 82,
      });
    } else if (dist === 2 && anyProductSignal && inBatch.length >= 5) {
      nearMatches.push({
        alert,
        reason: `Batch number differs by 2 characters from listed batch "${alert.batchNumber}" for a similar product/manufacturer. Verify the printed batch.`,
        score: 70,
      });
    } else if (partialOverlap && anyProductSignal) {
      nearMatches.push({
        alert,
        reason: `Batch number partially overlaps listed batch "${alert.batchNumber}" for a similar product/manufacturer. Verify the printed batch.`,
        score: 65,
      });
    }
  }

  if (exactMatch) {
    return {
      verdict: 'MATCH',
      matchedAlert: exactMatch,
      nearMatches: [],
      summaryMessage: `Exact MATCH with ${exactMatch.source} alert ${exactMatch.alertCode} (${exactMatch.category}): ${exactMatch.reason}`,
      nextStep:
        'Do NOT sell or dispatch this batch. Quarantine all remaining stock immediately and notify every supplier who received it.',
    };
  }

  if (nearMatches.length > 0) {
    nearMatches.sort((a, b) => b.score - a.score);
    return {
      verdict: 'NEAR MATCH',
      nearMatches,
      summaryMessage: `Found ${nearMatches.length} NEAR MATCH${nearMatches.length > 1 ? 'ES' : ''} in the alert database. This is NOT confirmed as a match.`,
      nextStep:
        'Re-read the physical carton/strip carefully and compare batch number, medicine name, and manufacturer character by character before taking action.',
    };
  }

  return {
    verdict: 'NOT LISTED',
    nearMatches: [],
    summaryMessage: NOT_LISTED_MESSAGE,
    nextStep:
      'Keep invoice, receipt, and batch trace records complete. Re-check automatically whenever a newer regulatory alert list is imported.',
  };
}

/**
 * Generates a deterministic canonical key identifying a batch.
 */
export function buildBatchIdentityKey(medicineId: string, manufacturer: string, batchNumber: string): string {
  return `${normalizeText(medicineId)}::${normalizeText(manufacturer)}::${normalizeBatchNumber(batchNumber)}`;
}
