import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  PackageSearch,
  ScanLine,
  Search,
  Sparkles,
  UploadCloud,
  VideoOff,
  X,
} from 'lucide-react';
import {
  extractVisualSearchKeyword,
  filterAndSortListings,
  formatInr,
  getCompartmentMeta,
} from '../../marketplace/logic';
import {
  CompartmentId,
  Coordinates,
  MaterialListing,
  ScanMaterialResult,
} from '../../marketplace/types';

interface CameraSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  listings: MaterialListing[];
  buyerLocation: Coordinates;
  onApplySearch: (keyword: string, compartment: CompartmentId | 'all') => void;
  onListScannedMaterial: (scan: ScanMaterialResult) => void;
}

const QUICK_SAMPLE_SCANS: Array<{
  label: string;
  imageUrl: string;
  note: string;
}> = [
  {
    label: 'Cement & Bricks',
    imageUrl: '/src/assets/images/mat_cement_bags_1796623643802.jpg',
    note: 'OPC 53 Portland cement bags',
  },
  {
    label: 'Steel Rebar',
    imageUrl: '/src/assets/images/mat_steel_rebar_1796623644635.jpg',
    note: '12mm ribbed TMT steel rebar',
  },
  {
    label: 'Porcelain Tiles',
    imageUrl: '/src/assets/images/mat_ceramic_tiles_1796623645333.jpg',
    note: 'Matte architectural porcelain floor tiles',
  },
];

async function compressImageElement(
  source: HTMLImageElement,
  maxDim = 640
): Promise<{ base64: string; mimeType: string }> {
  const scale = Math.min(
    1,
    maxDim / Math.max(source.naturalWidth || maxDim, source.naturalHeight || maxDim)
  );
  const width = Math.max(1, Math.round((source.naturalWidth || maxDim) * scale));
  const height = Math.max(1, Math.round((source.naturalHeight || maxDim) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(source, 0, 0, width, height);
    return {
      base64: canvas.toDataURL('image/jpeg', 0.78),
      mimeType: 'image/jpeg',
    };
  }
  return { base64: '', mimeType: 'image/jpeg' };
}

async function compressDataUrl(
  dataUrl: string,
  fallbackMime = 'image/jpeg'
): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      void compressImageElement(img).then((compressed) => {
        resolve(compressed.base64 ? compressed : { base64: dataUrl, mimeType: fallbackMime });
      });
    };
    img.onerror = () => resolve({ base64: dataUrl, mimeType: fallbackMime });
    img.src = dataUrl;
  });
}

async function imageUrlToBase64(url: string): Promise<{ base64: string; mimeType: string }> {
  const res = await fetch(url);
  const blob = await res.blob();
  const mimeType = blob.type || 'image/jpeg';
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read sample image.'));
    reader.readAsDataURL(blob);
  });
  return compressDataUrl(rawDataUrl, mimeType);
}

export const CameraSearchModal: React.FC<CameraSearchModalProps> = ({
  isOpen,
  onClose,
  listings,
  buyerLocation,
  onApplySearch,
  onListScannedMaterial,
}) => {
  const [sourceTab, setSourceTab] = useState<'camera' | 'upload'>('upload');
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanMaterialResult | null>(null);
  const [searchKeyword, setSearchKeyword] = useState<string>('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Live camera unavailable in this browser. Upload a photo or pick a sample below.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch {
      setCameraError(
        'Camera access was blocked or no webcam was found. Upload a material photo or use a quick sample below.'
      );
      setCameraActive(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      stopCamera();
    };
  }, [isOpen, onClose, stopCamera]);

  useEffect(() => {
    if (isOpen && sourceTab === 'camera') {
      void startCamera();
    } else {
      stopCamera();
    }
  }, [isOpen, sourceTab, startCamera, stopCamera]);

  const runVisualSearch = async (base64: string, mimeType: string, note = '') => {
    setScanning(true);
    setScanError(null);
    setScanResult(null);
    try {
      const res = await fetch('/api/scan-material', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          note,
        }),
      });
      const payload = (await res.json()) as ScanMaterialResult & { error?: string };
      if (!res.ok) {
        throw new Error(payload.error || 'Visual material search failed.');
      }
      setScanResult(payload);
      setSearchKeyword(extractVisualSearchKeyword(payload.materialName));
    } catch (err: unknown) {
      setScanError(err instanceof Error ? err.message : 'Unable to identify material.');
    } finally {
      setScanning(false);
    }
  };

  const handleCaptureCameraFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    setPreviewUrl(dataUrl);
    stopCamera();
    void runVisualSearch(dataUrl, 'image/jpeg');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result ?? '');
      if (!dataUrl) return;
      setPreviewUrl(dataUrl);
      void compressDataUrl(dataUrl, file.type || 'image/jpeg').then(({ base64, mimeType }) =>
        runVisualSearch(base64, mimeType)
      );
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePickSample = async (sample: (typeof QUICK_SAMPLE_SCANS)[number]) => {
    setPreviewUrl(sample.imageUrl);
    setScanning(true);
    setScanError(null);
    setScanResult(null);
    try {
      const { base64, mimeType } = await imageUrlToBase64(sample.imageUrl);
      await runVisualSearch(base64, mimeType, sample.note);
    } catch (err: unknown) {
      setScanning(false);
      setScanError(err instanceof Error ? err.message : 'Unable to scan sample image.');
    }
  };

  const keywordMatches = useMemo(() => {
    if (!scanResult) return [];
    return filterAndSortListings(listings, {
      compartment: 'all',
      searchQuery: searchKeyword,
      buyerLocation,
      maxRadiusKm: null,
      sortMode: 'nearest',
    });
  }, [listings, buyerLocation, scanResult, searchKeyword]);

  const compartmentMatches = useMemo(() => {
    if (!scanResult) return [];
    return filterAndSortListings(listings, {
      compartment: scanResult.compartment,
      searchQuery: '',
      buyerLocation,
      maxRadiusKm: null,
      sortMode: 'nearest',
    });
  }, [listings, buyerLocation, scanResult]);

  if (!isOpen) return null;

  const compMeta = scanResult ? getCompartmentMeta(scanResult.compartment) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-search-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0d1b28]/65 p-4 backdrop-blur-xs"
    >
      <div className="my-auto w-full max-w-xl rounded-2xl border border-[#e2e8ed] bg-white p-6 text-[#172536] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#edf1f4] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eaf5f0] text-[#1b9b72]">
              <Camera className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[10px] font-bold tracking-[0.14em] text-[#a17d45] uppercase">
                SAVER VISUAL SEARCH
              </p>
              <h2
                id="camera-search-title"
                className="font-display text-lg font-extrabold text-[#16283a]"
              >
                Scan material to search nearby stock
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera search modal"
            className="rounded-full bg-[#f2f5f6] p-2 text-[#65717b] hover:bg-slate-200 hover:text-[#172536]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-4 flex gap-2" role="tablist" aria-label="Image source mode">
          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === 'upload'}
            onClick={() => setSourceTab('upload')}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
              sourceTab === 'upload'
                ? 'border-[#cfe7dc] bg-[#eaf5f0] text-[#18845f]'
                : 'border-[#e4e9ec] bg-white text-[#596877] hover:bg-slate-50'
            }`}
          >
            <UploadCloud className="h-4 w-4" aria-hidden="true" />
            <span>Upload / Sample Photo</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sourceTab === 'camera'}
            onClick={() => setSourceTab('camera')}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
              sourceTab === 'camera'
                ? 'border-[#cfe7dc] bg-[#eaf5f0] text-[#18845f]'
                : 'border-[#e4e9ec] bg-white text-[#596877] hover:bg-slate-50'
            }`}
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Live Camera</span>
          </button>
        </div>

        {/* Camera or Upload Frame */}
        <div className="mt-4">
          {sourceTab === 'camera' ? (
            <div className="relative overflow-hidden rounded-xl border border-[#dce4e8] bg-[#101d2b]">
              {cameraError ? (
                <div className="flex flex-col items-center justify-center px-6 py-10 text-center text-white">
                  <VideoOff className="h-7 w-7 text-[#d9b875]" aria-hidden="true" />
                  <p className="mt-2.5 text-xs font-semibold text-slate-200">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => setSourceTab('upload')}
                    className="mt-3 rounded-md bg-[#d9b875] px-3.5 py-2 text-xs font-bold text-[#142333] hover:bg-[#e7c88a]"
                  >
                    Switch to Photo Upload
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-56 w-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-5 rounded-lg border border-[#d9b875]/75"
                  >
                    <div className="absolute top-1/2 right-0 left-0 h-px bg-[#69c49b] shadow-[0_0_10px_#69c49b]" />
                  </div>
                  <div className="flex items-center justify-between bg-[#14283a] px-4 py-2.5 text-xs text-white">
                    <span className="text-[11px] text-slate-300">
                      Point at cement, bricks, steel, pipes, or tiles
                    </span>
                    <button
                      type="button"
                      disabled={!cameraActive || scanning}
                      onClick={handleCaptureCameraFrame}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#1b9b72] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#16845f] disabled:opacity-50"
                    >
                      <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Capture &amp; Search</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#cbd9d2] bg-[#f7faf8] p-5 text-center">
              {previewUrl ? (
                <div className="flex flex-col items-center gap-3 sm:flex-row sm:text-left">
                  <img
                    src={previewUrl}
                    alt="Scanned construction material preview"
                    className="h-24 w-28 shrink-0 rounded-lg border border-[#dce4e7] object-cover"
                  />
                  <div className="flex-1 space-y-2">
                    <p className="text-xs font-bold text-[#16283a]">
                      {scanning
                        ? 'Analyzing material with Gemini Vision...'
                        : 'Photo ready for search'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-md border border-[#d7e6de] bg-white px-3 py-1.5 text-xs font-semibold text-[#18845f] hover:bg-emerald-50"
                      >
                        Choose Another Photo
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <UploadCloud className="mx-auto h-7 w-7 text-[#1b9b72]" aria-hidden="true" />
                  <p className="text-xs font-bold text-[#283b4d]">
                    Upload a photo to auto-fill the search bar
                  </p>
                  <p className="text-[11px] text-[#7a8793]">
                    Supports JPG, PNG, WebP — identifies the material and finds matching local lots.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#14283a] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e3a54]"
                  >
                    <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Select Material Image</span>
                  </button>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileUpload}
                className="sr-only"
                aria-label="Upload construction material photo for search"
              />
            </div>
          )}
        </div>

        {/* Instant Sample Material Chips */}
        <div className="mt-3.5">
          <p className="text-[10px] font-bold tracking-[0.12em] text-[#8d99a4] uppercase">
            Quick test scan samples
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_SAMPLE_SCANS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                disabled={scanning}
                onClick={() => void handlePickSample(sample)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#e4e9ec] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#39495a] transition-colors hover:border-[#1b9b72] hover:bg-[#eaf5f0] hover:text-[#18845f] disabled:opacity-60"
              >
                <Sparkles className="h-3 w-3 text-[#d5ad67]" aria-hidden="true" />
                <span>{sample.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Scan Error */}
        {scanError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
          >
            {scanError}
          </div>
        )}

        {/* AI Result -> Search Bar Match Box */}
        {scanResult && compMeta && (
          <div className="mt-4 rounded-xl border border-[#cfe7dc] bg-[#eaf5f0] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#14684b]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1b9b72]" aria-hidden="true" />
                <span>Detected: {scanResult.materialName}</span>
              </div>
              <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold text-[#18845f]">
                {compMeta.label}
              </span>
            </div>

            <p className="mt-1.5 text-[11px] text-[#456157] tabular-nums">
              Market ref ~{formatInr(scanResult.currentMarketPrice)}/{scanResult.unit} · Surplus est.
              ~{formatInr(scanResult.recommendedResalePrice)}/{scanResult.unit}
            </p>

            <div className="mt-3">
              <label
                htmlFor="visual-search-keyword"
                className="block text-[10px] font-bold tracking-wider text-[#265445] uppercase"
              >
                Search bar keyword
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id="visual-search-keyword"
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  className="flex-1 rounded-md border border-[#cbe2d6] bg-white px-3 py-1.5 text-xs font-semibold text-[#172536] focus:border-[#1b9b72] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    onApplySearch(searchKeyword.trim(), 'all');
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#14283a] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#1f3b56] whitespace-nowrap"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Search ({keywordMatches.length})</span>
                </button>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#d4e8dc] pt-2.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  onApplySearch('', scanResult.compartment);
                  onClose();
                }}
                className="inline-flex items-center gap-1 font-bold text-[#14684b] hover:underline"
              >
                <PackageSearch className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Browse all {compMeta.label} ({compartmentMatches.length} lots)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onListScannedMaterial(scanResult);
                  onClose();
                }}
                className="font-semibold text-[#5a756a] hover:text-[#14283a] hover:underline"
              >
                Selling this instead? &rarr;
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
