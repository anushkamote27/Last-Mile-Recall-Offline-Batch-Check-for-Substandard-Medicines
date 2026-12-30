import { addDaysIso, todayIso } from '../utils/dateParser.ts';
import type {
  ActivityItem,
  AlertRecord,
  Batch,
  Company,
  Medicine,
  NotificationItem,
  QuarantineEntry,
  Sale,
  StockReceipt,
  Supplier,
  SupplierRequest,
  Vendor,
  VendorDatabase,
} from '../types/index.ts';
import { checkBatchAgainstAlerts } from '../utils/batchMatcher.ts';

export const SEED_VERSION = 1;

export function createSeedDatabase(): VendorDatabase {
  const now = new Date();
  const today = todayIso();
  const d = (offset: number) => addDaysIso(now, offset);

  const company: Company = {
    id: 'comp-sahyadri',
    name: 'Sahyadri LifeSciences Pvt. Ltd.',
    licenseNumber: 'MH-PZ-20B-214890',
    headquarters: 'Pune, Maharashtra',
  };

  const vendor: Vendor = {
    id: 'vend-rajesh',
    name: 'Rajesh Kulkarni',
    email: 'vendor@sahyadrilife.demo',
    phone: '+91 98220 44109',
    passwordDemo: 'Demo@1234',
    companyId: company.id,
    companyName: company.name,
    region: 'Pune & Western Maharashtra',
    depotAddress: 'Plot 14, Chakan MIDC Phase II, Pune 410501',
    dlNumber: 'MH-PN-21B-009842',
    gstNumber: '27AADCS1234F1Z5',
    role: 'VENDOR',
  };

  const suppliers: Supplier[] = [
    {
      id: 'sup-deccan',
      name: 'Deccan Medico Distributors',
      contactPerson: 'Suresh Deshmukh',
      phone: '+91 98230 11201',
      email: 'orders@deccanmedico.demo',
      city: 'Pune',
      region: 'Pune & Western Maharashtra',
      dlNumber: 'MH-PN-20B-55101',
      isDemo: true,
    },
    {
      id: 'sup-konkan',
      name: 'Konkan Care Pharma',
      contactPerson: 'Meera Patil',
      phone: '+91 98201 22419',
      email: 'supply@konkancare.demo',
      city: 'Thane',
      region: 'Pune & Western Maharashtra',
      dlNumber: 'MH-TH-20B-66214',
      isDemo: true,
    },
    {
      id: 'sup-sahyadri-hub',
      name: 'Sahyadri Health Hub',
      contactPerson: 'Nikhil Joshi',
      phone: '+91 94222 33980',
      email: 'desk@sahyadrihub.demo',
      city: 'Nashik',
      region: 'Pune & Western Maharashtra',
      dlNumber: 'MH-NS-20B-77402',
      isDemo: true,
    },
    {
      id: 'sup-marathwada',
      name: 'Marathwada Wholesale Meds',
      contactPerson: 'Asha Jadhav',
      phone: '+91 98600 44812',
      email: 'purchase@marathwadameds.demo',
      city: 'Chhatrapati Sambhajinagar',
      region: 'Pune & Western Maharashtra',
      dlNumber: 'MH-AU-20B-88123',
      isDemo: true,
    },
    {
      id: 'sup-solapur',
      name: 'Solapur Generic Depot',
      contactPerson: 'Vikram Pawar',
      phone: '+91 97650 55391',
      email: 'depot@solapurgeneric.demo',
      city: 'Solapur',
      region: 'Pune & Western Maharashtra',
      dlNumber: 'MH-SL-20B-99401',
      isDemo: true,
    },
    {
      id: 'sup-kolhapur',
      name: 'Kolhapur Pharma Link',
      contactPerson: 'Priya Shinde',
      phone: '+91 98900 66215',
      email: 'procurement@kolhapurpharma.demo',
      city: 'Kolhapur',
      region: 'Pune & Western Maharashtra',
      dlNumber: 'MH-KL-20B-10421',
      isDemo: true,
    },
  ];

  const medicines: Medicine[] = [
    {
      id: 'med-pcm500',
      name: 'FeverNil 500',
      composition: 'Paracetamol IP 500 mg',
      manufacturer: company.name,
      dosageForm: 'Tablet',
      packSize: '10 x 15 Tabs',
      gtin: '08901234560016',
    },
    {
      id: 'med-pcm500-alt',
      name: 'ParaQuick 500',
      composition: 'Paracetamol IP 500 mg',
      manufacturer: company.name,
      dosageForm: 'Tablet',
      packSize: '10 x 10 Tabs',
      gtin: '08901234560115',
    },
    {
      id: 'med-panto40',
      name: 'PantoRelief 40',
      composition: 'Pantoprazole Sodium IP 40 mg',
      manufacturer: company.name,
      dosageForm: 'Tablet',
      packSize: '10 x 10 Tabs',
      gtin: '08901234560023',
    },
    {
      id: 'med-panto40-alt',
      name: 'AcidGuard 40',
      composition: 'Pantoprazole Sodium IP 40 mg',
      manufacturer: company.name,
      dosageForm: 'Tablet',
      packSize: '15 x 10 Tabs',
      gtin: '08901234560122',
    },
    {
      id: 'med-amox625',
      name: 'AmoxClav 625',
      composition: 'Amoxicillin 500 mg + Clavulanic Acid 125 mg',
      manufacturer: company.name,
      dosageForm: 'Tablet',
      packSize: '10 x 6 Tabs',
      gtin: '08901234560030',
    },
    {
      id: 'med-amox625-alt',
      name: 'ClavSahy 625',
      composition: 'Amoxicillin 500 mg + Clavulanic Acid 125 mg',
      manufacturer: company.name,
      dosageForm: 'Tablet',
      packSize: '10 x 10 Tabs',
      gtin: '08901234560139',
    },
    {
      id: 'med-azi500',
      name: 'AzithroSahy 500',
      composition: 'Azithromycin IP 500 mg',
      manufacturer: company.name,
      dosageForm: 'Tablet',
      packSize: '10 x 5 Tabs',
      gtin: '08901234560047',
    },
    {
      id: 'med-cet10',
      name: 'AllerFree 10',
      composition: 'Cetirizine Hydrochloride IP 10 mg',
      manufacturer: company.name,
      dosageForm: 'Tablet',
      packSize: '10 x 10 Tabs',
      gtin: '08901234560054',
    },
    {
      id: 'med-met500',
      name: 'MetfoCare 500',
      composition: 'Metformin Hydrochloride IP 500 mg',
      manufacturer: company.name,
      dosageForm: 'Tablet',
      packSize: '10 x 15 Tabs',
      gtin: '08901234560061',
    },
    {
      id: 'med-ibu400',
      name: 'IbuEase 400',
      composition: 'Ibuprofen IP 400 mg',
      manufacturer: company.name,
      dosageForm: 'Tablet',
      packSize: '10 x 10 Tabs',
      gtin: '08901234560078',
    },
    {
      id: 'med-cef200',
      name: 'CefixCore 200',
      composition: 'Cefixime Trihydrate IP 200 mg',
      manufacturer: company.name,
      dosageForm: 'Tablet',
      packSize: '10 x 10 Tabs',
      gtin: '08901234560085',
    },
    {
      id: 'med-cotrim',
      name: 'SulfaTrim DS',
      composition: 'Sulfamethoxazole 800 mg + Trimethoprim 160 mg',
      manufacturer: company.name,
      dosageForm: 'Tablet',
      packSize: '10 x 10 Tabs',
      gtin: '08901234560092',
    },
    {
      id: 'med-asp75',
      name: 'CardioAsp 75',
      composition: 'Aspirin IP 75 mg (Gastro-resistant)',
      manufacturer: company.name,
      dosageForm: 'Tablet',
      packSize: '10 x 14 Tabs',
      gtin: '08901234560108',
    },
    {
      id: 'med-ors',
      name: 'HydraSalt ORS',
      composition: 'Sodium Chloride + Potassium Chloride + Dextrose (WHO Formula)',
      manufacturer: company.name,
      dosageForm: 'Sachet',
      packSize: '25 x 21.8 g',
      gtin: '08901234560146',
    },
  ];

  const medById = Object.fromEntries(medicines.map((m) => [m.id, m]));

  // Seeded CDSCO alerts (DEMO DATA)
  const alerts: AlertRecord[] = [
    {
      id: 'alt-cdsco-001',
      source: 'CDSCO NSQ Monthly Alert (DEMO DATA)',
      alertCode: 'CDSCO-NSQ-2026-1044',
      medicineName: 'AmoxClav 625',
      composition: 'Amoxicillin 500 mg + Clavulanic Acid 125 mg',
      manufacturer: company.name,
      batchNumber: 'AMX-2601Q',
      gtin: medById['med-amox625'].gtin,
      reason: 'Failed dissolution and moisture content test in state laboratory sample (DEMO DATA).',
      category: 'NSQ',
      issuedDate: d(-9),
      importedAt: `${d(-8)}T09:30:00Z`,
      isDemo: true,
    },
    {
      id: 'alt-cdsco-002',
      source: 'CDSCO Spurious Alert (DEMO DATA)',
      alertCode: 'CDSCO-SPU-2026-1089',
      medicineName: 'FeverNil 500',
      composition: 'Paracetamol IP 500 mg',
      manufacturer: company.name,
      batchNumber: 'FVN-2508X',
      gtin: medById['med-pcm500'].gtin,
      reason: 'Suspected counterfeit packaging reported in regional inspection (DEMO DATA).',
      category: 'SPURIOUS',
      issuedDate: d(-4),
      importedAt: `${d(-3)}T11:15:00Z`,
      isDemo: true,
    },
    {
      id: 'alt-cdsco-003',
      source: 'CDSCO NSQ Monthly Alert (DEMO DATA)',
      alertCode: 'CDSCO-NSQ-2026-1102',
      medicineName: 'AzithroSahy 500',
      composition: 'Azithromycin IP 500 mg',
      manufacturer: company.name,
      batchNumber: 'AZT-26O4M', // Letter 'O' intentionally for NEAR MATCH against AZT-2604M
      gtin: medById['med-azi500'].gtin,
      reason: 'Particulate matter observation — verify exact printed batch character O vs 0 (DEMO DATA).',
      category: 'NSQ',
      issuedDate: d(-2),
      importedAt: `${d(-2)}T14:00:00Z`,
      isDemo: true,
    },
    {
      id: 'alt-cdsco-004',
      source: 'State FDA Recall Circular (DEMO DATA)',
      alertCode: 'SFDA-RCL-2026-0317',
      medicineName: 'IbuEase 400',
      composition: 'Ibuprofen IP 400 mg',
      manufacturer: company.name,
      batchNumber: 'IBU-2603K', // 1-char near match to IBU-2603R
      gtin: medById['med-ibu400'].gtin,
      reason: 'Hardness/disintegration failure reported in batch IBU-2603K (DEMO DATA).',
      category: 'RECALL',
      issuedDate: d(-6),
      importedAt: `${d(-5)}T16:20:00Z`,
      isDemo: true,
    },
  ];

  // Raw definitions for 32 batches
  interface RawBatch {
    id: string;
    medId: string;
    batchNumber: string;
    mfgOffset: number;
    expOffset: number;
    recOffset: number;
    qtyRec: number;
    qtySold: number;
    qtyQuar: number;
    notes?: string;
  }

  const rawBatches: RawBatch[] = [
    // Exact CDSCO MATCHES (2)
    { id: 'bat-01', medId: 'med-amox625', batchNumber: 'AMX-2601Q', mfgOffset: -190, expOffset: 240, recOffset: -140, qtyRec: 800, qtySold: 420, qtyQuar: 0, notes: 'Active CDSCO NSQ match — hold immediately' },
    { id: 'bat-02', medId: 'med-pcm500', batchNumber: 'FVN-2508X', mfgOffset: -280, expOffset: 180, recOffset: -210, qtyRec: 1200, qtySold: 700, qtyQuar: 100, notes: 'Partial quarantine logged pending disposal' },

    // NEAR MATCHES (2)
    { id: 'bat-03', medId: 'med-azi500', batchNumber: 'AZT-2604M', mfgOffset: -150, expOffset: 300, recOffset: -110, qtyRec: 600, qtySold: 180, qtyQuar: 0, notes: 'Digit 0 vs letter O near match — check carton print' },
    { id: 'bat-04', medId: 'med-ibu400', batchNumber: 'IBU-2603R', mfgOffset: -165, expOffset: 270, recOffset: -120, qtyRec: 900, qtySold: 250, qtyQuar: 0, notes: '1-character difference from SFDA alert batch IBU-2603K' },

    // EXPIRED (2)
    { id: 'bat-05', medId: 'med-cet10', batchNumber: 'CET-2412A', mfgOffset: -740, expOffset: -14, recOffset: -500, qtyRec: 500, qtySold: 420, qtyQuar: 0 },
    { id: 'bat-06', medId: 'med-ors', batchNumber: 'ORS-2501B', mfgOffset: -700, expOffset: -3, recOffset: -450, qtyRec: 400, qtySold: 310, qtyQuar: 0 },

    // Expiring <= 7 days (2)
    { id: 'bat-07', medId: 'med-pcm500', batchNumber: 'FVN-2502E', mfgOffset: -680, expOffset: 4, recOffset: -400, qtyRec: 600, qtySold: 440, qtyQuar: 0 },
    { id: 'bat-08', medId: 'med-asp75', batchNumber: 'ASP-2503D', mfgOffset: -650, expOffset: 7, recOffset: -360, qtyRec: 350, qtySold: 280, qtyQuar: 0 },

    // Expiring 8..30 days (3)
    { id: 'bat-09', medId: 'med-panto40', batchNumber: 'PNT-2504E', mfgOffset: -620, expOffset: 16, recOffset: -340, qtyRec: 700, qtySold: 390, qtyQuar: 0 },
    { id: 'bat-10', medId: 'med-cef200', batchNumber: 'CEF-2505A', mfgOffset: -610, expOffset: 24, recOffset: -320, qtyRec: 500, qtySold: 210, qtyQuar: 0 },
    { id: 'bat-11', medId: 'med-cotrim', batchNumber: 'SLF-2505B', mfgOffset: -600, expOffset: 29, recOffset: -300, qtyRec: 300, qtySold: 260, qtyQuar: 0 }, // also low stock (40 left)

    // Expiring 31..60 days (3)
    { id: 'bat-12', medId: 'med-met500', batchNumber: 'MTF-2506A', mfgOffset: -580, expOffset: 41, recOffset: -290, qtyRec: 800, qtySold: 460, qtyQuar: 0 },
    { id: 'bat-13', medId: 'med-pcm500-alt', batchNumber: 'PRQ-2506C', mfgOffset: -570, expOffset: 52, recOffset: -275, qtyRec: 650, qtySold: 300, qtyQuar: 0 },
    { id: 'bat-14', medId: 'med-panto40-alt', batchNumber: 'ACG-2507A', mfgOffset: -560, expOffset: 59, recOffset: -260, qtyRec: 500, qtySold: 120, qtyQuar: 0 },

    // Expiring 61..90 days (4)
    { id: 'bat-15', medId: 'med-amox625-alt', batchNumber: 'CVS-2508A', mfgOffset: -520, expOffset: 68, recOffset: -240, qtyRec: 600, qtySold: 150, qtyQuar: 0 },
    { id: 'bat-16', medId: 'med-azi500', batchNumber: 'AZT-2508B', mfgOffset: -500, expOffset: 76, recOffset: -220, qtyRec: 420, qtySold: 385, qtyQuar: 0 }, // low stock (35 left)
    { id: 'bat-17', medId: 'med-ibu400', batchNumber: 'IBU-2509A', mfgOffset: -490, expOffset: 82, recOffset: -200, qtyRec: 750, qtySold: 290, qtyQuar: 0 },
    { id: 'bat-18', medId: 'med-cet10', batchNumber: 'CET-2509B', mfgOffset: -480, expOffset: 89, recOffset: -185, qtyRec: 600, qtySold: 110, qtyQuar: 0 },

    // Healthy shelf life (>90 days) — 14 batches including targets for demo alert import JSON
    { id: 'bat-19', medId: 'med-met500', batchNumber: 'MTF-2607C', mfgOffset: -110, expOffset: 520, recOffset: -65, qtyRec: 1000, qtySold: 340, qtyQuar: 0, notes: 'Target batch in public/demo-cdsco-alert-import.json' },
    { id: 'bat-20', medId: 'med-panto40', batchNumber: 'PNT-2605A', mfgOffset: -130, expOffset: 480, recOffset: -80, qtyRec: 950, qtySold: 280, qtyQuar: 0, notes: 'Target batch in public/demo-cdsco-alert-import.json' },
    { id: 'bat-21', medId: 'med-pcm500', batchNumber: 'FVN-2608A', mfgOffset: -90, expOffset: 590, recOffset: -45, qtyRec: 1500, qtySold: 320, qtyQuar: 0 },
    { id: 'bat-22', medId: 'med-pcm500-alt', batchNumber: 'PRQ-2609B', mfgOffset: -70, expOffset: 610, recOffset: -35, qtyRec: 1100, qtySold: 210, qtyQuar: 0 },
    { id: 'bat-23', medId: 'med-panto40-alt', batchNumber: 'ACG-2609C', mfgOffset: -60, expOffset: 540, recOffset: -28, qtyRec: 850, qtySold: 120, qtyQuar: 0 },
    { id: 'bat-24', medId: 'med-amox625', batchNumber: 'AMX-2610A', mfgOffset: -55, expOffset: 460, recOffset: -22, qtyRec: 700, qtySold: 140, qtyQuar: 0 },
    { id: 'bat-25', medId: 'med-amox625-alt', batchNumber: 'CVS-2610B', mfgOffset: -50, expOffset: 495, recOffset: -20, qtyRec: 650, qtySold: 80, qtyQuar: 0 },
    { id: 'bat-26', medId: 'med-azi500', batchNumber: 'AZT-2611A', mfgOffset: -40, expOffset: 630, recOffset: -18, qtyRec: 580, qtySold: 60, qtyQuar: 0 },
    { id: 'bat-27', medId: 'med-cet10', batchNumber: 'CET-2611B', mfgOffset: -35, expOffset: 650, recOffset: -14, qtyRec: 1000, qtySold: 90, qtyQuar: 0 },
    { id: 'bat-28', medId: 'med-ibu400', batchNumber: 'IBU-2611C', mfgOffset: -30, expOffset: 580, recOffset: -12, qtyRec: 920, qtySold: 150, qtyQuar: 0 },
    { id: 'bat-29', medId: 'med-cef200', batchNumber: 'CEF-2611D', mfgOffset: -28, expOffset: 510, recOffset: -10, qtyRec: 640, qtySold: 75, qtyQuar: 0 },
    { id: 'bat-30', medId: 'med-cotrim', batchNumber: 'SLF-2612A', mfgOffset: -20, expOffset: 600, recOffset: -8, qtyRec: 700, qtySold: 50, qtyQuar: 0 },
    { id: 'bat-31', medId: 'med-asp75', batchNumber: 'ASP-2612B', mfgOffset: -15, expOffset: 690, recOffset: -6, qtyRec: 880, qtySold: 100, qtyQuar: 0 },
    { id: 'bat-32', medId: 'med-ors', batchNumber: 'ORS-2612C', mfgOffset: -10, expOffset: 720, recOffset: -4, qtyRec: 1300, qtySold: 180, qtyQuar: 0 },
  ];

  const batches: Batch[] = rawBatches.map((rb) => {
    const med = medById[rb.medId];
    const check = checkBatchAgainstAlerts(
      {
        batchNumber: rb.batchNumber,
        medicineName: med.name,
        manufacturer: med.manufacturer,
        gtin: med.gtin,
      },
      alerts
    );
    return {
      id: rb.id,
      medicineId: med.id,
      medicineName: med.name,
      composition: med.composition,
      manufacturer: med.manufacturer,
      dosageForm: med.dosageForm,
      packSize: med.packSize,
      batchNumber: rb.batchNumber,
      gtin: med.gtin,
      mfgDate: d(rb.mfgOffset),
      expiryDate: d(rb.expOffset),
      receivedDate: d(rb.recOffset),
      quantityReceived: rb.qtyRec,
      quantitySold: rb.qtySold,
      quantityQuarantined: rb.qtyQuar,
      checkStatus: check.verdict,
      matchedAlertId: check.matchedAlert?.id,
      nearMatchReason: check.nearMatches[0]?.reason,
      lastCheckedAt: `${today}T08:00:00Z`,
      sourceMethod: 'SEED',
      notes: rb.notes,
      isDemo: true,
    };
  });

  const batchById = Object.fromEntries(batches.map((b) => [b.id, b]));
  const supById = Object.fromEntries(suppliers.map((s) => [s.id, s]));

  const stockReceipts: StockReceipt[] = batches.map((b) => ({
    id: `rcp-${b.id}`,
    batchId: b.id,
    medicineId: b.medicineId,
    medicineName: b.medicineName,
    manufacturer: b.manufacturer,
    batchNumber: b.batchNumber,
    quantityReceived: b.quantityReceived,
    receivedDate: b.receivedDate,
    method: 'SEED',
    verdictAtReceipt: b.checkStatus,
    createdAt: `${b.receivedDate}T10:00:00Z`,
  }));

  const makeSale = (
    id: string,
    invoice: string,
    supId: string,
    batId: string,
    qty: number,
    offset: number,
    reqId?: string
  ): Sale => {
    const sup = supById[supId];
    const bat = batchById[batId];
    return {
      id,
      invoiceNumber: invoice,
      supplierId: sup.id,
      supplierName: sup.name,
      batchId: bat.id,
      batchNumber: bat.batchNumber,
      medicineId: bat.medicineId,
      medicineName: bat.medicineName,
      manufacturer: bat.manufacturer,
      quantity: qty,
      saleDate: d(offset),
      requestId: reqId,
      createdAt: `${d(offset)}T12:30:00Z`,
    };
  };

  // Realistic sales history aligned with qtySold of key traceable batches
  const sales: Sale[] = [
    // AMX-2601Q (MATCH) -> 420 sold across 3 suppliers
    makeSale('sale-01', 'INV-2026-401', 'sup-deccan', 'bat-01', 180, -90),
    makeSale('sale-02', 'INV-2026-412', 'sup-konkan', 'bat-01', 140, -72),
    makeSale('sale-03', 'INV-2026-428', 'sup-sahyadri-hub', 'bat-01', 100, -45),

    // FVN-2508X (MATCH) -> 700 sold across 3 suppliers
    makeSale('sale-04', 'INV-2026-388', 'sup-marathwada', 'bat-02', 300, -120),
    makeSale('sale-05', 'INV-2026-399', 'sup-solapur', 'bat-02', 250, -95),
    makeSale('sale-06', 'INV-2026-420', 'sup-kolhapur', 'bat-02', 150, -60),

    // AZT-2604M (NEAR MATCH) -> 180 sold
    makeSale('sale-07', 'INV-2026-441', 'sup-deccan', 'bat-03', 100, -40),
    makeSale('sale-08', 'INV-2026-455', 'sup-kolhapur', 'bat-03', 80, -28),

    // IBU-2603R (NEAR MATCH) -> 250 sold
    makeSale('sale-09', 'INV-2026-446', 'sup-konkan', 'bat-04', 150, -36),
    makeSale('sale-10', 'INV-2026-459', 'sup-solapur', 'bat-04', 100, -24),

    // MTF-2607C (target for demo alert import!) -> 340 sold across 2 suppliers
    makeSale('sale-11', 'INV-2026-468', 'sup-deccan', 'bat-19', 200, -18),
    makeSale('sale-12', 'INV-2026-472', 'sup-marathwada', 'bat-19', 140, -12),

    // PNT-2605A (target for demo alert import!) -> 280 sold across 2 suppliers
    makeSale('sale-13', 'INV-2026-475', 'sup-sahyadri-hub', 'bat-20', 160, -15),
    makeSale('sale-14', 'INV-2026-479', 'sup-kolhapur', 'bat-20', 120, -9),

    // Other healthy batches
    makeSale('sale-15', 'INV-2026-481', 'sup-deccan', 'bat-21', 200, -7),
    makeSale('sale-16', 'INV-2026-482', 'sup-konkan', 'bat-21', 120, -5),
    makeSale('sale-17', 'INV-2026-485', 'sup-sahyadri-hub', 'bat-22', 210, -4, 'req-05'),
    makeSale('sale-18', 'INV-2026-487', 'sup-solapur', 'bat-23', 120, -3, 'req-06'),
    makeSale('sale-19', 'INV-2026-490', 'sup-marathwada', 'bat-24', 140, -2, 'req-07'),
  ];

  // 8 Supplier Requests
  const requests: SupplierRequest[] = [
    {
      id: 'req-01',
      requestCode: 'REQ-2026-101',
      supplierId: 'sup-deccan',
      supplierName: supById['sup-deccan'].name,
      companyId: company.id,
      region: vendor.region,
      medicineId: 'med-pcm500',
      medicineName: medById['med-pcm500'].name,
      composition: medById['med-pcm500'].composition,
      requestedQty: 250,
      fulfilledQty: 0,
      status: 'PENDING',
      urgency: 'URGENT',
      createdAt: `${d(-1)}T09:15:00Z`,
      updatedAt: `${d(-1)}T09:15:00Z`,
      notes: 'Hospital tender replenishment required within 48 hours.',
      linkedSaleIds: [],
      history: [
        { id: 'rh-1', status: 'PENDING', note: 'Request submitted by Deccan Medico Distributors.', timestamp: `${d(-1)}T09:15:00Z`, actor: supById['sup-deccan'].name },
      ],
    },
    {
      id: 'req-02',
      requestCode: 'REQ-2026-102',
      supplierId: 'sup-konkan',
      supplierName: supById['sup-konkan'].name,
      companyId: company.id,
      region: vendor.region,
      medicineId: 'med-panto40',
      medicineName: medById['med-panto40'].name,
      composition: medById['med-panto40'].composition,
      requestedQty: 180,
      fulfilledQty: 0,
      status: 'PENDING',
      urgency: 'NORMAL',
      createdAt: `${d(-1)}T14:40:00Z`,
      updatedAt: `${d(-1)}T14:40:00Z`,
      notes: 'Monthly pharmacy chain restock.',
      linkedSaleIds: [],
      history: [
        { id: 'rh-2', status: 'PENDING', note: 'Request submitted by Konkan Care Pharma.', timestamp: `${d(-1)}T14:40:00Z`, actor: supById['sup-konkan'].name },
      ],
    },
    {
      id: 'req-03',
      requestCode: 'REQ-2026-103',
      supplierId: 'sup-solapur',
      supplierName: supById['sup-solapur'].name,
      companyId: company.id,
      region: vendor.region,
      medicineId: 'med-cet10',
      medicineName: medById['med-cet10'].name,
      composition: medById['med-cet10'].composition,
      requestedQty: 200,
      fulfilledQty: 0,
      status: 'PENDING',
      urgency: 'NORMAL',
      createdAt: `${today}T07:30:00Z`,
      updatedAt: `${today}T07:30:00Z`,
      notes: 'Seasonal demand spike across Solapur retailers.',
      linkedSaleIds: [],
      history: [
        { id: 'rh-3', status: 'PENDING', note: 'Request submitted by Solapur Generic Depot.', timestamp: `${today}T07:30:00Z`, actor: supById['sup-solapur'].name },
      ],
    },
    {
      id: 'req-04',
      requestCode: 'REQ-2026-104',
      supplierId: 'sup-kolhapur',
      supplierName: supById['sup-kolhapur'].name,
      companyId: company.id,
      region: vendor.region,
      medicineId: 'med-azi500',
      medicineName: medById['med-azi500'].name,
      composition: medById['med-azi500'].composition,
      requestedQty: 150,
      fulfilledQty: 0,
      status: 'PENDING',
      urgency: 'URGENT',
      createdAt: `${today}T08:10:00Z`,
      updatedAt: `${today}T08:10:00Z`,
      notes: 'Prefer earliest expiry ≥ 60 days if available.',
      linkedSaleIds: [],
      history: [
        { id: 'rh-4', status: 'PENDING', note: 'Request submitted by Kolhapur Pharma Link.', timestamp: `${today}T08:10:00Z`, actor: supById['sup-kolhapur'].name },
      ],
    },
    {
      id: 'req-05',
      requestCode: 'REQ-2026-098',
      supplierId: 'sup-sahyadri-hub',
      supplierName: supById['sup-sahyadri-hub'].name,
      companyId: company.id,
      region: vendor.region,
      medicineId: 'med-pcm500-alt',
      medicineName: medById['med-pcm500-alt'].name,
      composition: medById['med-pcm500-alt'].composition,
      requestedQty: 210,
      fulfilledQty: 210,
      status: 'ACCEPTED',
      urgency: 'NORMAL',
      createdAt: `${d(-6)}T10:00:00Z`,
      updatedAt: `${d(-4)}T12:30:00Z`,
      vendorReply: 'Dispatched from batch PRQ-2609B via INV-2026-485.',
      linkedSaleIds: ['sale-17'],
      history: [
        { id: 'rh-5a', status: 'PENDING', note: 'Request received.', timestamp: `${d(-6)}T10:00:00Z`, actor: supById['sup-sahyadri-hub'].name },
        { id: 'rh-5b', status: 'ACCEPTED', note: 'Accepted full quantity (210) — INV-2026-485.', timestamp: `${d(-4)}T12:30:00Z`, actor: vendor.name },
      ],
    },
    {
      id: 'req-06',
      requestCode: 'REQ-2026-099',
      supplierId: 'sup-solapur',
      supplierName: supById['sup-solapur'].name,
      companyId: company.id,
      region: vendor.region,
      medicineId: 'med-panto40-alt',
      medicineName: medById['med-panto40-alt'].name,
      composition: medById['med-panto40-alt'].composition,
      requestedQty: 200,
      fulfilledQty: 120,
      status: 'PARTIAL',
      urgency: 'NORMAL',
      createdAt: `${d(-5)}T11:20:00Z`,
      updatedAt: `${d(-3)}T12:30:00Z`,
      vendorReply: '120 units sent now from ACG-2609C; balance next week after receipt.',
      linkedSaleIds: ['sale-18'],
      history: [
        { id: 'rh-6a', status: 'PENDING', note: 'Request received.', timestamp: `${d(-5)}T11:20:00Z`, actor: supById['sup-solapur'].name },
        { id: 'rh-6b', status: 'PARTIAL', note: 'Partially fulfilled 120/200 — INV-2026-487.', timestamp: `${d(-3)}T12:30:00Z`, actor: vendor.name },
      ],
    },
    {
      id: 'req-07',
      requestCode: 'REQ-2026-100',
      supplierId: 'sup-marathwada',
      supplierName: supById['sup-marathwada'].name,
      companyId: company.id,
      region: vendor.region,
      medicineId: 'med-amox625',
      medicineName: medById['med-amox625'].name,
      composition: medById['med-amox625'].composition,
      requestedQty: 140,
      fulfilledQty: 140,
      status: 'ACCEPTED',
      urgency: 'URGENT',
      createdAt: `${d(-3)}T09:00:00Z`,
      updatedAt: `${d(-2)}T12:30:00Z`,
      vendorReply: 'Dispatched strictly from non-listed batch AMX-2610A.',
      linkedSaleIds: ['sale-19'],
      history: [
        { id: 'rh-7a', status: 'PENDING', note: 'Request received.', timestamp: `${d(-3)}T09:00:00Z`, actor: supById['sup-marathwada'].name },
        { id: 'rh-7b', status: 'ACCEPTED', note: 'Fulfilled 140 from batch AMX-2610A — INV-2026-490.', timestamp: `${d(-2)}T12:30:00Z`, actor: vendor.name },
      ],
    },
    {
      id: 'req-08',
      requestCode: 'REQ-2026-095',
      supplierId: 'sup-konkan',
      supplierName: supById['sup-konkan'].name,
      companyId: company.id,
      region: vendor.region,
      medicineId: 'med-ors',
      medicineName: medById['med-ors'].name,
      composition: medById['med-ors'].composition,
      requestedQty: 90,
      fulfilledQty: 0,
      status: 'DECLINED',
      urgency: 'NORMAL',
      createdAt: `${d(-8)}T15:00:00Z`,
      updatedAt: `${d(-7)}T10:15:00Z`,
      vendorReply: 'Old batch ORS-2501B is near expiry; asked supplier to re-request from ORS-2612C.',
      linkedSaleIds: [],
      history: [
        { id: 'rh-8a', status: 'PENDING', note: 'Request received.', timestamp: `${d(-8)}T15:00:00Z`, actor: supById['sup-konkan'].name },
        { id: 'rh-8b', status: 'DECLINED', note: 'Declined — expiring batch excluded from dispatch.', timestamp: `${d(-7)}T10:15:00Z`, actor: vendor.name },
      ],
    },
  ];

  const quarantineLog: QuarantineEntry[] = [
    {
      id: 'q-01',
      batchId: 'bat-02',
      batchNumber: 'FVN-2508X',
      medicineName: medById['med-pcm500'].name,
      manufacturer: company.name,
      quantity: 100,
      reason: 'CDSCO Spurious Alert CDSCO-SPU-2026-1089 (DEMO DATA) — initial physical segregation',
      alertId: 'alt-cdsco-002',
      alertCode: 'CDSCO-SPU-2026-1089',
      quarantinedAt: `${d(-3)}T12:00:00Z`,
      performedBy: vendor.name,
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'notif-01',
      type: 'CDSCO_MATCH',
      title: 'CDSCO MATCH: AmoxClav 625 (AMX-2601Q)',
      message: '380 units remain in stock and 420 units were sold to 3 suppliers. Quarantine and notify immediately.',
      severity: 'danger',
      dedupeKey: 'cdsco-match:alt-cdsco-001:bat-01',
      batchId: 'bat-01',
      alertId: 'alt-cdsco-001',
      read: false,
      createdAt: `${d(-8)}T09:35:00Z`,
      actionPath: '/alerts',
    },
    {
      id: 'notif-02',
      type: 'CDSCO_MATCH',
      title: 'CDSCO MATCH: FeverNil 500 (FVN-2508X)',
      message: '400 units still with vendor (100 quarantined). 700 units dispatched to 3 suppliers.',
      severity: 'danger',
      dedupeKey: 'cdsco-match:alt-cdsco-002:bat-02',
      batchId: 'bat-02',
      alertId: 'alt-cdsco-002',
      read: false,
      createdAt: `${d(-3)}T11:20:00Z`,
      actionPath: '/alerts',
    },
    {
      id: 'notif-03',
      type: 'NEAR_MATCH',
      title: 'NEAR MATCH — Verify label: AZT-2604M',
      message: 'Looks similar to alert batch AZT-26O4M (0 vs O). Never treat as a match until physically verified.',
      severity: 'warning',
      dedupeKey: 'near-match:alt-cdsco-003:bat-03',
      batchId: 'bat-03',
      alertId: 'alt-cdsco-003',
      read: false,
      createdAt: `${d(-2)}T14:05:00Z`,
      actionPath: '/alerts',
    },
    {
      id: 'notif-04',
      type: 'NEW_REQUEST',
      title: 'Urgent request from Deccan Medico Distributors',
      message: 'REQ-2026-101 requests 250 units of FeverNil 500.',
      severity: 'info',
      dedupeKey: 'new-request:req-01',
      requestId: 'req-01',
      read: false,
      createdAt: `${d(-1)}T09:20:00Z`,
      actionPath: '/requests',
    },
    {
      id: 'notif-05',
      type: 'EXPIRED',
      title: 'Expired batch in stock: CET-2412A',
      message: '80 units of AllerFree 10 (CET-2412A) are expired and blocked from sale.',
      severity: 'danger',
      dedupeKey: 'expired:bat-05',
      batchId: 'bat-05',
      read: false,
      createdAt: `${d(-1)}T08:00:00Z`,
      actionPath: '/expiry',
    },
    {
      id: 'notif-06',
      type: 'LOW_STOCK',
      title: 'Low stock: AzithroSahy 500 (AZT-2508B)',
      message: 'Only 35 units remaining (below threshold of 50).',
      severity: 'warning',
      dedupeKey: 'low-stock:bat-16',
      batchId: 'bat-16',
      read: true,
      createdAt: `${d(-2)}T10:00:00Z`,
      actionPath: '/inventory',
    },
  ];

  const activities: ActivityItem[] = [
    {
      id: 'act-1',
      kind: 'REQUEST',
      title: 'New request REQ-2026-104',
      subtitle: 'Kolhapur Pharma Link requested 150 units of AzithroSahy 500',
      timestamp: `${today}T08:10:00Z`,
      path: '/requests',
      severity: 'info',
    },
    {
      id: 'act-2',
      kind: 'SALE',
      title: 'Dispatched INV-2026-490',
      subtitle: '140 units of AmoxClav 625 (AMX-2610A) to Marathwada Wholesale Meds',
      timestamp: `${d(-2)}T12:30:00Z`,
      path: '/sales',
      severity: 'done',
    },
    {
      id: 'act-3',
      kind: 'ALERT',
      title: 'CDSCO alert imported (DEMO DATA)',
      subtitle: 'CDSCO-NSQ-2026-1102 flagged 1 NEAR MATCH: AZT-2604M',
      timestamp: `${d(-2)}T14:00:00Z`,
      path: '/alerts',
      severity: 'warning',
    },
    {
      id: 'act-4',
      kind: 'QUARANTINE',
      title: 'Quarantined 100 units of FVN-2508X',
      subtitle: 'Segregated pending CDSCO-SPU-2026-1089 review',
      timestamp: `${d(-3)}T12:00:00Z`,
      path: '/alerts',
      severity: 'danger',
    },
    {
      id: 'act-5',
      kind: 'RECEIPT',
      title: 'Received ORS-2612C',
      subtitle: '1,300 units of HydraSalt ORS logged into inventory',
      timestamp: `${d(-4)}T10:00:00Z`,
      path: '/inventory',
      severity: 'done',
    },
  ];

  return {
    version: SEED_VERSION,
    company,
    vendor,
    suppliers,
    medicines,
    batches,
    stockReceipts,
    sales,
    requests,
    alerts,
    notifiedSalesByAlert: {
      'alt-cdsco-002': ['sup-marathwada'],
    },
    quarantineLog,
    notifications,
    activities,
    settings: {
      language: 'en',
      expiryThresholds: {
        days90: 90,
        days60: 60,
        days30: 30,
        days7: 7,
      },
      lowStockThreshold: 50,
      browserNotificationsEnabled: false,
    },
    // Protected routes start logged out (demo credentials pre-filled on Login page with 1-click sign-in)
    isAuthenticated: false,
  };
}
