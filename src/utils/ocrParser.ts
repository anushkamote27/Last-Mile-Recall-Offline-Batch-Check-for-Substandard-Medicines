import { parseFlexibleDate } from './dateParser.ts';
import type { FieldConfidence } from '../types/index.ts';

export interface OcrExtractedFields {
  batchNumber: string;
  mfgDate: string;
  expiryDate: string;
  confidence: {
    batchNumber: FieldConfidence;
    mfgDate: FieldConfidence;
    expiryDate: FieldConfidence;
  };
}

const DATE_PATTERN_SRC =
  '(?:\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{2,4}|\\d{1,2}[\\/\\-.]\\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[\\s\\-/.,\']*\\d{2,4}|\\d{1,2}[\\s\\-/]+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[\\s\\-/.,\']*\\d{2,4})';

/**
 * Extracts batch number, manufacture date, and expiry date from raw OCR text
 * (e.g. medicine strip/carton photos via Tesseract.js).
 */
export function extractFieldsFromOcrText(text: string): OcrExtractedFields {
  const normalized = text.replace(/[\r\n]+/g, '\n').replace(/[|]/g, ' ');

  // Batch Number extraction
  let batchNumber = '';
  let batchConfidence: FieldConfidence = 'low';

  const batchPatterns = [
    /(?:B\.?\s*No\.?|Batch\s*(?:No\.?|Number)?|Lot\s*(?:No\.?)?|B\/N)[:.\s#-]*([A-Z0-9][A-Z0-9\-\/]{2,18})/i,
    /\b([A-Z]{2,4}[-]?[0-9]{2,6}[A-Z0-9\-]{0,5})\b/,
  ];

  const labeledMatch = normalized.match(batchPatterns[0]);
  if (labeledMatch && labeledMatch[1]) {
    batchNumber = labeledMatch[1].trim().toUpperCase().replace(/[^A-Z0-9\-/]/g, '');
    batchConfidence = batchNumber.length >= 5 ? 'high' : 'medium';
  } else {
    const fallbackMatch = normalized.match(batchPatterns[1]);
    if (fallbackMatch && fallbackMatch[1]) {
      batchNumber = fallbackMatch[1].trim().toUpperCase();
      batchConfidence = 'low';
    }
  }

  // Manufacture date extraction
  let mfgDate = '';
  let mfgConfidence: FieldConfidence = 'low';
  const mfgRegex = new RegExp(
    `(?:Mfg\\.?\\s*(?:Date|Dt\\.?)?|Mfd\\.?\\s*(?:Date|Dt\\.?)?|Manufactured|DOM|MFG)[:.\\s-]*\\s*(${DATE_PATTERN_SRC})`,
    'i'
  );
  const mfgMatch = normalized.match(mfgRegex);
  if (mfgMatch && mfgMatch[1]) {
    const parsed = parseFlexibleDate(mfgMatch[1], 'mfg');
    if (parsed) {
      mfgDate = parsed;
      mfgConfidence = 'high';
    }
  }

  // Expiry date extraction
  let expiryDate = '';
  let expiryConfidence: FieldConfidence = 'low';
  const expRegex = new RegExp(
    `(?:Exp\\.?\\s*(?:Date|Dt\\.?)?|Expiry\\s*(?:Date)?|Use\\s*Before|Best\\s*Before|EXP)[:.\\s-]*\\s*(${DATE_PATTERN_SRC})`,
    'i'
  );
  const expMatch = normalized.match(expRegex);
  if (expMatch && expMatch[1]) {
    const parsed = parseFlexibleDate(expMatch[1], 'expiry');
    if (parsed) {
      expiryDate = parsed;
      expiryConfidence = 'high';
    }
  }

  // Fallback: scan all date tokens in text if either date is still missing
  if (!mfgDate || !expiryDate) {
    const anyDateRegex = new RegExp(DATE_PATTERN_SRC, 'gi');
    const foundDates: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = anyDateRegex.exec(normalized)) !== null) {
      const parsedExp = parseFlexibleDate(match[0], 'expiry');
      if (parsedExp && !foundDates.includes(parsedExp)) {
        foundDates.push(parsedExp);
      }
    }
    if (foundDates.length >= 2) {
      foundDates.sort();
      if (!mfgDate) {
        mfgDate = foundDates[0];
        mfgConfidence = 'low';
      }
      if (!expiryDate) {
        expiryDate = foundDates[foundDates.length - 1];
        expiryConfidence = 'low';
      }
    } else if (foundDates.length === 1 && !expiryDate) {
      expiryDate = foundDates[0];
      expiryConfidence = 'low';
    }
  }

  return {
    batchNumber,
    mfgDate,
    expiryDate,
    confidence: {
      batchNumber: batchConfidence,
      mfgDate: mfgConfidence,
      expiryDate: expiryConfidence,
    },
  };
}
