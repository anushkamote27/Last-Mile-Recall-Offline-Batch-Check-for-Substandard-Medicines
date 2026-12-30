import { getStockLeft } from '../types/index.ts';
import type {
  AffectedSupplierSummary,
  AlertBatchMatch,
  AlertRecord,
  Batch,
  BatchCheckResult,
  ExpiryThresholds,
  NotificationItem,
  QuarantineEntry,
  Sale,
  StockReceipt,
  SupplierRequest,
  VendorDatabase,
  VendorSettings,
} from '../types/index.ts';
import {
  buildBatchIdentityKey,
  checkBatchAgainstAlerts,
  normalizeBatchNumber,
  normalizeText,
} from '../utils/batchMatcher.ts';
import { daysUntilDate, isExpired, todayIso } from '../utils/dateParser.ts';
import { loadDatabase, resetDatabase, saveDatabase } from './storage.ts';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export class VendorServiceError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = 'VendorServiceError';
  }
}

function maybeSendBrowserNotification(title: string, body: string, enabled: boolean): void {
  if (!enabled) return;
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (window.Notification.permission === 'granted') {
    try {
      new window.Notification(title, { body });
    } catch {
      // Ignore browser notification runtime errors in restricted environments
    }
  }
}

function pushNotificationDeduped(
  db: VendorDatabase,
  item: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>
): boolean {
  if (db.notifications.some((n) => n.dedupeKey === item.dedupeKey)) {
    return false;
  }
  const notif: NotificationItem = {
    ...item,
    id: uid('notif'),
    read: false,
    createdAt: nowIso(),
  };
  db.notifications.unshift(notif);
  maybeSendBrowserNotification(notif.title, notif.message, db.settings.browserNotificationsEnabled);
  return true;
}

function recomputeAllBatchChecks(db: VendorDatabase): void {
  const checkedAt = nowIso();
  for (const batch of db.batches) {
    const result = checkBatchAgainstAlerts(
      {
        batchNumber: batch.batchNumber,
        medicineName: batch.medicineName,
        manufacturer: batch.manufacturer,
        gtin: batch.gtin,
      },
      db.alerts
    );
    batch.checkStatus = result.verdict;
    batch.matchedAlertId = result.matchedAlert?.id;
    batch.nearMatchReason = result.nearMatches[0]?.reason;
    batch.lastCheckedAt = checkedAt;
  }
}

export interface ReceiveStockPayload {
  medicineId?: string;
  medicineName: string;
  composition: string;
  manufacturer: string;
  dosageForm: string;
  packSize: string;
  batchNumber: string;
  gtin?: string;
  mfgDate: string;
  expiryDate: string;
  receivedDate: string;
  quantityReceived: number;
  method: 'SCAN' | 'PHOTO' | 'MANUAL';
  rawScanText?: string;
  notes?: string;
}

export interface RecordSalePayload {
  supplierId: string;
  batchId: string;
  quantity: number;
  saleDate: string;
  invoiceNumber: string;
  requestId?: string;
  notes?: string;
}

export interface BatchAllocation {
  batchId: string;
  quantity: number;
}

export interface AlertImportSummary {
  importedCount: number;
  skippedCount: number;
  exactMatches: AlertBatchMatch[];
  nearMatches: AlertBatchMatch[];
}

export interface BatchTraceResult {
  batch: Batch;
  receipts: StockReceipt[];
  sales: Sale[];
  supplierBreakdown: AffectedSupplierSummary[];
  checkResult: BatchCheckResult;
  quarantineEntries: QuarantineEntry[];
  stockLeft: number;
}

/**
 * SINGLE SERVICE LAYER
 * All reads and writes flow through vendorService so a real REST API can replace
 * storage.ts without touching any React screen.
 *
 * Expected API contract is documented in README.md.
 */
export const vendorService = {
  getDatabase(): VendorDatabase {
    return loadDatabase();
  },

  resetAllDemoData(): VendorDatabase {
    return resetDatabase();
  },

  // --- AUTH ---
  login(email: string, password: string): VendorDatabase {
    const db = loadDatabase();
    const validEmail = email.trim().toLowerCase() === db.vendor.email.toLowerCase();
    const validPass = password === db.vendor.passwordDemo;
    if (!validEmail || !validPass) {
      throw new VendorServiceError(
        'INVALID_CREDENTIALS',
        'Invalid demo email or password. Use the displayed demo vendor credentials.'
      );
    }
    db.isAuthenticated = true;
    saveDatabase(db);
    return db;
  },

  logout(): VendorDatabase {
    const db = loadDatabase();
    db.isAuthenticated = false;
    saveDatabase(db);
    return db;
  },

  // --- PURE CHECK ---
  checkBatchDraft(
    db: VendorDatabase,
    input: { batchNumber: string; medicineName: string; manufacturer: string; gtin?: string }
  ): BatchCheckResult {
    return checkBatchAgainstAlerts(input, db.alerts);
  },

  // --- STOCK RECEIPT / ADD BATCH ---
  receiveStock(payload: ReceiveStockPayload): { db: VendorDatabase; batch: Batch; checkResult: BatchCheckResult; merged: boolean } {
    const db = loadDatabase();
    const batchNumber = payload.batchNumber.trim().toUpperCase();
    if (!batchNumber || !payload.medicineName.trim() || !payload.manufacturer.trim()) {
      throw new VendorServiceError('VALIDATION_ERROR', 'Medicine name, manufacturer, and batch number are required.');
    }
    if (!payload.expiryDate) {
      throw new VendorServiceError('VALIDATION_ERROR', 'Expiry date is required.');
    }
    if (!Number.isFinite(payload.quantityReceived) || payload.quantityReceived <= 0) {
      throw new VendorServiceError('VALIDATION_ERROR', 'Quantity received must be greater than zero.');
    }

    // Resolve or create Medicine record
    let medicine = db.medicines.find(
      (m) =>
        (payload.medicineId && m.id === payload.medicineId) ||
        (normalizeText(m.name) === normalizeText(payload.medicineName) &&
          normalizeText(m.manufacturer) === normalizeText(payload.manufacturer))
    );
    if (!medicine) {
      medicine = {
        id: uid('med'),
        name: payload.medicineName.trim(),
        composition: payload.composition.trim() || 'Not specified',
        manufacturer: payload.manufacturer.trim(),
        dosageForm: payload.dosageForm.trim() || 'Tablet',
        packSize: payload.packSize.trim() || 'Standard Pack',
        gtin: payload.gtin?.trim() || undefined,
      };
      db.medicines.push(medicine);
    }

    // Check against available alert list strictly
    const checkResult = checkBatchAgainstAlerts(
      {
        batchNumber,
        medicineName: medicine.name,
        manufacturer: medicine.manufacturer,
        gtin: payload.gtin?.trim() || medicine.gtin,
      },
      db.alerts
    );

    // Identify batch strictly by medicine + manufacturer + batchNumber
    const targetKey = buildBatchIdentityKey(medicine.id, medicine.manufacturer, batchNumber);
    let batch = db.batches.find(
      (b) => buildBatchIdentityKey(b.medicineId, b.manufacturer, b.batchNumber) === targetKey
    );
    let merged = false;

    if (batch) {
      merged = true;
      batch.quantityReceived += Math.round(payload.quantityReceived);
      batch.checkStatus = checkResult.verdict;
      batch.matchedAlertId = checkResult.matchedAlert?.id;
      batch.nearMatchReason = checkResult.nearMatches[0]?.reason;
      batch.lastCheckedAt = nowIso();
      if (payload.gtin?.trim()) batch.gtin = payload.gtin.trim();
      if (payload.notes?.trim()) {
        batch.notes = batch.notes ? `${batch.notes} | ${payload.notes.trim()}` : payload.notes.trim();
      }
    } else {
      batch = {
        id: uid('bat'),
        medicineId: medicine.id,
        medicineName: medicine.name,
        composition: medicine.composition,
        manufacturer: medicine.manufacturer,
        dosageForm: medicine.dosageForm,
        packSize: medicine.packSize,
        batchNumber,
        gtin: payload.gtin?.trim() || medicine.gtin,
        mfgDate: payload.mfgDate || todayIso(),
        expiryDate: payload.expiryDate,
        receivedDate: payload.receivedDate || todayIso(),
        quantityReceived: Math.round(payload.quantityReceived),
        quantitySold: 0,
        quantityQuarantined: 0,
        checkStatus: checkResult.verdict,
        matchedAlertId: checkResult.matchedAlert?.id,
        nearMatchReason: checkResult.nearMatches[0]?.reason,
        lastCheckedAt: nowIso(),
        sourceMethod: payload.method,
        notes: payload.notes?.trim() || undefined,
        isDemo: true,
      };
      db.batches.unshift(batch);
    }

    const receipt: StockReceipt = {
      id: uid('rcp'),
      batchId: batch.id,
      medicineId: medicine.id,
      medicineName: medicine.name,
      manufacturer: medicine.manufacturer,
      batchNumber: batch.batchNumber,
      quantityReceived: Math.round(payload.quantityReceived),
      receivedDate: payload.receivedDate || todayIso(),
      method: payload.method,
      rawScanText: payload.rawScanText,
      verdictAtReceipt: checkResult.verdict,
      createdAt: nowIso(),
    };
    db.stockReceipts.unshift(receipt);

    db.activities.unshift({
      id: uid('act'),
      kind: 'RECEIPT',
      title: `${merged ? 'Updated' : 'Received'} batch ${batch.batchNumber}`,
      subtitle: `${Math.round(payload.quantityReceived)} units of ${batch.medicineName} (${payload.method}) — ${checkResult.verdict}`,
      timestamp: nowIso(),
      path: `/inventory?search=${encodeURIComponent(batch.batchNumber)}`,
      severity: checkResult.verdict === 'MATCH' ? 'danger' : checkResult.verdict === 'NEAR MATCH' ? 'warning' : 'done',
    });

    if (checkResult.verdict === 'MATCH' && checkResult.matchedAlert) {
      pushNotificationDeduped(db, {
        type: 'CDSCO_MATCH',
        title: `CDSCO MATCH on receipt: ${batch.medicineName} (${batch.batchNumber})`,
        message: checkResult.summaryMessage,
        severity: 'danger',
        dedupeKey: `cdsco-match:${checkResult.matchedAlert.id}:${batch.id}`,
        batchId: batch.id,
        alertId: checkResult.matchedAlert.id,
        actionPath: '/alerts',
      });
    } else if (checkResult.verdict === 'NEAR MATCH' && checkResult.nearMatches[0]) {
      pushNotificationDeduped(db, {
        type: 'NEAR_MATCH',
        title: `NEAR MATCH — Verify label: ${batch.batchNumber}`,
        message: checkResult.nearMatches[0].reason,
        severity: 'warning',
        dedupeKey: `near-match:${checkResult.nearMatches[0].alert.id}:${batch.id}`,
        batchId: batch.id,
        alertId: checkResult.nearMatches[0].alert.id,
        actionPath: '/alerts',
      });
    }

    syncComputedNotifications(db);
    saveDatabase(db);
    return { db, batch, checkResult, merged };
  },

  // --- SALES ---
  recordSale(payload: RecordSalePayload): { db: VendorDatabase; sale: Sale } {
    const db = loadDatabase();
    const sale = applySaleInDb(db, payload);
    syncComputedNotifications(db);
    saveDatabase(db);
    return { db, sale };
  },

  // --- BATCH TRACE ---
  traceBatch(db: VendorDatabase, query: string): BatchTraceResult[] {
    const q = normalizeBatchNumber(query);
    if (!q) return [];
    const matchingBatches = db.batches.filter(
      (b) =>
        normalizeBatchNumber(b.batchNumber) === q ||
        normalizeBatchNumber(b.batchNumber).includes(q) ||
        normalizeText(b.medicineName).includes(normalizeText(query))
    );

    return matchingBatches.map((batch) => {
      const receipts = db.stockReceipts.filter((r) => r.batchId === batch.id);
      const sales = db.sales
        .filter((s) => s.batchId === batch.id)
        .sort((a, b) => b.saleDate.localeCompare(a.saleDate));
      const checkResult = checkBatchAgainstAlerts(
        {
          batchNumber: batch.batchNumber,
          medicineName: batch.medicineName,
          manufacturer: batch.manufacturer,
          gtin: batch.gtin,
        },
        db.alerts
      );
      const quarantineEntries = db.quarantineLog.filter((qe) => qe.batchId === batch.id);
      const supplierBreakdown = buildSupplierBreakdown(
        db,
        sales,
        batch.matchedAlertId ?? checkResult.matchedAlert?.id
      );
      return {
        batch,
        receipts,
        sales,
        supplierBreakdown,
        checkResult,
        quarantineEntries,
        stockLeft: getStockLeft(batch),
      };
    });
  },

  // --- REQUESTS ---
  fulfillRequest(
    requestId: string,
    allocations: BatchAllocation[],
    reply: string,
    invoicePrefix?: string
  ): VendorDatabase {
    const db = loadDatabase();
    const req = db.requests.find((r) => r.id === requestId);
    if (!req) throw new VendorServiceError('NOT_FOUND', 'Supplier request not found.');
    if (req.companyId !== db.company.id || req.region !== db.vendor.region) {
      throw new VendorServiceError('FORBIDDEN', 'This request does not belong to your company and region.');
    }

    const cleanAllocations = allocations.filter((a) => a.quantity > 0);
    if (cleanAllocations.length === 0) {
      throw new VendorServiceError('VALIDATION_ERROR', 'Allocate at least 1 unit from an eligible batch.');
    }

    const totalNewQty = cleanAllocations.reduce((acc, a) => acc + Math.round(a.quantity), 0);
    const createdSaleIds: string[] = [];
    const invoiceNumbers: string[] = [];
    const saleDate = todayIso();

    cleanAllocations.forEach((alloc, idx) => {
      const invoiceNumber =
        cleanAllocations.length === 1
          ? invoicePrefix?.trim() || `INV-${new Date().getFullYear()}-${String(db.sales.length + 501)}`
          : `${invoicePrefix?.trim() || `INV-${new Date().getFullYear()}-${String(db.sales.length + 501)}`}-${idx + 1}`;
      const sale = applySaleInDb(db, {
        supplierId: req.supplierId,
        batchId: alloc.batchId,
        quantity: Math.round(alloc.quantity),
        saleDate,
        invoiceNumber,
        requestId: req.id,
        notes: reply.trim() || `Fulfilled ${req.requestCode}`,
      });
      createdSaleIds.push(sale.id);
      invoiceNumbers.push(invoiceNumber);
    });

    const newFulfilled = req.fulfilledQty + totalNewQty;
    req.fulfilledQty = newFulfilled;
    req.status = newFulfilled >= req.requestedQty ? 'ACCEPTED' : 'PARTIAL';
    req.linkedSaleIds.push(...createdSaleIds);
    req.updatedAt = nowIso();
    req.vendorReply = reply.trim() || `Dispatched ${totalNewQty} units via ${invoiceNumbers.join(', ')}.`;
    req.history.push({
      id: uid('rh'),
      status: req.status,
      note: `${req.status === 'ACCEPTED' ? 'Accepted' : 'Partially accepted'} (${totalNewQty} units dispatched; ${newFulfilled}/${req.requestedQty} total) — ${invoiceNumbers.join(', ')}. ${reply.trim()}`.trim(),
      timestamp: nowIso(),
      actor: db.vendor.name,
    });

    db.activities.unshift({
      id: uid('act'),
      kind: 'REQUEST',
      title: `${req.status === 'ACCEPTED' ? 'Accepted' : 'Partially accepted'} ${req.requestCode}`,
      subtitle: `${totalNewQty} units allocated for ${req.supplierName} (${invoiceNumbers.join(', ')})`,
      timestamp: nowIso(),
      path: '/requests',
      severity: 'done',
    });

    syncComputedNotifications(db);
    saveDatabase(db);
    return db;
  },

  declineRequest(requestId: string, reply: string): VendorDatabase {
    const db = loadDatabase();
    const req = db.requests.find((r) => r.id === requestId);
    if (!req) throw new VendorServiceError('NOT_FOUND', 'Supplier request not found.');
    req.status = 'DECLINED';
    req.updatedAt = nowIso();
    req.vendorReply = reply.trim() || 'Declined by vendor.';
    req.history.push({
      id: uid('rh'),
      status: 'DECLINED',
      note: reply.trim() || 'Request declined.',
      timestamp: nowIso(),
      actor: db.vendor.name,
    });
    db.activities.unshift({
      id: uid('act'),
      kind: 'REQUEST',
      title: `Declined ${req.requestCode}`,
      subtitle: `${req.supplierName} — ${reply.trim() || 'No reason provided'}`,
      timestamp: nowIso(),
      path: '/requests',
      severity: 'warning',
    });
    saveDatabase(db);
    return db;
  },

  replyToRequest(requestId: string, reply: string): VendorDatabase {
    const db = loadDatabase();
    const req = db.requests.find((r) => r.id === requestId);
    if (!req) throw new VendorServiceError('NOT_FOUND', 'Supplier request not found.');
    if (!reply.trim()) throw new VendorServiceError('VALIDATION_ERROR', 'Please enter a reply message.');
    req.vendorReply = reply.trim();
    req.updatedAt = nowIso();
    req.history.push({
      id: uid('rh'),
      status: req.status,
      note: `Vendor reply: ${reply.trim()}`,
      timestamp: nowIso(),
      actor: db.vendor.name,
    });
    saveDatabase(db);
    return db;
  },

  // --- ALERTS & CDSCO IMPORT ---
  importAlertsFromJson(rawJson: unknown): { db: VendorDatabase; summary: AlertImportSummary } {
    const db = loadDatabase();

    let sourceDefault = 'Imported CDSCO Alert List (DEMO DATA)';
    let issuedDefault = todayIso();
    let rawAlerts: unknown[] = [];

    if (Array.isArray(rawJson)) {
      rawAlerts = rawJson;
    } else if (rawJson && typeof rawJson === 'object') {
      const obj = rawJson as Record<string, unknown>;
      if (typeof obj.source === 'string' && obj.source.trim()) sourceDefault = obj.source.trim();
      if (typeof obj.issuedDate === 'string' && obj.issuedDate.trim()) issuedDefault = obj.issuedDate.trim();
      if (Array.isArray(obj.alerts)) rawAlerts = obj.alerts;
      else if (obj.batchNumber) rawAlerts = [obj];
    }

    if (rawAlerts.length === 0) {
      throw new VendorServiceError(
        'INVALID_ALERT_FILE',
        'No alert entries found. Upload a JSON file with an "alerts" array containing batchNumber, medicineName, and manufacturer.'
      );
    }

    let importedCount = 0;
    let skippedCount = 0;

    for (const entry of rawAlerts) {
      if (!entry || typeof entry !== 'object') {
        skippedCount++;
        continue;
      }
      const item = entry as Record<string, unknown>;
      const batchNumber = String(item.batchNumber ?? '').trim().toUpperCase();
      const medicineName = String(item.medicineName ?? '').trim();
      const manufacturer = String(item.manufacturer ?? '').trim();
      if (!batchNumber || !medicineName || !manufacturer) {
        skippedCount++;
        continue;
      }
      const alertCode = String(item.alertCode ?? `IMP-${batchNumber}`).trim();
      const duplicate = db.alerts.some(
        (a) =>
          a.alertCode.toLowerCase() === alertCode.toLowerCase() &&
          normalizeBatchNumber(a.batchNumber) === normalizeBatchNumber(batchNumber)
      );
      if (duplicate) {
        skippedCount++;
        continue;
      }
      const rawCategory = String(item.category ?? 'NSQ').toUpperCase();
      const category: AlertRecord['category'] =
        rawCategory === 'SPURIOUS' || rawCategory === 'RECALL' || rawCategory === 'ADVISORY'
          ? rawCategory
          : 'NSQ';

      const newAlert: AlertRecord = {
        id: uid('alt'),
        source: String(item.source ?? sourceDefault),
        alertCode,
        medicineName,
        composition: String(item.composition ?? 'See alert circular'),
        manufacturer,
        batchNumber,
        gtin: item.gtin ? String(item.gtin).trim() : undefined,
        reason: String(item.reason ?? 'Flagged in imported regulatory alert list (DEMO DATA).'),
        category,
        issuedDate: String(item.issuedDate ?? issuedDefault),
        importedAt: nowIso(),
        isDemo: true,
      };
      db.alerts.unshift(newAlert);
      importedCount++;
    }

    // Re-check ALL inventory stock and past sales against updated alert list
    recomputeAllBatchChecks(db);
    const matches = computeAlertMatches(db);
    const exactMatches = matches.filter((m) => m.verdict === 'MATCH');
    const nearMatches = matches.filter((m) => m.verdict === 'NEAR MATCH');

    for (const m of exactMatches) {
      pushNotificationDeduped(db, {
        type: 'CDSCO_MATCH',
        title: `CDSCO MATCH: ${m.batch.medicineName} (${m.batch.batchNumber})`,
        message: `${m.unitsWithVendor} units with vendor, ${m.unitsSold} units sold to ${m.affectedSuppliers.length} supplier(s). Quarantine & notify now.`,
        severity: 'danger',
        dedupeKey: `cdsco-match:${m.alertId}:${m.batchId}`,
        batchId: m.batchId,
        alertId: m.alertId,
        actionPath: '/alerts',
      });
    }

    for (const m of nearMatches) {
      pushNotificationDeduped(db, {
        type: 'NEAR_MATCH',
        title: `NEAR MATCH — Verify label: ${m.batch.batchNumber}`,
        message: m.reason,
        severity: 'warning',
        dedupeKey: `near-match:${m.alertId}:${m.batchId}`,
        batchId: m.batchId,
        alertId: m.alertId,
        actionPath: '/alerts',
      });
    }

    db.activities.unshift({
      id: uid('act'),
      kind: 'ALERT',
      title: `Imported ${importedCount} regulatory alert${importedCount === 1 ? '' : 's'} (DEMO DATA)`,
      subtitle: `Re-checked all ${db.batches.length} batches: ${exactMatches.length} MATCH, ${nearMatches.length} NEAR MATCH`,
      timestamp: nowIso(),
      path: '/alerts',
      severity: exactMatches.length > 0 ? 'danger' : nearMatches.length > 0 ? 'warning' : 'info',
    });

    saveDatabase(db);
    return {
      db,
      summary: {
        importedCount,
        skippedCount,
        exactMatches,
        nearMatches,
      },
    };
  },

  getAlertMatches(db: VendorDatabase): AlertBatchMatch[] {
    return computeAlertMatches(db);
  },

  quarantineBatch(
    batchId: string,
    quantity?: number,
    reason?: string,
    alertId?: string
  ): VendorDatabase {
    const db = loadDatabase();
    const batch = db.batches.find((b) => b.id === batchId);
    if (!batch) throw new VendorServiceError('NOT_FOUND', 'Batch not found.');
    const available = getStockLeft(batch);
    const qtyToQuarantine = quantity === undefined ? available : Math.round(quantity);
    if (available <= 0) {
      throw new VendorServiceError('NO_STOCK', 'No remaining vendor stock available to quarantine.');
    }
    if (qtyToQuarantine <= 0 || qtyToQuarantine > available) {
      throw new VendorServiceError(
        'VALIDATION_ERROR',
        `Quarantine quantity must be between 1 and ${available}.`
      );
    }

    const linkedAlert = alertId ? db.alerts.find((a) => a.id === alertId) : undefined;
    batch.quantityQuarantined += qtyToQuarantine;

    const entry: QuarantineEntry = {
      id: uid('q'),
      batchId: batch.id,
      batchNumber: batch.batchNumber,
      medicineName: batch.medicineName,
      manufacturer: batch.manufacturer,
      quantity: qtyToQuarantine,
      reason:
        reason?.trim() ||
        (linkedAlert
          ? `${linkedAlert.alertCode}: ${linkedAlert.reason}`
          : 'Manual quarantine by vendor'),
      alertId: linkedAlert?.id,
      alertCode: linkedAlert?.alertCode,
      quarantinedAt: nowIso(),
      performedBy: db.vendor.name,
    };
    db.quarantineLog.unshift(entry);

    db.activities.unshift({
      id: uid('act'),
      kind: 'QUARANTINE',
      title: `Quarantined ${qtyToQuarantine} units of ${batch.batchNumber}`,
      subtitle: `${batch.medicineName} — ${entry.reason}`,
      timestamp: nowIso(),
      path: '/alerts',
      severity: 'danger',
    });

    saveDatabase(db);
    return db;
  },

  notifySuppliersForAlert(alertId: string, batchId: string): { db: VendorDatabase; notifiedCount: number } {
    const db = loadDatabase();
    const alert = db.alerts.find((a) => a.id === alertId);
    const batch = db.batches.find((b) => b.id === batchId);
    if (!alert || !batch) throw new VendorServiceError('NOT_FOUND', 'Alert or batch not found.');

    const sales = db.sales.filter((s) => s.batchId === batchId);
    const supplierIds = Array.from(new Set(sales.map((s) => s.supplierId)));
    const existing = new Set(db.notifiedSalesByAlert[alertId] ?? []);
    let newlyNotified = 0;

    for (const sid of supplierIds) {
      if (!existing.has(sid)) {
        existing.add(sid);
        newlyNotified++;
      }
    }
    db.notifiedSalesByAlert[alertId] = Array.from(existing);

    const notifiedNames = supplierIds
      .map((sid) => db.suppliers.find((s) => s.id === sid)?.name ?? sid)
      .join(', ');

    pushNotificationDeduped(db, {
      type: 'SUPPLIER_NOTIFIED',
      title: `Suppliers notified for ${batch.batchNumber}`,
      message: `${supplierIds.length} supplier(s) marked notified for ${alert.alertCode}: ${notifiedNames} (simulated notification — DEMO DATA).`,
      severity: 'info',
      dedupeKey: `sup-notified:${alertId}:${batchId}:${supplierIds.sort().join(',')}`,
      batchId,
      alertId,
      actionPath: `/trace?batch=${encodeURIComponent(batch.batchNumber)}`,
    });

    db.activities.unshift({
      id: uid('act'),
      kind: 'NOTIFY',
      title: `Notified ${supplierIds.length} supplier(s) for ${batch.batchNumber}`,
      subtitle: `${alert.alertCode} recall notice queued (DEMO DATA): ${notifiedNames || 'No past sales'}`,
      timestamp: nowIso(),
      path: `/trace?batch=${encodeURIComponent(batch.batchNumber)}`,
      severity: 'info',
    });

    saveDatabase(db);
    return { db, notifiedCount: newlyNotified || supplierIds.length };
  },

  // --- EXPIRY ---
  getExpiryGroups(db: VendorDatabase, includeZeroStock = false) {
    const t: ExpiryThresholds = db.settings.expiryThresholds;
    const groups = {
      expired: [] as Array<{ batch: Batch; daysLeft: number; stockLeft: number }>,
      within7: [] as Array<{ batch: Batch; daysLeft: number; stockLeft: number }>,
      within30: [] as Array<{ batch: Batch; daysLeft: number; stockLeft: number }>,
      within60: [] as Array<{ batch: Batch; daysLeft: number; stockLeft: number }>,
      within90: [] as Array<{ batch: Batch; daysLeft: number; stockLeft: number }>,
    };

    for (const batch of db.batches) {
      const stockLeft = getStockLeft(batch);
      if (!includeZeroStock && stockLeft <= 0) continue;
      const daysLeft = daysUntilDate(batch.expiryDate);
      const entry = { batch, daysLeft, stockLeft };

      if (daysLeft < 0) groups.expired.push(entry);
      else if (daysLeft <= t.days7) groups.within7.push(entry);
      else if (daysLeft <= t.days30) groups.within30.push(entry);
      else if (daysLeft <= t.days60) groups.within60.push(entry);
      else if (daysLeft <= t.days90) groups.within90.push(entry);
    }

    Object.values(groups).forEach((arr) => arr.sort((a, b) => a.daysLeft - b.daysLeft));
    return groups;
  },

  // --- NOTIFICATIONS ---
  markNotificationRead(notificationId: string): VendorDatabase {
    const db = loadDatabase();
    const target = db.notifications.find((n) => n.id === notificationId);
    if (target) target.read = true;
    saveDatabase(db);
    return db;
  },

  markAllNotificationsRead(): VendorDatabase {
    const db = loadDatabase();
    for (const n of db.notifications) n.read = true;
    saveDatabase(db);
    return db;
  },

  syncNotifications(): VendorDatabase {
    const db = loadDatabase();
    syncComputedNotifications(db);
    saveDatabase(db);
    return db;
  },

  // --- SETTINGS ---
  updateSettings(partial: Partial<VendorSettings>): VendorDatabase {
    const db = loadDatabase();
    db.settings = {
      ...db.settings,
      ...partial,
      expiryThresholds: {
        ...db.settings.expiryThresholds,
        ...(partial.expiryThresholds ?? {}),
      },
    };
    syncComputedNotifications(db);
    saveDatabase(db);
    return db;
  },

  // --- ALTERNATIVES ---
  getSameCompositionBatches(db: VendorDatabase, batch: Batch): Batch[] {
    const compKey = normalizeText(batch.composition);
    return db.batches
      .filter(
        (b) =>
          b.id !== batch.id &&
          normalizeText(b.composition) === compKey &&
          getStockLeft(b) > 0 &&
          b.checkStatus !== 'MATCH' &&
          !isExpired(b.expiryDate)
      )
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  },
};

function applySaleInDb(db: VendorDatabase, payload: RecordSalePayload): Sale {
  const batch = db.batches.find((b) => b.id === payload.batchId);
  if (!batch) {
    throw new VendorServiceError('BATCH_NOT_FOUND', 'Selected batch does not exist.');
  }
  const supplier = db.suppliers.find((s) => s.id === payload.supplierId);
  if (!supplier) {
    throw new VendorServiceError('SUPPLIER_NOT_FOUND', 'Selected supplier does not exist.');
  }
  if (!payload.invoiceNumber.trim()) {
    throw new VendorServiceError('VALIDATION_ERROR', 'Invoice number is required.');
  }
  const qty = Math.round(payload.quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    throw new VendorServiceError('VALIDATION_ERROR', 'Sale quantity must be greater than zero.');
  }

  // HARD BLOCK 1: CDSCO MATCH batches cannot be sold
  if (batch.checkStatus === 'MATCH') {
    throw new VendorServiceError(
      'BLOCKED_MATCH',
      `Sale blocked: Batch ${batch.batchNumber} is a CDSCO MATCH. Quarantine this batch immediately — it cannot be sold.`
    );
  }

  // HARD BLOCK 2: Expired batches cannot be sold
  if (isExpired(batch.expiryDate)) {
    throw new VendorServiceError(
      'BLOCKED_EXPIRED',
      `Sale blocked: Batch ${batch.batchNumber} expired on ${batch.expiryDate}. Expired batches cannot be sold.`
    );
  }

  // HARD BLOCK 3: Cannot sell more than stockLeft (received - sold - quarantined)
  const stockLeft = getStockLeft(batch);
  if (qty > stockLeft) {
    throw new VendorServiceError(
      'BLOCKED_INSUFFICIENT_STOCK',
      `Sale blocked: Requested ${qty} units exceeds remaining stock (${stockLeft} units left for ${batch.batchNumber}).`
    );
  }

  batch.quantitySold += qty;

  const sale: Sale = {
    id: uid('sale'),
    invoiceNumber: payload.invoiceNumber.trim(),
    supplierId: supplier.id,
    supplierName: supplier.name,
    batchId: batch.id,
    batchNumber: batch.batchNumber,
    medicineId: batch.medicineId,
    medicineName: batch.medicineName,
    manufacturer: batch.manufacturer,
    quantity: qty,
    saleDate: payload.saleDate || todayIso(),
    requestId: payload.requestId,
    notes: payload.notes?.trim() || undefined,
    createdAt: nowIso(),
  };
  db.sales.unshift(sale);

  db.activities.unshift({
    id: uid('act'),
    kind: 'SALE',
    title: `Dispatched ${sale.invoiceNumber}`,
    subtitle: `${sale.quantity} units of ${sale.medicineName} (${sale.batchNumber}) to ${sale.supplierName}`,
    timestamp: nowIso(),
    path: `/trace?batch=${encodeURIComponent(sale.batchNumber)}`,
    severity: 'done',
  });

  return sale;
}

function buildSupplierBreakdown(
  db: VendorDatabase,
  sales: Sale[],
  alertId?: string
): AffectedSupplierSummary[] {
  const notifiedSet = new Set(alertId ? db.notifiedSalesByAlert[alertId] ?? [] : []);
  const map = new Map<string, AffectedSupplierSummary>();

  for (const s of sales) {
    const sup = db.suppliers.find((x) => x.id === s.supplierId);
    const existing = map.get(s.supplierId);
    if (existing) {
      existing.quantitySent += s.quantity;
      if (!existing.invoices.includes(s.invoiceNumber)) existing.invoices.push(s.invoiceNumber);
      if (s.saleDate > existing.lastSaleDate) existing.lastSaleDate = s.saleDate;
    } else {
      map.set(s.supplierId, {
        supplierId: s.supplierId,
        supplierName: sup?.name ?? s.supplierName,
        city: sup?.city ?? '—',
        phone: sup?.phone ?? '—',
        quantitySent: s.quantity,
        invoices: [s.invoiceNumber],
        lastSaleDate: s.saleDate,
        notified: notifiedSet.has(s.supplierId),
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => b.quantitySent - a.quantitySent);
}

function computeAlertMatches(db: VendorDatabase): AlertBatchMatch[] {
  const results: AlertBatchMatch[] = [];
  for (const batch of db.batches) {
    const check = checkBatchAgainstAlerts(
      {
        batchNumber: batch.batchNumber,
        medicineName: batch.medicineName,
        manufacturer: batch.manufacturer,
        gtin: batch.gtin,
      },
      db.alerts
    );
    if (check.verdict === 'MATCH' && check.matchedAlert) {
      const sales = db.sales.filter((s) => s.batchId === batch.id);
      const qEntries = db.quarantineLog.filter((q) => q.batchId === batch.id);
      results.push({
        id: `match:${check.matchedAlert.id}:${batch.id}`,
        alertId: check.matchedAlert.id,
        alert: check.matchedAlert,
        batchId: batch.id,
        batch,
        verdict: 'MATCH',
        reason: check.matchedAlert.reason,
        unitsWithVendor: getStockLeft(batch),
        unitsQuarantined: batch.quantityQuarantined,
        unitsSold: batch.quantitySold,
        affectedSuppliers: buildSupplierBreakdown(db, sales, check.matchedAlert.id),
        quarantinedAt: qEntries[0]?.quarantinedAt,
      });
    } else if (check.verdict === 'NEAR MATCH' && check.nearMatches[0]) {
      const nm = check.nearMatches[0];
      const sales = db.sales.filter((s) => s.batchId === batch.id);
      results.push({
        id: `near:${nm.alert.id}:${batch.id}`,
        alertId: nm.alert.id,
        alert: nm.alert,
        batchId: batch.id,
        batch,
        verdict: 'NEAR MATCH',
        reason: nm.reason,
        unitsWithVendor: getStockLeft(batch),
        unitsQuarantined: batch.quantityQuarantined,
        unitsSold: batch.quantitySold,
        affectedSuppliers: buildSupplierBreakdown(db, sales, nm.alert.id),
      });
    }
  }
  results.sort((a, b) => (a.verdict === b.verdict ? 0 : a.verdict === 'MATCH' ? -1 : 1));
  return results;
}

function syncComputedNotifications(db: VendorDatabase): void {
  const t = db.settings.expiryThresholds;
  for (const batch of db.batches) {
    const stockLeft = getStockLeft(batch);
    if (stockLeft <= 0) continue;

    const daysLeft = daysUntilDate(batch.expiryDate);
    if (daysLeft < 0) {
      pushNotificationDeduped(db, {
        type: 'EXPIRED',
        title: `Expired batch in stock: ${batch.batchNumber}`,
        message: `${stockLeft} units of ${batch.medicineName} expired on ${batch.expiryDate} and are blocked from sale.`,
        severity: 'danger',
        dedupeKey: `expired:${batch.id}`,
        batchId: batch.id,
        actionPath: '/expiry',
      });
    } else if (daysLeft <= t.days7) {
      pushNotificationDeduped(db, {
        type: 'EXPIRY',
        title: `Critical expiry (≤${t.days7}d): ${batch.batchNumber}`,
        message: `${stockLeft} units of ${batch.medicineName} expire in ${daysLeft} day(s).`,
        severity: 'danger',
        dedupeKey: `expiry-7:${batch.id}`,
        batchId: batch.id,
        actionPath: '/expiry',
      });
    } else if (daysLeft <= t.days30) {
      pushNotificationDeduped(db, {
        type: 'EXPIRY',
        title: `Expiring soon (≤${t.days30}d): ${batch.batchNumber}`,
        message: `${stockLeft} units of ${batch.medicineName} expire in ${daysLeft} day(s).`,
        severity: 'warning',
        dedupeKey: `expiry-30:${batch.id}`,
        batchId: batch.id,
        actionPath: '/expiry',
      });
    }

    if (stockLeft < db.settings.lowStockThreshold && batch.checkStatus !== 'MATCH' && daysLeft >= 0) {
      pushNotificationDeduped(db, {
        type: 'LOW_STOCK',
        title: `Low stock: ${batch.medicineName} (${batch.batchNumber})`,
        message: `Only ${stockLeft} units left (below threshold of ${db.settings.lowStockThreshold}).`,
        severity: 'warning',
        dedupeKey: `low-stock:${batch.id}`,
        batchId: batch.id,
        actionPath: `/inventory?search=${encodeURIComponent(batch.batchNumber)}`,
      });
    }
  }
}
