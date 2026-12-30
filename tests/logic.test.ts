import assert from 'node:assert/strict';
import { parseFlexibleDate, daysUntilDate } from '../src/utils/dateParser.ts';
import { parseGs1Code } from '../src/utils/gs1Parser.ts';
import { extractFieldsFromOcrText } from '../src/utils/ocrParser.ts';
import { checkBatchAgainstAlerts } from '../src/utils/batchMatcher.ts';
import { getStockLeft, NOT_LISTED_MESSAGE } from '../src/types/index.ts';

// Lightweight in-memory localStorage mock so vendorService runs cleanly in Node
const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  },
  configurable: true,
});

const { vendorService, VendorServiceError } = await import('../src/services/vendorService.ts');

console.log('1) Testing flexible date parser...');
assert.equal(parseFlexibleDate('10/2027', 'expiry'), '2027-10-31');
assert.equal(parseFlexibleDate('10/2027', 'mfg'), '2027-10-01');
assert.equal(parseFlexibleDate('NOV 26', 'expiry'), '2026-11-30');
assert.equal(parseFlexibleDate('15/08/2027', 'expiry'), '2027-08-15');
assert.equal(parseFlexibleDate('2027-05-01', 'mfg'), '2027-05-01');
assert.equal(parseFlexibleDate('270630', 'expiry'), '2027-06-30');
assert.equal(parseFlexibleDate('270200', 'expiry'), '2027-02-28');

console.log('2) Testing GS1 parser...');
const gs1 = parseGs1Code('(01)08901234560016(17)271031(10)FVN-2612S(11)260115');
assert.equal(gs1.isGs1, true);
assert.equal(gs1.gtin, '08901234560016');
assert.equal(gs1.expiryDate, '2027-10-31');
assert.equal(gs1.batchNumber, 'FVN-2612S');
assert.equal(gs1.mfgDate, '2026-01-15');

const rawGs1 = parseGs1Code('01089012345600161727063010TEST99\x1d21SER1');
assert.equal(rawGs1.isGs1, true);
assert.equal(rawGs1.batchNumber, 'TEST99');
assert.equal(rawGs1.expiryDate, '2027-06-30');

console.log('3) Testing OCR text extraction...');
const ocr = extractFieldsFromOcrText('MFG. DATE: 01/2026\nEXP. DATE: DEC 27\nB.No.: PCM-2699Z');
assert.equal(ocr.batchNumber, 'PCM-2699Z');
assert.equal(ocr.mfgDate, '2026-01-01');
assert.equal(ocr.expiryDate, '2027-12-31');

console.log('4) Testing strict batch matcher...');
const sampleAlerts = [
  {
    id: 'a1',
    source: 'CDSCO DEMO',
    alertCode: 'CDSCO-TEST-1',
    medicineName: 'FeverNil 500',
    composition: 'Paracetamol IP 500 mg',
    manufacturer: 'Sahyadri LifeSciences Pvt. Ltd.',
    batchNumber: 'AZT-26O4M',
    category: 'NSQ' as const,
    reason: 'Test failure',
    issuedDate: '2026-12-30',
    importedAt: '2026-12-30T00:00:00Z',
    isDemo: true as const,
  },
];

// Exact match
const rMatch = checkBatchAgainstAlerts(
  { batchNumber: 'AZT-26O4M', medicineName: 'FeverNil 500', manufacturer: 'Sahyadri LifeSciences Pvt. Ltd.' },
  sampleAlerts
);
assert.equal(rMatch.verdict, 'MATCH');

// Look-alike O vs 0 must be NEAR MATCH, never MATCH
const rNear = checkBatchAgainstAlerts(
  { batchNumber: 'AZT-2604M', medicineName: 'FeverNil 500', manufacturer: 'Sahyadri LifeSciences Pvt. Ltd.' },
  sampleAlerts
);
assert.equal(rNear.verdict, 'NEAR MATCH');

// Exact batch number with DIFFERENT manufacturer must be NEAR MATCH, never MATCH
const rDiffMfg = checkBatchAgainstAlerts(
  { batchNumber: 'AZT-26O4M', medicineName: 'FeverNil 500', manufacturer: 'Completely Other Pharma' },
  sampleAlerts
);
assert.equal(rDiffMfg.verdict, 'NEAR MATCH');

// Unlisted must return NOT LISTED with exact disclaimer
const rUnlisted = checkBatchAgainstAlerts(
  { batchNumber: 'XYZ-9999K', medicineName: 'AllerFree 10', manufacturer: 'Sahyadri LifeSciences Pvt. Ltd.' },
  sampleAlerts
);
assert.equal(rUnlisted.verdict, 'NOT LISTED');
assert.equal(rUnlisted.summaryMessage, NOT_LISTED_MESSAGE);
assert.doesNotMatch(rUnlisted.verdict, /safe|genuine|approved/i);

console.log('5) Testing end-to-end Final Check flow via vendorService...');
vendorService.resetAllDemoData();

// 5a. Add a batch via SCAN
const scanRes = vendorService.receiveStock({
  medicineName: 'FeverNil 500',
  composition: 'Paracetamol IP 500 mg',
  manufacturer: 'Sahyadri LifeSciences Pvt. Ltd.',
  dosageForm: 'Tablet',
  packSize: '10 x 15 Tabs',
  batchNumber: 'TST-SCAN1',
  mfgDate: '2026-01-01',
  expiryDate: '2028-12-31',
  receivedDate: '2026-12-30',
  quantityReceived: 300,
  method: 'SCAN',
});
assert.equal(scanRes.checkResult.verdict, 'NOT LISTED');

// 5b. Add a batch via MANUAL typing
const manualRes = vendorService.receiveStock({
  medicineName: 'FeverNil 500',
  composition: 'Paracetamol IP 500 mg',
  manufacturer: 'Sahyadri LifeSciences Pvt. Ltd.',
  dosageForm: 'Tablet',
  packSize: '10 x 15 Tabs',
  batchNumber: 'TST-MANU2',
  mfgDate: '2026-02-01',
  expiryDate: '2028-10-31',
  receivedDate: '2026-12-30',
  quantityReceived: 200,
  method: 'MANUAL',
});
assert.equal(manualRes.checkResult.verdict, 'NOT LISTED');

// 5c. Sell part of TST-SCAN1 to two suppliers
const db0 = vendorService.getDatabase();
const sup1 = db0.suppliers[0];
const sup2 = db0.suppliers[1];
vendorService.recordSale({
  supplierId: sup1.id,
  batchId: scanRes.batch.id,
  quantity: 120,
  saleDate: '2026-12-30',
  invoiceNumber: 'INV-TEST-1',
});
vendorService.recordSale({
  supplierId: sup2.id,
  batchId: scanRes.batch.id,
  quantity: 50,
  saleDate: '2026-12-30',
  invoiceNumber: 'INV-TEST-2',
});

// Verify stock left = 300 - 120 - 50 = 130
let afterSale = vendorService.getDatabase().batches.find((b) => b.id === scanRes.batch.id)!;
assert.equal(getStockLeft(afterSale), 130);

// Try selling more than stock left -> MUST BE BLOCKED
assert.throws(
  () =>
    vendorService.recordSale({
      supplierId: sup1.id,
      batchId: scanRes.batch.id,
      quantity: 131,
      saleDate: '2026-12-30',
      invoiceNumber: 'INV-OVER',
    }),
  (err: unknown) => err instanceof VendorServiceError && err.code === 'BLOCKED_INSUFFICIENT_STOCK'
);

// Try selling an expired batch -> MUST BE BLOCKED
const expiredBatch = vendorService.getDatabase().batches.find((b) => daysUntilDate(b.expiryDate) < 0)!;
assert.ok(expiredBatch);
assert.throws(
  () =>
    vendorService.recordSale({
      supplierId: sup1.id,
      batchId: expiredBatch.id,
      quantity: 1,
      saleDate: '2026-12-30',
      invoiceNumber: 'INV-EXP',
    }),
  (err: unknown) => err instanceof VendorServiceError && err.code === 'BLOCKED_EXPIRED'
);

// 5d. Import alert that matches TST-SCAN1
const imp = vendorService.importAlertsFromJson({
  source: 'CDSCO Final Check Alert (DEMO DATA)',
  alerts: [
    {
      alertCode: 'CDSCO-FC-999',
      medicineName: 'FeverNil 500',
      manufacturer: 'Sahyadri LifeSciences Pvt. Ltd.',
      batchNumber: 'TST-SCAN1',
      category: 'RECALL',
      reason: 'Simulated recall verification test',
    },
  ],
});
assert.equal(imp.summary.importedCount, 1);

const matchEntry = imp.summary.exactMatches.find((m) => m.batchId === scanRes.batch.id);
assert.ok(matchEntry, 'TST-SCAN1 must be flagged as exact MATCH after import');
assert.equal(matchEntry.unitsWithVendor, 130);
assert.equal(matchEntry.unitsSold, 170);
assert.equal(matchEntry.affectedSuppliers.length, 2);
const supIds = matchEntry.affectedSuppliers.map((s) => s.supplierId).sort();
assert.deepEqual(supIds, [sup1.id, sup2.id].sort());

// 5e. Try to sell TST-SCAN1 again -> MUST BE BLOCKED (MATCH)
assert.throws(
  () =>
    vendorService.recordSale({
      supplierId: sup1.id,
      batchId: scanRes.batch.id,
      quantity: 5,
      saleDate: '2026-12-30',
      invoiceNumber: 'INV-BLOCKED',
    }),
  (err: unknown) => err instanceof VendorServiceError && err.code === 'BLOCKED_MATCH'
);

// 5f. Check expiry warnings grouping
const groups = vendorService.getExpiryGroups(vendorService.getDatabase(), false);
assert.ok(groups.expired.length >= 2, 'Should have expired batches');
assert.ok(groups.within7.length >= 2, 'Should have <=7d batches');
assert.ok(groups.within30.length >= 2, 'Should have <=30d batches');
assert.ok(groups.within60.length >= 2, 'Should have <=60d batches');
assert.ok(groups.within90.length >= 2, 'Should have <=90d batches');

console.log('6) Verify quarantine updates stock left...');
vendorService.quarantineBatch(scanRes.batch.id, 130, 'Test quarantine', matchEntry.alertId);
afterSale = vendorService.getDatabase().batches.find((b) => b.id === scanRes.batch.id)!;
assert.equal(getStockLeft(afterSale), 0);
assert.equal(afterSale.quantityQuarantined, 130);

console.log('7) Verify supplier notification updates notified state...');
vendorService.notifySuppliersForAlert(matchEntry.alertId, scanRes.batch.id);
const postMatches = vendorService.getAlertMatches(vendorService.getDatabase());
const pm = postMatches.find((m) => m.batchId === scanRes.batch.id)!;
assert.ok(pm.affectedSuppliers.every((s) => s.notified));

console.log('ALL CORE LOGIC TESTS PASSED!');
