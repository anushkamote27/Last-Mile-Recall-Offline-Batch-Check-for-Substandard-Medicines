# Medicine Verification System — Vendor Portal

> **FH-2 · Last-Mile Recall (Hackathon Build)**  
> This repository contains the **Vendor Portal** only. Teammates building **Shopkeeper**, **Customer**, and **Supplier** portals can share `src/types/index.ts` and swap `src/services/storage.ts` with a live API without changing any Vendor screens.

> **Important:** All seeded batches, suppliers, requests, alerts, and allergy flags are labeled **`DEMO DATA`**.

---

## Quick Start

```bash
npm install
npm run dev          # Starts http://localhost:5173
npm run build        # Type-checks (tsc -b) + builds production bundle
npm run test:logic   # Runs core matcher, GS1, OCR, date, and recall-flow tests
```

### Demo Vendor Login
- **Email:** `vendor@sahyadrilife.demo`
- **Password:** `Demo@1234`
- **Company:** Sahyadri LifeSciences Pvt. Ltd.
- **Region:** Pune & Western Maharashtra

---

## Core Rules (Enforced in Code & UI)

1. **Batch check verdicts are strictly one of three values:** `MATCH`, `NEAR MATCH`, or `NOT LISTED`.
2. **Never display "safe", "genuine", or "approved"** for a `NOT LISTED` batch. Exact displayed disclaimer:
   > *"Not found in the available alert database. This does not confirm the medicine is safe."*
3. **Strict batch matching (`src/utils/batchMatcher.ts`):**
   - A batch is identified by normalized `medicine + manufacturer + batchNumber` (or matching `GTIN`).
   - `NEAR MATCH` (e.g., `O` vs `0`, `I`/`1`/`L`, Levenshtein distance ≤ 2, substring overlap, or exact batch number with mismatched medicine/manufacturer) is **never** treated as a `MATCH`.
4. **No AI-invented medical facts:** Ingredient/allergy flags come strictly from `src/data/allergyFlags.ts` (sourced DEMO DATA file with source name, ref, URL, and date). Same-composition alternatives come only from inventory and are marked *"Confirm with a pharmacist or doctor"*.
5. **Stock formula:** `stockLeft = quantityReceived - quantitySold - quantityQuarantined`.
6. **Hard sale blocks (`src/services/vendorService.ts`):** Selling a `MATCH` batch, an expired batch, or more than `stockLeft` is blocked in both the UI and the service layer.

---

## Data Model (`src/types/index.ts`)

| Entity | Key Fields |
| --- | --- |
| `Company` | `id`, `name`, `licenseNumber`, `headquarters` |
| `Vendor` | `id`, `name`, `email`, `phone`, `companyId`, `region`, `depotAddress`, `dlNumber`, `gstNumber`, `role: 'VENDOR'` |
| `Supplier` | `id`, `name`, `contactPerson`, `phone`, `email`, `city`, `region`, `dlNumber` |
| `Medicine` | `id`, `name`, `composition`, `manufacturer`, `dosageForm`, `packSize`, `gtin?` |
| `Batch` | `id`, `medicineId`, `medicineName`, `composition`, `manufacturer`, `batchNumber`, `gtin?`, `mfgDate`, `expiryDate`, `receivedDate`, `quantityReceived`, `quantitySold`, `quantityQuarantined`, `checkStatus` (`MATCH` \| `NEAR MATCH` \| `NOT LISTED`), `matchedAlertId?`, `nearMatchReason?` |
| `StockReceipt` | `id`, `batchId`, `quantityReceived`, `receivedDate`, `method` (`SCAN` \| `PHOTO` \| `MANUAL` \| `SEED`), `rawScanText?`, `verdictAtReceipt` |
| `Sale` | `id`, `invoiceNumber`, `supplierId`, `batchId`, `batchNumber`, `quantity`, `saleDate`, `requestId?` |
| `SupplierRequest` | `id`, `requestCode`, `supplierId`, `companyId`, `region`, `medicineId`, `requestedQty`, `fulfilledQty`, `status` (`PENDING` \| `ACCEPTED` \| `PARTIAL` \| `DECLINED`), `linkedSaleIds`, `history[]` |
| `AlertRecord` | `id`, `source`, `alertCode`, `medicineName`, `composition`, `manufacturer`, `batchNumber`, `gtin?`, `reason`, `category` (`NSQ` \| `SPURIOUS` \| `RECALL` \| `ADVISORY`), `issuedDate` |
| `QuarantineEntry` | `id`, `batchId`, `batchNumber`, `quantity`, `reason`, `alertId?`, `alertCode?`, `quarantinedAt`, `performedBy` |
| `NotificationItem` | `id`, `type`, `title`, `message`, `severity`, `dedupeKey`, `batchId?`, `requestId?`, `alertId?`, `read`, `createdAt` |

---

## Expected REST API Contract (For Backend Integration)

Replace `src/services/storage.ts` + persistence inside `src/services/vendorService.ts` with these endpoints:

| Method & Endpoint | Purpose |
| --- | --- |
| `POST /api/auth/vendor/login` | Authenticate vendor; returns session token + `Vendor` profile |
| `POST /api/auth/logout` | End session |
| `GET /api/vendor/dashboard` | KPI summary counts + recent activity |
| `GET /api/vendor/batches` | List batches (supports `?search=&filter=&sort=`) |
| `POST /api/vendor/batches/check` | Pure strict check against alert DB (`MATCH` / `NEAR MATCH` / `NOT LISTED`) |
| `POST /api/vendor/receipts` | Record stock receipt (scan/photo/manual) & upsert batch |
| `GET /api/vendor/sales` | List recorded sales |
| `POST /api/vendor/sales` | Record sale (backend enforces blocks: `MATCH`, expired, > `stockLeft`) |
| `GET /api/vendor/trace?batch=...` | Full receipt, sale, supplier, quarantine, and stock-left trace |
| `GET /api/vendor/requests` | Supplier requests scoped to vendor's `companyId` + `region` |
| `POST /api/vendor/requests/:id/fulfill` | FEFO batch allocation -> creates linked `Sale` records + updates status |
| `POST /api/vendor/requests/:id/decline` | Decline request with reason |
| `POST /api/vendor/requests/:id/reply` | Append reply to request history |
| `GET /api/vendor/alerts` | Alert database entries |
| `POST /api/vendor/alerts/import` | Import regulatory JSON alert list & re-check all stock + sales |
| `GET /api/vendor/alerts/matches` | Current `MATCH` / `NEAR MATCH` batches with affected suppliers |
| `POST /api/vendor/batches/:id/quarantine` | Move vendor stock to quarantine & append `QuarantineEntry` |
| `POST /api/vendor/alerts/:alertId/notify-suppliers` | Queue recall notice to affected suppliers for a batch |
| `GET /api/vendor/expiry` | Batches grouped by editable `90/60/30/7` day thresholds |
| `GET /api/vendor/notifications` | Notifications list (deduped by `dedupeKey`) |
| `PATCH /api/vendor/notifications/:id/read` | Mark notification read |
| `PATCH /api/vendor/settings` | Update language, expiry thresholds, low-stock threshold |

---

## Testing Recall Flow With Sample File

A sample JSON import file is included at [`public/demo-cdsco-alert-import.json`](public/demo-cdsco-alert-import.json). It flags two existing seeded batches (`MTF-2607C` and `PNT-2605A`) that already have past sales to multiple demo suppliers.

---

## What Is Real vs. What Is Mocked

| Capability | Status | Details |
| --- | --- | --- |
| React UI, routing, protected routes, responsive 380px layout | **Real** | Built with React 18, TypeScript, Tailwind CSS v4, React Router |
| Barcode / QR / GS1 camera & photo decoding | **Real** | `@zxing/browser` + custom GS1 parser (`src/utils/gs1Parser.ts`) |
| Printed text OCR from camera capture / photo upload | **Real** | `tesseract.js` + field extractor (`src/utils/ocrParser.ts`) |
| Flexible date parsing (`MM/YYYY`, `MMM YY`, `DD/MM/YYYY`, GS1 `YYMMDD`) | **Real** | `src/utils/dateParser.ts` |
| Strict `MATCH` / `NEAR MATCH` / `NOT LISTED` matching engine | **Real** | `src/utils/batchMatcher.ts` (Levenshtein + confusable-char detection) |
| Stock math, FEFO batch sorting, sale hard blocks, batch trace | **Real** | `src/services/vendorService.ts` |
| JSON alert list import & automatic re-check of stock + past sales | **Real** | Client-side parsing and matching engine |
| Expiry grouping with editable thresholds (`90/60/30/7`) | **Real** | Live computation relative to current date |
| English / Hindi / Marathi UI translations | **Real** | `src/i18n/{en,hi,mr}.ts` with Noto Sans Devanagari font |
| Read aloud button (with missing-voice detection) | **Real** | Browser Web Speech API (`src/utils/speech.ts`) |
| Browser notifications (when user grants permission) | **Real** | Browser Notification API with deduplication |
| CSV exports (sales, requests, quarantine log) | **Real** | UTF-8 BOM CSV download (`src/utils/csv.ts`) |
| Authentication & backend persistence | **Mocked** | Local `localStorage` DB + demo password (`Demo@1234`) |
| Seeded batches, suppliers, requests, CDSCO alerts | **Mocked** | Clearly labeled **`DEMO DATA`** (`src/data/seed.ts`) |
| "Notify suppliers" SMS/email dispatch | **Mocked** | Logs notification & marks supplier notified locally (no real SMS/email sent) |
| Allergy/ingredient flags reference file | **Mocked** | Curated sourced demo JSON subset (`src/data/allergyFlags.ts`) |
| Live CDSCO feed sync | **Mocked** | Uses manual/sample JSON import (`public/demo-cdsco-alert-import.json`) |
