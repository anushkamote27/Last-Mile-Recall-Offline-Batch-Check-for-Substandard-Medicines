export type Language = 'en' | 'hi' | 'mr';

/**
 * STRICT CORE RULE:
 * Batch check results are ONLY these three values.
 * Never display "safe", "genuine", or "approved" for NOT LISTED.
 */
export type BatchCheckVerdict = 'MATCH' | 'NEAR MATCH' | 'NOT LISTED';

export interface Company {
  id: string;
  name: string;
  licenseNumber: string;
  headquarters: string;
}

export interface Vendor {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordDemo: string; // DEMO ONLY - never store plaintext passwords in production
  companyId: string;
  companyName: string;
  region: string;
  depotAddress: string;
  dlNumber: string;
  gstNumber: string;
  role: 'VENDOR';
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  region: string;
  dlNumber: string;
  isDemo: true;
}

export interface Medicine {
  id: string;
  name: string;
  composition: string;
  manufacturer: string;
  dosageForm: string;
  packSize: string;
  gtin?: string;
}

export interface Batch {
  id: string;
  medicineId: string;
  medicineName: string;
  composition: string;
  manufacturer: string;
  dosageForm: string;
  packSize: string;
  batchNumber: string;
  gtin?: string;
  mfgDate: string; // ISO YYYY-MM-DD
  expiryDate: string; // ISO YYYY-MM-DD
  receivedDate: string; // ISO YYYY-MM-DD
  quantityReceived: number;
  quantitySold: number;
  quantityQuarantined: number;
  checkStatus: BatchCheckVerdict;
  matchedAlertId?: string;
  nearMatchReason?: string;
  lastCheckedAt: string;
  sourceMethod: 'SCAN' | 'PHOTO' | 'MANUAL' | 'SEED';
  notes?: string;
  isDemo: true;
}

export interface StockReceipt {
  id: string;
  batchId: string;
  medicineId: string;
  medicineName: string;
  manufacturer: string;
  batchNumber: string;
  quantityReceived: number;
  receivedDate: string;
  method: 'SCAN' | 'PHOTO' | 'MANUAL' | 'SEED';
  rawScanText?: string;
  verdictAtReceipt: BatchCheckVerdict;
  createdAt: string;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  supplierId: string;
  supplierName: string;
  batchId: string;
  batchNumber: string;
  medicineId: string;
  medicineName: string;
  manufacturer: string;
  quantity: number;
  saleDate: string; // ISO YYYY-MM-DD
  requestId?: string;
  notes?: string;
  createdAt: string;
}

export type SupplierRequestStatus = 'PENDING' | 'ACCEPTED' | 'PARTIAL' | 'DECLINED';

export interface RequestHistoryEntry {
  id: string;
  status: SupplierRequestStatus;
  note: string;
  timestamp: string;
  actor: string;
}

export interface SupplierRequest {
  id: string;
  requestCode: string;
  supplierId: string;
  supplierName: string;
  companyId: string;
  region: string;
  medicineId: string;
  medicineName: string;
  composition: string;
  requestedQty: number;
  fulfilledQty: number;
  status: SupplierRequestStatus;
  urgency: 'NORMAL' | 'URGENT';
  createdAt: string;
  updatedAt: string;
  notes?: string;
  vendorReply?: string;
  linkedSaleIds: string[];
  history: RequestHistoryEntry[];
}

export interface AlertRecord {
  id: string;
  source: string; // e.g., "CDSCO NSQ Monthly List (DEMO DATA)"
  alertCode: string;
  medicineName: string;
  composition: string;
  manufacturer: string;
  batchNumber: string;
  gtin?: string;
  reason: string;
  category: 'NSQ' | 'SPURIOUS' | 'RECALL' | 'ADVISORY';
  issuedDate: string; // ISO YYYY-MM-DD
  importedAt: string;
  isDemo: true;
}

export interface AffectedSupplierSummary {
  supplierId: string;
  supplierName: string;
  city: string;
  phone: string;
  quantitySent: number;
  invoices: string[];
  lastSaleDate: string;
  notified: boolean;
  notifiedAt?: string;
}

export interface AlertBatchMatch {
  id: string;
  alertId: string;
  alert: AlertRecord;
  batchId: string;
  batch: Batch;
  verdict: 'MATCH' | 'NEAR MATCH';
  reason: string;
  unitsWithVendor: number;
  unitsQuarantined: number;
  unitsSold: number;
  affectedSuppliers: AffectedSupplierSummary[];
  quarantinedAt?: string;
  lastNotifiedAt?: string;
}

export type NotificationType =
  | 'CDSCO_MATCH'
  | 'NEAR_MATCH'
  | 'EXPIRY'
  | 'EXPIRED'
  | 'NEW_REQUEST'
  | 'LOW_STOCK'
  | 'SUPPLIER_NOTIFIED';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  severity: 'danger' | 'warning' | 'info';
  dedupeKey: string;
  batchId?: string;
  requestId?: string;
  alertId?: string;
  read: boolean;
  createdAt: string;
  actionPath?: string;
}

export interface QuarantineEntry {
  id: string;
  batchId: string;
  batchNumber: string;
  medicineName: string;
  manufacturer: string;
  quantity: number;
  reason: string;
  alertId?: string;
  alertCode?: string;
  quarantinedAt: string;
  performedBy: string;
}

export interface ExpiryThresholds {
  days90: number;
  days60: number;
  days30: number;
  days7: number;
}

export interface VendorSettings {
  language: Language;
  expiryThresholds: ExpiryThresholds;
  lowStockThreshold: number;
  browserNotificationsEnabled: boolean;
}

export interface AllergyFlagEntry {
  id: string;
  ingredientKeyword: string;
  flagType: 'ALLERGEN' | 'EXCIPIENT' | 'PRECAUTION';
  title: string;
  summary: string;
  sourceName: string;
  sourceRef: string;
  sourceUrl: string;
  sourceDate: string;
  isDemo: true;
}

export type FieldConfidence = 'high' | 'medium' | 'low';

export interface ParsedBatchDraft {
  medicineName: string;
  composition: string;
  manufacturer: string;
  batchNumber: string;
  gtin: string;
  mfgDate: string;
  expiryDate: string;
  dosageForm: string;
  packSize: string;
  rawText?: string;
  confidence: {
    medicineName: FieldConfidence;
    manufacturer: FieldConfidence;
    batchNumber: FieldConfidence;
    mfgDate: FieldConfidence;
    expiryDate: FieldConfidence;
    gtin: FieldConfidence;
  };
}

export interface BatchCheckResult {
  verdict: BatchCheckVerdict;
  matchedAlert?: AlertRecord;
  nearMatches: Array<{
    alert: AlertRecord;
    reason: string;
    score: number;
  }>;
  summaryMessage: string;
  nextStep: string;
}

export interface ActivityItem {
  id: string;
  kind: 'RECEIPT' | 'SALE' | 'ALERT' | 'REQUEST' | 'QUARANTINE' | 'NOTIFY';
  title: string;
  subtitle: string;
  timestamp: string;
  path?: string;
  severity?: 'danger' | 'warning' | 'info' | 'done';
}

export interface VendorDatabase {
  version: number;
  company: Company;
  vendor: Vendor;
  suppliers: Supplier[];
  medicines: Medicine[];
  batches: Batch[];
  stockReceipts: StockReceipt[];
  sales: Sale[];
  requests: SupplierRequest[];
  alerts: AlertRecord[];
  notifiedSalesByAlert: Record<string, string[]>; // alertId -> supplierIds notified
  quarantineLog: QuarantineEntry[];
  notifications: NotificationItem[];
  activities: ActivityItem[];
  settings: VendorSettings;
  isAuthenticated: boolean;
}

/** Strict stock-left formula */
export function getStockLeft(batch: Pick<Batch, 'quantityReceived' | 'quantitySold' | 'quantityQuarantined'>): number {
  return Math.max(0, batch.quantityReceived - batch.quantitySold - batch.quantityQuarantined);
}

export const NOT_LISTED_MESSAGE =
  'Not found in the available alert database. This does not confirm the medicine is safe.';
