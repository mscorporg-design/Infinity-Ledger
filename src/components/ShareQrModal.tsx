import {
  AlertCircle,
  Camera,
  Check,
  Copy,
  Download,
  ImagePlus,
  QrCode,
  ScanLine,
  Upload,
  X,
} from 'lucide-react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LedgerDocument } from '../types/ledger';
import {
  MAX_QR_BYTES,
  createLedgerQrSnapshot,
  parseLedgerFromQrJson,
} from '../utils/ledgerQr';

interface ShareQrModalProps {
  isOpen: boolean;
  ledger: LedgerDocument;
  onClose: () => void;
  onImportLedger: (imported: LedgerDocument) => void;
}

interface BarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

export function ShareQrModal({
  isOpen,
  ledger,
  onClose,
  onImportLedger,
}: ShareQrModalProps) {
  const [activeTab, setActiveTab] = useState<'share' | 'scan' | 'import'>('share');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  // Camera Scanner state
  const [scannerActive, setScannerActive] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [scannedDoc, setScannedDoc] = useState<LedgerDocument | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileScanRef = useRef<HTMLInputElement | null>(null);

  const snapshot = useMemo(() => createLedgerQrSnapshot(ledger), [ledger]);

  const stopCameraScanner = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setScannerActive(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopCameraScanner();
      return;
    }
    setActiveTab('share');
    setImportError(null);
    setScannerError(null);
    setScannedDoc(null);
    setCopied(false);
    return () => {
      stopCameraScanner();
    };
  }, [isOpen, stopCameraScanner]);

  useEffect(() => {
    if (activeTab !== 'scan') {
      stopCameraScanner();
    }
  }, [activeTab, stopCameraScanner]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    if (!snapshot.fitsInQr) {
      setQrDataUrl('');
      setQrError(
        `This ledger snapshot is ${snapshot.byteLength.toLocaleString('en-US')} bytes, which exceeds the ${MAX_QR_BYTES.toLocaleString('en-US')}-byte QR scan limit.`
      );
      return;
    }

    setQrError(null);
    QRCode.toDataURL(snapshot.json, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 560,
      color: {
        dark: '#1E1520',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl('');
          setQrError('Unable to encode this ledger into a QR code.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, snapshot]);

  const handleDecodedPayload = useCallback(
    (rawPayload: string) => {
      const text = rawPayload.trim();
      if (!text) return false;
      try {
        const doc = parseLedgerFromQrJson(text);
        setScannedDoc(doc);
        setScannerError(null);
        stopCameraScanner();
        return true;
      } catch (err: unknown) {
        setScannerError(
          err instanceof Error
            ? `QR detected, but invalid ledger format: ${err.message}`
            : 'QR code does not contain a valid ledger JSON snapshot.'
        );
        return false;
      }
    },
    [stopCameraScanner]
  );

  const startCameraScanner = async () => {
    setScannerError(null);
    setScannedDoc(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setScannerError(
        'Camera access is unavailable in this browser. Upload a QR code image below or paste the JSON manually.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setScannerActive(true);

      const attachAndLoop = async () => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play().catch(() => {});

        const DetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
          }
        ).BarcodeDetector;
        const detector = DetectorCtor ? new DetectorCtor({ formats: ['qr_code'] }) : null;
        let scanningBusy = false;

        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          const v = videoRef.current;
          if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0 && !scanningBusy) {
            scanningBusy = true;
            try {
              if (detector) {
                const hits = await detector.detect(v).catch(() => []);
                const firstRaw = hits?.[0]?.rawValue;
                if (firstRaw && handleDecodedPayload(firstRaw)) {
                  return;
                }
              }
              const canvas = canvasRef.current;
              if (canvas) {
                const w = Math.min(v.videoWidth, 640);
                const h = Math.round((v.videoHeight / v.videoWidth) * w);
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (ctx) {
                  ctx.drawImage(v, 0, 0, w, h);
                  const imageData = ctx.getImageData(0, 0, w, h);
                  const decoded = jsQR(imageData.data, w, h, {
                    inversionAttempts: 'dontInvert',
                  });
                  if (decoded?.data && handleDecodedPayload(decoded.data)) {
                    return;
                  }
                }
              }
            } finally {
              scanningBusy = false;
            }
          }
          rafRef.current = requestAnimationFrame(() => {
            void tick();
          });
        };

        rafRef.current = requestAnimationFrame(() => {
          void tick();
        });
      };

      requestAnimationFrame(() => {
        void attachAndLoop();
      });
    } catch {
      setScannerError(
        'Camera permission was denied or no camera was detected. You can upload a QR image below instead.'
      );
      stopCameraScanner();
    }
  };

  const handleScanImageFile = async (file: File | undefined) => {
    if (!file) return;
    setScannerError(null);
    setScannedDoc(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('Could not read QR image.'));
        };
        reader.onerror = () => reject(new Error('Failed to read QR image.'));
        reader.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Invalid QR image file.'));
        el.src = dataUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Unable to inspect QR image.');
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, canvas.width, canvas.height);
      if (!decoded?.data) {
        setScannerError('No QR code could be read from that image. Try a clearer photo.');
        return;
      }
      handleDecodedPayload(decoded.data);
    } catch (err: unknown) {
      setScannerError(err instanceof Error ? err.message : 'Unable to scan QR image.');
    }
  };

  if (!isOpen) return null;

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(snapshot.json);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownloadQrPng = () => {
    if (!qrDataUrl) return;
    const safeName =
      ledger.company
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'ledger';
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `${safeName}-qr.png`;
    a.click();
  };

  const handleDownloadJsonFile = () => {
    const safeName =
      ledger.company
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'ledger';
    const blob = new Blob([snapshot.json], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}-snapshot.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = () => {
    try {
      const doc = parseLedgerFromQrJson(importText);
      onImportLedger(doc);
      setImportText('');
      setImportError(null);
      onClose();
    } catch (err: unknown) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'Invalid JSON snapshot. Please paste the scanned QR JSON.'
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-qr-title"
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-[#EAE3DC] bg-white px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[#2E202B] shadow-2xl dark:border-white/15 dark:bg-[#1B1724] dark:text-[#F6F1FA] sm:rounded-[28px] sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#DED4CC] dark:bg-white/20 sm:hidden"
        />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="share-qr-title"
              className="truncate font-display text-lg font-bold tracking-tight"
            >
              Share or Scan Ledger QR
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#7C6D76] dark:text-[#A99CB5]">
              <span className="truncate max-w-[180px] font-medium text-[#2E202B] dark:text-[#ECE5F5]">
                {ledger.company || 'Untitled Account'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {ledger.entries.length} {ledger.entries.length === 1 ? 'entry' : 'entries'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{snapshot.byteLength} bytes</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR share dialog"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#8A7C84] hover:bg-black/5 hover:text-[#2E202B] dark:text-[#A99CB5] dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="QR share mode"
          className="mt-3 grid grid-cols-3 gap-1 rounded-2xl border border-[#EAE3DC] bg-[#FAF7F4] p-1 dark:border-white/10 dark:bg-[#120F18]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'share'}
            onClick={() => setActiveTab('share')}
            className={`min-h-[40px] rounded-xl px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'share'
                ? 'bg-white text-[#2E202B] shadow-xs dark:bg-[#292236] dark:text-white'
                : 'text-[#7C6D76] hover:text-[#2E202B] dark:text-[#A99CB5] dark:hover:text-white'
            }`}
          >
            QR Snapshot
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'scan'}
            onClick={() => setActiveTab('scan')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'scan'
                ? 'bg-white text-[#2E202B] shadow-xs dark:bg-[#292236] dark:text-white'
                : 'text-[#7C6D76] hover:text-[#2E202B] dark:text-[#A99CB5] dark:hover:text-white'
            }`}
          >
            <Camera className="h-3.5 w-3.5 text-[#16a34a]" aria-hidden="true" />
            <span>Scan QR</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'import'}
            onClick={() => setActiveTab('import')}
            className={`min-h-[40px] rounded-xl px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'import'
                ? 'bg-white text-[#2E202B] shadow-xs dark:bg-[#292236] dark:text-white'
                : 'text-[#7C6D76] hover:text-[#2E202B] dark:text-[#A99CB5] dark:hover:text-white'
            }`}
          >
            Paste JSON
          </button>
        </div>

        {activeTab === 'share' && (
          <div className="mt-4 space-y-4">
            {qrDataUrl && !qrError ? (
              <div className="flex flex-col items-center rounded-[22px] border border-[#EAE3DC] bg-[#FAF7F4] p-4 dark:border-white/10 dark:bg-[#120F18]">
                <div className="rounded-2xl bg-white p-3 shadow-xs">
                  <img
                    src={qrDataUrl}
                    alt={`QR code containing JSON snapshot of ${ledger.company || 'ledger'}`}
                    className="h-56 w-56 object-contain sm:h-60 sm:w-60"
                  />
                </div>
                <p className="mt-3 text-center text-xs text-[#6C5E66] dark:text-[#B9ACEB]">
                  Scan with another device&apos;s camera or the Scan QR tab to import this complete ledger snapshot.
                </p>
              </div>
            ) : (
              <div className="rounded-[22px] border border-[#F3BEB6] bg-[#FDF0ED] p-4 text-xs text-[#8E2A1E] dark:border-[#7B3B3E] dark:bg-[#3A1E22] dark:text-[#FBC4BD]">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div className="space-y-1.5">
                    <div className="font-bold">Snapshot Too Large for Single QR</div>
                    <p>{qrError}</p>
                    <p>Use Copy JSON or Save JSON File below to share this ledger cleanly.</p>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-[#EAE3DC] bg-[#FAF7F4] px-4 py-2 text-xs font-semibold text-[#2E202B] transition-colors hover:bg-[#F3ECE6] dark:border-white/12 dark:bg-[#221C2D] dark:text-[#F6F1FA] dark:hover:bg-[#2B2338] cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-[#157F54] dark:text-[#6EE7B7]" aria-hidden="true" />
                    <span>Copied JSON</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>

              {qrDataUrl && !qrError ? (
                <button
                  type="button"
                  onClick={handleDownloadQrPng}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#16a34a] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#15803d] cursor-pointer"
                >
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  <span>Save QR PNG</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDownloadJsonFile}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#16a34a] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#15803d] cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Save JSON File</span>
                </button>
              )}
            </div>
          </div>
        )}

        {activeTab === 'scan' && (
          <div className="mt-4 space-y-3">
            <canvas ref={canvasRef} className="hidden" />

            {scannerActive ? (
              <div className="relative overflow-hidden rounded-2xl border border-[#16a34a]/50 bg-black">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="h-64 w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-44 w-44 rounded-2xl border-2 border-[#22c55e] shadow-[0_0_0_999px_rgba(0,0,0,0.38)]" />
                </div>
                <div className="absolute bottom-2.5 left-0 right-0 flex justify-center">
                  <button
                    type="button"
                    onClick={stopCameraScanner}
                    className="rounded-xl bg-black/75 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-black cursor-pointer"
                  >
                    Stop Camera
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-[#FAF7F4] p-5 text-center dark:border-white/15 dark:bg-[#120F18]">
                <ScanLine className="h-10 w-10 text-[#16a34a]" aria-hidden="true" />
                <div className="mt-2 font-display text-sm font-bold">
                  Scan Shared Ledger QR Code
                </div>
                <p className="mt-1 text-xs text-[#6C5E66] dark:text-[#A99CB5]">
                  Point your device camera at another user&apos;s Ledger QR code or upload a QR screenshot.
                </p>

                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void startCameraScanner()}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#16a34a] px-4 text-xs font-bold text-white hover:bg-[#15803d] cursor-pointer"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Open Camera Scanner</span>
                  </button>

                  <input
                    ref={fileScanRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleScanImageFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileScanRef.current?.click()}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#EAE3DC] bg-white px-3.5 text-xs font-semibold text-[#2E202B] hover:bg-slate-50 dark:border-white/15 dark:bg-[#221C2D] dark:text-white cursor-pointer"
                  >
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    <span>Scan QR Image</span>
                  </button>
                </div>
              </div>
            )}

            {scannerError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#F3BEB6] bg-[#FDF0ED] px-3 py-2 text-xs font-medium text-[#8E2A1E] dark:border-[#7B3B3E] dark:bg-[#3A1E22] dark:text-[#FBC4BD]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{scannerError}</span>
              </div>
            )}

            {scannedDoc && (
              <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/40">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>QR Snapshot Ready to Import</span>
                </div>
                <div className="mt-1.5 text-xs text-slate-700 dark:text-slate-200">
                  <strong>{scannedDoc.company}</strong> · {scannedDoc.entries.length}{' '}
                  {scannedDoc.entries.length === 1 ? 'entry' : 'entries'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onImportLedger(scannedDoc);
                    setScannedDoc(null);
                    onClose();
                  }}
                  className="mt-3 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#16a34a] px-4 text-xs font-bold text-white hover:bg-[#15803d] cursor-pointer"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>Import Ledger into Workspace</span>
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'import' && (
          <div className="mt-4 space-y-3">
            <label
              htmlFor="qr-import-json"
              className="block text-xs font-semibold text-[#6C5E66] dark:text-[#C4B8CF]"
            >
              Paste JSON scanned from another device&apos;s QR code:
            </label>
            <textarea
              id="qr-import-json"
              rows={6}
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                setImportError(null);
              }}
              placeholder='{"v":1,"ledger":{"company":"...","entries":[...]}}'
              className="w-full rounded-2xl border border-[#E7DFD8] bg-[#FAF7F4] p-3 font-mono text-xs text-[#2E202B] focus:border-[#16a34a] focus:bg-white focus:outline-none dark:border-white/12 dark:bg-[#120F18] dark:text-[#F6F1FA]"
            />

            {importError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-[#F3BEB6] bg-[#FDF0ED] px-3 py-2 text-xs font-medium text-[#8E2A1E] dark:border-[#7B3B3E] dark:bg-[#3A1E22] dark:text-[#FBC4BD]"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{importError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleImportSubmit}
              disabled={importText.trim() === ''}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[#16a34a] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#15803d] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Import Ledger into Workspace</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
