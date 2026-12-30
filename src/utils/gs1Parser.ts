import { parseFlexibleDate } from './dateParser.ts';

export interface Gs1ParsedData {
  isGs1: boolean;
  gtin?: string;
  batchNumber?: string;
  expiryDate?: string; // ISO YYYY-MM-DD
  mfgDate?: string; // ISO YYYY-MM-DD
  serialNumber?: string;
  raw: string;
}

/**
 * Parses GS1 element strings from QR codes, GS1 DataMatrix, or GS1-128 barcodes.
 * Supports both parenthesized human-readable format:
 *   (01)08901234567890(17)270630(10)ABC123(11)250601
 * And raw FNC1 / ASCII 29 (\x1d) delimited format:
 *   01089012345678901727063010ABC123\x1d21XYZ
 * And JSON-encoded QR codes used on some medicine packs.
 */
export function parseGs1Code(rawInput: string): Gs1ParsedData {
  const raw = rawInput.trim();
  const result: Gs1ParsedData = { isGs1: false, raw };
  if (!raw) return result;

  // Handle JSON QR payloads (e.g. {"gtin":"...","batch":"...","exp":"..."})
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const obj = JSON.parse(raw) as Record<string, unknown>;
      const gtin = obj.gtin ?? obj.GTIN ?? obj.productCode;
      const batch = obj.batch ?? obj.batchNumber ?? obj.lot ?? obj.B;
      const exp = obj.exp ?? obj.expiry ?? obj.expiryDate ?? obj.EXP;
      const mfg = obj.mfg ?? obj.mfgDate ?? obj.MFG;
      if (gtin || batch || exp) {
        result.isGs1 = true;
        if (typeof gtin === 'string' || typeof gtin === 'number') result.gtin = String(gtin);
        if (typeof batch === 'string' || typeof batch === 'number') result.batchNumber = String(batch).toUpperCase();
        if (typeof exp === 'string') result.expiryDate = parseFlexibleDate(exp, 'expiry') ?? undefined;
        if (typeof mfg === 'string') result.mfgDate = parseFlexibleDate(mfg, 'mfg') ?? undefined;
        return result;
      }
    } catch {
      // Not valid JSON, continue parsing as GS1
    }
  }

  // Case 1: Parenthesized format like (01)...(17)...(10)...
  if (/\(\d{2,3}\)/.test(raw)) {
    const tokenRegex = /\((\d{2,3})\)([^(]+)/g;
    let match: RegExpExecArray | null;
    while ((match = tokenRegex.exec(raw)) !== null) {
      const ai = match[1];
      const val = match[2].replace(/\x1d/g, '').trim();
      if (ai === '01') {
        result.gtin = val;
        result.isGs1 = true;
      } else if (ai === '10') {
        result.batchNumber = val.toUpperCase();
        result.isGs1 = true;
      } else if (ai === '17') {
        result.expiryDate = parseFlexibleDate(val, 'expiry') ?? undefined;
        result.isGs1 = true;
      } else if (ai === '11') {
        result.mfgDate = parseFlexibleDate(val, 'mfg') ?? undefined;
        result.isGs1 = true;
      } else if (ai === '21') {
        result.serialNumber = val;
        result.isGs1 = true;
      }
    }
    return result;
  }

  // Case 2: Raw GS1 string (possibly prefixed with ]d2 or ]C1 or ]Q3)
  const cleaned = raw.replace(/^\][A-Za-z]\d/, '').replace(/^[\x1d]/, '');
  let idx = 0;
  let parsedAny = false;
  let safety = 0;

  while (idx < cleaned.length && safety < 12) {
    safety++;
    if (cleaned[idx] === '\x1d') {
      idx++;
      continue;
    }
    const ai2 = cleaned.slice(idx, idx + 2);
    if (ai2 === '01' && cleaned.length >= idx + 16 && /^\d{14}$/.test(cleaned.slice(idx + 2, idx + 16))) {
      result.gtin = cleaned.slice(idx + 2, idx + 16);
      idx += 16;
      parsedAny = true;
    } else if (ai2 === '17' && cleaned.length >= idx + 8 && /^\d{6}$/.test(cleaned.slice(idx + 2, idx + 8))) {
      result.expiryDate = parseFlexibleDate(cleaned.slice(idx + 2, idx + 8), 'expiry') ?? undefined;
      idx += 8;
      parsedAny = true;
    } else if (ai2 === '11' && cleaned.length >= idx + 8 && /^\d{6}$/.test(cleaned.slice(idx + 2, idx + 8))) {
      result.mfgDate = parseFlexibleDate(cleaned.slice(idx + 2, idx + 8), 'mfg') ?? undefined;
      idx += 8;
      parsedAny = true;
    } else if (ai2 === '10') {
      const rest = cleaned.slice(idx + 2);
      const sep = rest.indexOf('\x1d');
      const value = sep === -1 ? rest : rest.slice(0, sep);
      if (value.length > 0 && value.length <= 20) {
        result.batchNumber = value.trim().toUpperCase();
        idx += 2 + value.length + (sep === -1 ? 0 : 1);
        parsedAny = true;
      } else {
        break;
      }
    } else if (ai2 === '21') {
      const rest = cleaned.slice(idx + 2);
      const sep = rest.indexOf('\x1d');
      const value = sep === -1 ? rest : rest.slice(0, sep);
      result.serialNumber = value.trim();
      idx += 2 + value.length + (sep === -1 ? 0 : 1);
      parsedAny = true;
    } else {
      break;
    }
  }

  if (parsedAny) {
    result.isGs1 = true;
    return result;
  }

  // Case 3: Pure EAN-13 / GTIN-14 barcode
  if (/^\d{12,14}$/.test(raw)) {
    result.gtin = raw;
  }

  return result;
}
