import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrowserMultiFormatReader } from '@zxing/browser';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Edit3,
  FileImage,
  Loader2,
  QrCode,
  ScanLine,
  ShieldAlert,
} from 'lucide-react';
import { useVendor } from '../context/VendorContext.tsx';
import { useI18n } from '../i18n/index.ts';
import type { Batch, BatchCheckResult, FieldConfidence } from '../types/index.ts';
import { parseFlexibleDate, todayIso } from '../utils/dateParser.ts';
import { parseGs1Code } from '../utils/gs1Parser.ts';
import { extractFieldsFromOcrText } from '../utils/ocrParser.ts';
import { vendorService, VendorServiceError } from '../services/vendorService.ts';
import {
  ErrorBanner,
  PageHeader,
  ReadAloudButton,
  VerdictBadge,
} from '../components/ui/index.tsx';

type InputMode = 'camera' | 'photo' | 'manual';

interface DraftForm {
  medicineId: string;
  medicineName: string;
  composition: string;
  manufacturer: string;
  dosageForm: string;
  packSize: string;
  batchNumber: string;
  gtin: string;
  mfgDateText: string;
  expiryDateText: string;
  receivedDate: string;
  quantityReceived: string;
  notes: string;
}

interface ConfidenceMap {
  medicineName: FieldConfidence;
  manufacturer: FieldConfidence;
  batchNumber: FieldConfidence;
  mfgDate: FieldConfidence;
  expiryDate: FieldConfidence;
  gtin: FieldConfidence;
}

const DEFAULT_CONFIDENCE: ConfidenceMap = {
  medicineName: 'high',
  manufacturer: 'high',
  batchNumber: 'high',
  mfgDate: 'high',
  expiryDate: 'high',
  gtin: 'high',
};

export const ScanAddStockPage: React.FC = () => {
  const { db, receiveStock, pushToast } = useVendor();
  const { t } = useI18n();

  const [mode, setMode] = useState<InputMode>('camera');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [processingLabel, setProcessingLabel] = useState('');
  const [rawScanText, setRawScanText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confidence, setConfidence] = useState<ConfidenceMap>(DEFAULT_CONFIDENCE);
  const [confidenceAlert, setConfidenceAlert] = useState(false);
  const [lastMethod, setLastMethod] = useState<'SCAN' | 'PHOTO' | 'MANUAL'>('MANUAL');
  const [previewResult, setPreviewResult] = useState<BatchCheckResult | null>(null);
  const [savedOutcome, setSavedOutcome] = useState<{
    batch: Batch;
    checkResult: BatchCheckResult;
    merged: boolean;
  } | null>(null);

  const [form, setForm] = useState<DraftForm>({
    medicineId: '',
    medicineName: '',
    composition: '',
    manufacturer: db.company.name,
    dosageForm: 'Tablet',
    packSize: '10 x 10 Tabs',
    batchNumber: '',
    gtin: '',
    mfgDateText: '',
    expiryDateText: '',
    receivedDate: todayIso(),
    quantityReceived: '100',
    notes: '',
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    try {
      controlsRef.current?.stop();
    } catch {
      // ignore
    }
    controlsRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const applyGs1OrBarcode = (rawText: string, method: 'SCAN' | 'PHOTO') => {
    const parsed = parseGs1Code(rawText);
    setRawScanText(rawText);
    setLastMethod(method);

    const matchedMed = parsed.gtin
      ? db.medicines.find((m) => m.gtin && m.gtin.replace(/\D/g, '') === parsed.gtin?.replace(/\D/g, ''))
      : undefined;

    setForm((prev) => ({
      ...prev,
      medicineId: matchedMed?.id ?? prev.medicineId,
      medicineName: matchedMed?.name ?? prev.medicineName,
      composition: matchedMed?.composition ?? prev.composition,
      manufacturer: matchedMed?.manufacturer ?? (prev.manufacturer || db.company.name),
      dosageForm: matchedMed?.dosageForm ?? prev.dosageForm,
      packSize: matchedMed?.packSize ?? prev.packSize,
      gtin: parsed.gtin ?? prev.gtin,
      batchNumber: parsed.batchNumber ?? prev.batchNumber,
      mfgDateText: parsed.mfgDate ?? prev.mfgDateText,
      expiryDateText: parsed.expiryDate ?? prev.expiryDateText,
    }));

    const nextConf: ConfidenceMap = {
      medicineName: matchedMed ? 'high' : 'low',
      manufacturer: matchedMed ? 'high' : 'medium',
      batchNumber: parsed.batchNumber ? 'high' : 'low',
      mfgDate: parsed.mfgDate ? 'high' : 'low',
      expiryDate: parsed.expiryDate ? 'high' : 'low',
      gtin: parsed.gtin ? 'high' : 'low',
    };
    setConfidence(nextConf);
    setConfidenceAlert(Object.values(nextConf).some((c) => c === 'low'));
    setPreviewResult(null);
    pushToast('info', parsed.isGs1 ? 'GS1/QR code decoded — please review highlighted fields.' : 'Barcode read — please complete remaining fields.');
  };

  const runOcrOnSource = async (imageSource: string | File | HTMLCanvasElement, method: 'SCAN' | 'PHOTO') => {
    setProcessing(true);
    setProcessingLabel('Running Tesseract.js OCR on printed text...');
    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng');
      const {
        data: { text },
      } = await worker.recognize(imageSource);
      await worker.terminate();

      setRawScanText((prev) => (prev ? `${prev}\n---\n${text}` : text));
      setLastMethod(method);

      const ocr = extractFieldsFromOcrText(text);
      setForm((prev) => ({
        ...prev,
        batchNumber: ocr.batchNumber || prev.batchNumber,
        mfgDateText: ocr.mfgDate || prev.mfgDateText,
        expiryDateText: ocr.expiryDate || prev.expiryDateText,
      }));
      setConfidence((prev) => ({
        ...prev,
        batchNumber: ocr.batchNumber ? ocr.confidence.batchNumber : 'low',
        mfgDate: ocr.mfgDate ? ocr.confidence.mfgDate : 'low',
        expiryDate: ocr.expiryDate ? ocr.confidence.expiryDate : 'low',
        medicineName: prev.medicineName ? prev.medicineName : 'low',
      }));
      setConfidenceAlert(true);
      pushToast('info', 'OCR completed — verify amber-highlighted fields against the physical pack.');
    } catch (err) {
      console.error(err);
      pushToast('error', 'OCR failed on this image. Please type the printed values manually.');
    } finally {
      setProcessing(false);
      setProcessingLabel('');
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    setSavedOutcome(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(t.scan.cameraDenied);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);

      const reader = new BrowserMultiFormatReader();
      controlsRef.current = await reader.decodeFromVideoElement(
        videoRef.current!,
        (result, _error, controls) => {
          if (result) {
            const text = result.getText();
            controls.stop();
            stopCamera();
            applyGs1OrBarcode(text, 'SCAN');
          }
        }
      );
    } catch {
      stopCamera();
      setCameraError(t.scan.cameraDenied);
    }
  };

  const captureFrameForOcr = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Try ZXing decode on still frame first
    try {
      const reader = new BrowserMultiFormatReader();
      const result = await reader.decodeFromCanvas(canvas);
      if (result) {
        applyGs1OrBarcode(result.getText(), 'SCAN');
        stopCamera();
        return;
      }
    } catch {
      // No barcode found in frame — fall through to Tesseract OCR
    }
    stopCamera();
    await runOcrOnSource(canvas, 'SCAN');
  };

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setSavedOutcome(null);
    setProcessing(true);
    setProcessingLabel('Checking image for barcode / QR code with ZXing...');

    const objectUrl = URL.createObjectURL(file);
    let foundCode = false;

    try {
      const reader = new BrowserMultiFormatReader();
      const result = await reader.decodeFromImageUrl(objectUrl);
      if (result && result.getText()) {
        foundCode = true;
        applyGs1OrBarcode(result.getText(), 'PHOTO');
      }
    } catch {
      // No barcode/QR detected — fall back to Tesseract OCR
    }

    if (!foundCode) {
      await runOcrOnSource(file, 'PHOTO');
    } else {
      setProcessing(false);
      setProcessingLabel('');
    }
    URL.revokeObjectURL(objectUrl);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleMedicinePreset = (medId: string) => {
    const med = db.medicines.find((m) => m.id === medId);
    if (!med) {
      setForm((prev) => ({ ...prev, medicineId: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      medicineId: med.id,
      medicineName: med.name,
      composition: med.composition,
      manufacturer: med.manufacturer,
      dosageForm: med.dosageForm,
      packSize: med.packSize,
      gtin: med.gtin ?? prev.gtin,
    }));
    setConfidence((prev) => ({ ...prev, medicineName: 'high', manufacturer: 'high' }));
  };

  const loadSampleGs1 = () => {
    const sample = '(01)08901234560016(17)271031(10)FVN-2612S(11)260115';
    applyGs1OrBarcode(sample, 'SCAN');
  };

  const handleCheckOnly = () => {
    setFormError(null);
    if (!form.batchNumber.trim()) {
      setFormError('Enter a batch number to check against the alert database.');
      return;
    }
    const check = vendorService.checkBatchDraft(db, {
      batchNumber: form.batchNumber,
      medicineName: form.medicineName,
      manufacturer: form.manufacturer,
      gtin: form.gtin,
    });
    setPreviewResult(check);
  };

  const handleConfirmSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedExp = parseFlexibleDate(form.expiryDateText, 'expiry');
    const parsedMfg = form.mfgDateText ? parseFlexibleDate(form.mfgDateText, 'mfg') : todayIso();

    if (!parsedExp) {
      setFormError('Enter a valid expiry date (e.g., MM/YYYY, MMM YY, DD/MM/YYYY, or YYYY-MM-DD).');
      return;
    }
    if (form.mfgDateText && !parsedMfg) {
      setFormError('Enter a valid manufacture date (e.g., MM/YYYY, MMM YY, DD/MM/YYYY, or YYYY-MM-DD).');
      return;
    }

    const qty = Number(form.quantityReceived);
    try {
      const res = receiveStock({
        medicineId: form.medicineId || undefined,
        medicineName: form.medicineName,
        composition: form.composition,
        manufacturer: form.manufacturer,
        dosageForm: form.dosageForm,
        packSize: form.packSize,
        batchNumber: form.batchNumber,
        gtin: form.gtin || undefined,
        mfgDate: parsedMfg ?? todayIso(),
        expiryDate: parsedExp,
        receivedDate: form.receivedDate || todayIso(),
        quantityReceived: qty,
        method: lastMethod,
        rawScanText: rawScanText || undefined,
        notes: form.notes,
      });
      setSavedOutcome({ batch: res.batch, checkResult: res.checkResult, merged: res.merged });
      setPreviewResult(res.checkResult);
      setConfidenceAlert(false);
      pushToast(
        res.checkResult.verdict === 'MATCH'
          ? 'error'
          : res.checkResult.verdict === 'NEAR MATCH'
            ? 'warning'
            : 'success',
        `Saved ${res.batch.batchNumber} (${res.checkResult.verdict}).`
      );
    } catch (err) {
      setFormError(err instanceof VendorServiceError ? err.message : 'Could not save batch.');
    }
  };

  const resetForAnother = () => {
    setSavedOutcome(null);
    setPreviewResult(null);
    setRawScanText('');
    setFormError(null);
    setConfidence(DEFAULT_CONFIDENCE);
    setConfidenceAlert(false);
    setLastMethod('MANUAL');
    setForm({
      medicineId: '',
      medicineName: '',
      composition: '',
      manufacturer: db.company.name,
      dosageForm: 'Tablet',
      packSize: '10 x 10 Tabs',
      batchNumber: '',
      gtin: '',
      mfgDateText: '',
      expiryDateText: '',
      receivedDate: todayIso(),
      quantityReceived: '100',
      notes: '',
    });
  };

  const fieldCls = (conf: FieldConfidence) =>
    confidenceAlert && conf === 'low'
      ? 'border-amber-400 bg-amber-50/70 focus:border-amber-600 focus:bg-white'
      : 'border-slate-200 bg-slate-50 focus:border-[#0F766E] focus:bg-white';

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.scan.title}
        subtitle={t.scan.subtitle}
        actions={
          <button
            type="button"
            onClick={loadSampleGs1}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
          >
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.scan.sampleGs1}</span>
          </button>
        }
      />

      {/* Mode Switcher */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
        {[
          { id: 'camera' as const, label: t.scan.cameraTab, icon: Camera },
          { id: 'photo' as const, label: t.scan.photoTab, icon: FileImage },
          { id: 'manual' as const, label: t.scan.manualTab, icon: Edit3 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id !== 'camera') stopCamera();
                setMode(tab.id);
                if (tab.id === 'manual') setLastMethod('MANUAL');
              }}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-semibold leading-tight transition sm:flex-row sm:gap-1.5 sm:px-2 sm:py-2.5 sm:text-sm ${
                active
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="text-center">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scanner / Upload Panel */}
      {mode === 'camera' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          {cameraError && (
            <div className="mb-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <CameraOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{cameraError}</span>
            </div>
          )}

          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
            <video
              ref={videoRef}
              className={`mx-auto max-h-72 w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
              playsInline
              muted
            />
            {!cameraActive && (
              <div className="flex flex-col items-center justify-center gap-2 bg-slate-50 px-4 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-[#0F766E]">
                  <ScanLine className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="max-w-md text-xs text-slate-600">{t.scan.cameraHint}</p>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D5F59]"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>{t.scan.startCamera}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('manual')}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-4 w-4" aria-hidden="true" />
                    <span>{t.scan.manualTab}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {cameraActive && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={captureFrameForOcr}
                className="inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <ScanLine className="h-4 w-4" aria-hidden="true" />
                <span>{t.scan.captureOcr}</span>
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <CameraOff className="h-4 w-4" aria-hidden="true" />
                <span>{t.scan.stopCamera}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {mode === 'photo' && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center shadow-xs">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#3B82F6]">
            <FileImage className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-sm font-bold text-slate-900">{t.scan.uploadLabel}</h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">{t.scan.uploadHint}</p>
          <div className="mt-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
              id="pack-photo-upload"
            />
            <label
              htmlFor="pack-photo-upload"
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0D5F59]"
            >
              <FileImage className="h-4 w-4" aria-hidden="true" />
              <span>{t.scan.uploadLabel}</span>
            </label>
          </div>
        </div>
      )}

      {processing && (
        <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-900">
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
          <span>{processingLabel || t.scan.scanning}</span>
        </div>
      )}

      {/* Always-visible Editable Confirmation Form */}
      <form
        onSubmit={handleConfirmSave}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">{t.scan.formTitle}</h2>
            <p className="text-xs text-slate-500">
              Supports date formats: <code className="rounded bg-slate-100 px-1">MM/YYYY</code>,{' '}
              <code className="rounded bg-slate-100 px-1">MMM YY</code>,{' '}
              <code className="rounded bg-slate-100 px-1">DD/MM/YYYY</code>,{' '}
              <code className="rounded bg-slate-100 px-1">YYYY-MM-DD</code>.
            </p>
          </div>
          <select
            value={form.medicineId}
            onChange={(e) => handleMedicinePreset(e.target.value)}
            aria-label="Pick existing medicine"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="">Quick-fill existing medicine...</option>
            {db.medicines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.composition})
              </option>
            ))}
          </select>
        </div>

        {confidenceAlert && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>{t.scan.lowConfidenceWarn}</span>
          </div>
        )}

        {formError && (
          <div className="mb-4">
            <ErrorBanner message={formError} onDismiss={() => setFormError(null)} />
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="scan-med-name">
              {t.common.medicine} *
            </label>
            <input
              id="scan-med-name"
              type="text"
              required
              value={form.medicineName}
              onChange={(e) => {
                setForm({ ...form, medicineName: e.target.value, medicineId: '' });
                setConfidence((c) => ({ ...c, medicineName: 'high' }));
              }}
              placeholder="e.g. FeverNil 500"
              className={`w-full rounded-xl border px-3 py-2 text-sm text-slate-900 focus:outline-none ${fieldCls(confidence.medicineName)}`}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="scan-comp">
              {t.common.composition}
            </label>
            <input
              id="scan-comp"
              type="text"
              value={form.composition}
              onChange={(e) => setForm({ ...form, composition: e.target.value })}
              placeholder="e.g. Paracetamol IP 500 mg"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="scan-mfg-name">
              {t.common.manufacturer} *
            </label>
            <input
              id="scan-mfg-name"
              type="text"
              required
              value={form.manufacturer}
              onChange={(e) => {
                setForm({ ...form, manufacturer: e.target.value });
                setConfidence((c) => ({ ...c, manufacturer: 'high' }));
              }}
              className={`w-full rounded-xl border px-3 py-2 text-sm text-slate-900 focus:outline-none ${fieldCls(confidence.manufacturer)}`}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="scan-batch">
              {t.common.batch} *
            </label>
            <input
              id="scan-batch"
              type="text"
              required
              value={form.batchNumber}
              onChange={(e) => {
                setForm({ ...form, batchNumber: e.target.value.toUpperCase() });
                setConfidence((c) => ({ ...c, batchNumber: 'high' }));
                setPreviewResult(null);
              }}
              placeholder="e.g. FVN-2612S"
              className={`w-full rounded-xl border px-3 py-2 font-mono text-sm font-bold uppercase text-slate-900 focus:outline-none ${fieldCls(confidence.batchNumber)}`}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="scan-mfg-date">
              {t.common.mfgDate}
            </label>
            <input
              id="scan-mfg-date"
              type="text"
              value={form.mfgDateText}
              onChange={(e) => {
                setForm({ ...form, mfgDateText: e.target.value });
                setConfidence((c) => ({ ...c, mfgDate: 'high' }));
              }}
              placeholder="MM/YYYY or MMM YY or DD/MM/YYYY"
              className={`w-full rounded-xl border px-3 py-2 text-sm text-slate-900 focus:outline-none ${fieldCls(confidence.mfgDate)}`}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="scan-exp-date">
              {t.common.expiry} *
            </label>
            <input
              id="scan-exp-date"
              type="text"
              required
              value={form.expiryDateText}
              onChange={(e) => {
                setForm({ ...form, expiryDateText: e.target.value });
                setConfidence((c) => ({ ...c, expiryDate: 'high' }));
              }}
              placeholder="MM/YYYY or MMM YY or DD/MM/YYYY"
              className={`w-full rounded-xl border px-3 py-2 text-sm text-slate-900 focus:outline-none ${fieldCls(confidence.expiryDate)}`}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="scan-qty">
              {t.common.quantity} ({t.common.received}) *
            </label>
            <input
              id="scan-qty"
              type="number"
              min={1}
              required
              value={form.quantityReceived}
              onChange={(e) => setForm({ ...form, quantityReceived: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="scan-rec-date">
              {t.common.receivedDate}
            </label>
            <input
              id="scan-rec-date"
              type="date"
              value={form.receivedDate}
              onChange={(e) => setForm({ ...form, receivedDate: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="scan-gtin">
              GTIN / Product code
            </label>
            <input
              id="scan-gtin"
              type="text"
              value={form.gtin}
              onChange={(e) => {
                setForm({ ...form, gtin: e.target.value });
                setConfidence((c) => ({ ...c, gtin: 'high' }));
              }}
              placeholder="08901234560016"
              className={`w-full rounded-xl border px-3 py-2 font-mono text-sm text-slate-900 focus:outline-none ${fieldCls(confidence.gtin)}`}
            />
          </div>
        </div>

        {rawScanText && (
          <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <summary className="cursor-pointer font-semibold text-slate-700">Raw scan / OCR text</summary>
            <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-[11px] text-slate-600">
              {rawScanText}
            </pre>
          </details>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCheckOnly}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 sm:text-sm"
          >
            <ShieldAlert className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
            <span>{t.scan.checkOnly}</span>
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0D5F59] sm:text-sm"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{t.scan.confirmSave}</span>
          </button>
        </div>
      </form>

      {/* Verdict & Next Step Card */}
      {previewResult && (
        <div
          className={`rounded-2xl border p-5 shadow-xs ${
            previewResult.verdict === 'MATCH'
              ? 'border-red-300 bg-red-50'
              : previewResult.verdict === 'NEAR MATCH'
                ? 'border-amber-300 bg-amber-50'
                : 'border-slate-300 bg-white'
          }`}
          role="region"
          aria-label={t.scan.verdictTitle}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-bold text-slate-900">{t.scan.verdictTitle}</h2>
              <VerdictBadge verdict={previewResult.verdict} />
            </div>
            <ReadAloudButton
              text={`${t.scan.verdictTitle}: ${previewResult.verdict}. ${
                previewResult.verdict === 'NOT LISTED'
                  ? t.notListedDisclaimer
                  : previewResult.summaryMessage
              } ${t.scan.nextStepLabel}: ${previewResult.nextStep}`}
            />
          </div>

          <p className="mt-3 text-sm font-semibold text-slate-900">
            {previewResult.verdict === 'NOT LISTED'
              ? t.notListedDisclaimer
              : previewResult.summaryMessage}
          </p>

          {previewResult.nearMatches.length > 0 && (
            <ul className="mt-3 space-y-1.5 rounded-xl border border-amber-200 bg-white/80 p-3 text-xs text-slate-800">
              {previewResult.nearMatches.map((nm) => (
                <li key={nm.alert.id}>
                  <span className="font-mono font-bold text-amber-900">{nm.alert.batchNumber}</span> —{' '}
                  {nm.alert.medicineName} ({nm.alert.alertCode}): {nm.reason}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 rounded-xl border border-slate-200/80 bg-white/80 p-3 text-xs text-slate-700">
            <strong className="text-slate-900">{t.scan.nextStepLabel}:</strong> {previewResult.nextStep}
          </div>

          {savedOutcome && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                {savedOutcome.merged ? 'Merged into existing batch' : 'Batch saved to inventory'}:{' '}
                {savedOutcome.batch.batchNumber}
              </span>
              <Link
                to={`/inventory?search=${encodeURIComponent(savedOutcome.batch.batchNumber)}`}
                className="rounded-xl bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0D5F59]"
              >
                {t.scan.goInventory}
              </Link>
              <button
                type="button"
                onClick={resetForAnother}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.scan.addAnother}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
