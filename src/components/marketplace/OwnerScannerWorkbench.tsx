import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Compass,
  Image as ImageIcon,
  Layers,
  MapPin,
  Plus,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  COMPARTMENTS,
  calculatePricingMetrics,
  formatInr,
  getCompartmentMeta,
  getRecommendedPriceForCondition,
  roundCurrency,
} from '../../marketplace/logic';
import {
  CompartmentId,
  ConditionGrade,
  Coordinates,
  MaterialListing,
  PublicUserProfile,
  ScanMaterialResult,
} from '../../marketplace/types';

interface OwnerScannerWorkbenchProps {
  ownerCoords: Coordinates | null;
  onUpdateOwnerCoords: (coords: Coordinates) => void;
  onRequestMapPick: () => void;
  onDeployed: (listing: MaterialListing) => void;
  currentUser: PublicUserProfile | null;
  authToken: string | null;
}

function extractMimeFromDataUrl(dataUrl: string): string {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
  return match?.[1] || 'image/jpeg';
}

async function compressDataUrl(dataUrl: string): Promise<{ base64: string; mimeType: string }> {
  const fallbackMime = extractMimeFromDataUrl(dataUrl);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: { base64: string; mimeType: string }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = window.setTimeout(
      () => finish({ base64: dataUrl, mimeType: fallbackMime }),
      3000
    );

    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 640;
        const width = img.naturalWidth || 640;
        const height = img.naturalHeight || 480;
        const scale = Math.min(1, maxDim / Math.max(width, height));
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, targetW, targetH);
          finish({ base64: canvas.toDataURL('image/jpeg', 0.78), mimeType: 'image/jpeg' });
          return;
        }
      } catch {
        // Fall back to original data URL if canvas export fails
      }
      finish({ base64: dataUrl, mimeType: fallbackMime });
    };
    img.onerror = () => finish({ base64: dataUrl, mimeType: fallbackMime });
    img.src = dataUrl;
  });
}

export const OwnerScannerWorkbench: React.FC<OwnerScannerWorkbenchProps> = ({
  ownerCoords,
  onUpdateOwnerCoords,
  onRequestMapPick,
  onDeployed,
  currentUser,
  authToken,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const extraPhotoInputRef = useRef<HTMLInputElement>(null);

  const [scanNote, setScanNote] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [uploadedBase64, setUploadedBase64] = useState<string>('');
  const [uploadedMimeType, setUploadedMimeType] = useState<string>('image/jpeg');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [aiMarketPriceRange, setAiMarketPriceRange] = useState<{
    min: number;
    max: number;
  } | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [compartment, setCompartment] = useState<CompartmentId | ''>('');
  const [conditionGrade, setConditionGrade] = useState<ConditionGrade | ''>('');
  const [quantity, setQuantity] = useState<string>('');
  const [unit, setUnit] = useState<string>('');
  const [marketPrice, setMarketPrice] = useState<string>('');
  const [sellingPrice, setSellingPrice] = useState<string>('');
  const [weightKgPerUnit, setWeightKgPerUnit] = useState<string>('');
  const [co2KgPerUnit, setCo2KgPerUnit] = useState<string>('');
  const [allowPartialPickup, setAllowPartialPickup] = useState<boolean>(false);
  const [clearanceMode, setClearanceMode] = useState<boolean>(false);
  const [invoiceVerified, setInvoiceVerified] = useState<boolean>(false);

  const [siteName, setSiteName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [address, setAddress] = useState('');
  const [pickupWindow, setPickupWindow] = useState('');

  const [deploying, setDeploying] = useState(false);
  const [deployFeedback, setDeployFeedback] = useState<string | null>(null);
  const [deployError, setDeployError] = useState<string | null>(null);
  const [routedHighlight, setRoutedHighlight] = useState<CompartmentId | null>(null);

  const numericMarketPrice = Number(marketPrice) || 0;
  const numericSellingPrice = sellingPrice.trim() === '' ? 0 : Math.max(0, Number(sellingPrice) || 0);
  const numericQuantity = Number(quantity) || 0;
  const hasMarketPrice = numericMarketPrice > 0;
  const hasSellingPrice = sellingPrice.trim() !== '' && Number.isFinite(Number(sellingPrice));

  const effectivePreviewPrice = clearanceMode
    ? roundCurrency(numericSellingPrice * 0.9)
    : numericSellingPrice;
  const pricing = calculatePricingMetrics(
    hasMarketPrice ? numericMarketPrice : 0,
    effectivePreviewPrice,
    numericQuantity
  );
  const recommendedRange =
    hasMarketPrice && conditionGrade
      ? getRecommendedPriceForCondition(numericMarketPrice, conditionGrade)
      : null;

  const runAiScan = async (
    base64: string,
    mimeType: string,
    noteText: string,
    displayPreview?: string
  ) => {
    setScanning(true);
    setScanError(null);
    setScanStatus('Analyzing material photo and market selling price range with AI...');
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 60_000);
    try {
      const response = await fetch('/api/scan-material', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          note: noteText,
        }),
        signal: controller.signal,
      });

      const rawText = await response.text();
      let payload: (ScanMaterialResult & { error?: string }) | null = null;
      try {
        payload = JSON.parse(rawText) as ScanMaterialResult & { error?: string };
      } catch {
        payload = null;
      }

      if (!response.ok || !payload) {
        throw new Error(
          payload?.error ||
            (response.ok
              ? 'Unexpected response from AI scanner.'
              : `Material scan failed (HTTP ${response.status}).`)
        );
      }

      setTitle(payload.materialName);
      setCompartment(payload.compartment);
      setRoutedHighlight(payload.compartment);
      setConditionGrade(payload.conditionGrade);
      setQuantity(String(payload.detectedQuantity));
      setUnit(payload.unit);
      setMarketPrice(String(payload.currentMarketPrice));
      setSellingPrice(String(payload.recommendedResalePrice));
      setWeightKgPerUnit(String(payload.weightKgPerUnit));
      setCo2KgPerUnit(String(payload.co2KgPerUnit));
      setAiMarketPriceRange({
        min: payload.marketPriceMin ?? Math.round(payload.currentMarketPrice * 0.85),
        max: payload.marketPriceMax ?? Math.round(payload.currentMarketPrice * 1.15),
      });
      if (displayPreview) {
        setPreviewUrl(displayPreview);
        setGalleryImages((prev) =>
          [displayPreview, ...prev.filter((u) => u !== displayPreview)].slice(0, 5)
        );
      }

      const compMeta = getCompartmentMeta(payload.compartment);
      setScanStatus(
        `AI analyzed & routed to "${compMeta.label}" compartment. ${payload.confidenceNote}`
      );
    } catch (err: unknown) {
      setScanStatus(null);
      if (err instanceof DOMException && err.name === 'AbortError') {
        setScanError('AI analysis timed out. Please click "Analyze Price" to retry.');
      } else {
        setScanError(
          err instanceof Error
            ? err.message
            : 'Unable to scan product right now.'
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setScanning(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 5);
    e.target.value = '';
    if (files.length === 0) return;

    files.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const dataUrl = String(reader.result ?? '');
        if (!dataUrl) return;
        setGalleryImages((prev) =>
          idx === 0
            ? [dataUrl, ...prev.filter((u) => u !== dataUrl)].slice(0, 5)
            : Array.from(new Set([...prev, dataUrl])).slice(0, 5)
        );
        if (idx === 0) {
          setPreviewUrl(dataUrl);
          const compressed = await compressDataUrl(dataUrl);
          setUploadedBase64(compressed.base64);
          setUploadedMimeType(compressed.mimeType);
          void runAiScan(compressed.base64, compressed.mimeType, scanNote, dataUrl);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAddGalleryPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 5);
    e.target.value = '';
    if (files.length === 0) return;

    const shouldAutoAnalyze = !uploadedBase64;
    files.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const dataUrl = String(reader.result ?? '');
        if (!dataUrl) return;
        setGalleryImages((prev) => Array.from(new Set([...prev, dataUrl])).slice(0, 5));
        setPreviewUrl((prev) => prev || dataUrl);
        if (shouldAutoAnalyze && idx === 0) {
          const compressed = await compressDataUrl(dataUrl);
          setUploadedBase64(compressed.base64);
          setUploadedMimeType(compressed.mimeType);
          void runAiScan(compressed.base64, compressed.mimeType, scanNote, dataUrl);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setDeployError('Browser GPS unavailable. Use "Pick on Live Map" instead.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 100000) / 100000;
        const lng = Math.round(pos.coords.longitude * 100000) / 100000;
        onUpdateOwnerCoords({ lat, lng });
        setAddress(`Live GPS Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        setDeployError(null);
      },
      () => {
        setDeployError('GPS permission denied. Click "Pick on Live Map" to set site coordinates.');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const resetFormFields = () => {
    setScanNote('');
    setPreviewUrl('');
    setGalleryImages([]);
    setUploadedBase64('');
    setAiMarketPriceRange(null);
    setScanStatus(null);
    setScanError(null);
    setTitle('');
    setDescription('');
    setCompartment('');
    setConditionGrade('');
    setQuantity('');
    setUnit('');
    setMarketPrice('');
    setSellingPrice('');
    setWeightKgPerUnit('');
    setCo2KgPerUnit('');
    setAllowPartialPickup(false);
    setClearanceMode(false);
    setInvoiceVerified(false);
    setSiteName('');
    setOwnerName('');
    setAddress('');
    setPickupWindow('');
    setRoutedHighlight(null);
  };

  const handleDeploy = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeployError(null);
    setDeployFeedback(null);

    if (!title.trim()) {
      setDeployError('Enter a material name before deploying.');
      return;
    }
    if (!compartment) {
      setDeployError('Select a destination compartment before deploying.');
      return;
    }
    if (!conditionGrade) {
      setDeployError('Select the material condition before deploying.');
      return;
    }
    if (!Number.isFinite(numericQuantity) || numericQuantity <= 0) {
      setDeployError('Quantity must be at least 1.');
      return;
    }
    if (!Number.isFinite(numericMarketPrice) || numericMarketPrice <= 0) {
      setDeployError('Enter a valid current market price greater than zero.');
      return;
    }
    if (!hasSellingPrice || numericSellingPrice < 0) {
      setDeployError('Enter a valid selling price.');
      return;
    }
    if (!ownerCoords) {
      setDeployError('Pin your site location using "Use My Live GPS" or "Pick on Live Map" before deploying.');
      return;
    }

    setDeploying(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const primaryImage = previewUrl || galleryImages[0] || getCompartmentMeta(compartment).imageUrl;
      const imagesToSend =
        galleryImages.length > 0
          ? Array.from(new Set([primaryImage, ...galleryImages])).slice(0, 5)
          : [primaryImage];

      const response = await fetch('/api/listings', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          compartment,
          conditionGrade,
          quantityAvailable: numericQuantity,
          unit: unit.trim() || 'units',
          marketPricePerUnit: numericMarketPrice,
          sellingPricePerUnit: numericSellingPrice,
          allowPartialPickup,
          clearanceMode,
          clearanceDiscountPercent: 10,
          invoiceVerified,
          siteName: siteName.trim() || currentUser?.siteName || 'Completed Residence',
          ownerName: ownerName.trim() || currentUser?.name || 'Site Owner',
          address: address.trim(),
          lat: ownerCoords.lat,
          lng: ownerCoords.lng,
          pickupWindow: pickupWindow.trim(),
          imageUrl: primaryImage,
          images: imagesToSend,
          weightKgPerUnit: Number(weightKgPerUnit) > 0 ? Number(weightKgPerUnit) : 18,
          co2KgPerUnit: Number(co2KgPerUnit) > 0 ? Number(co2KgPerUnit) : 15,
        }),
      });

      const payload = (await response.json()) as {
        listing?: MaterialListing;
        error?: string;
      };
      if (!response.ok || !payload.listing) {
        throw new Error(payload.error || 'Failed to deploy surplus lot.');
      }

      onDeployed(payload.listing);
      resetFormFields();
      setDeployFeedback(
        `Deployed "${payload.listing.title}" into ${getCompartmentMeta(payload.listing.compartment).label} with live map pin.`
      );
    } catch (err: unknown) {
      setDeployError(
        err instanceof Error ? err.message : 'Unable to deploy listing.'
      );
    } finally {
      setDeploying(false);
    }
  };

  return (
    <section
      id="scanner"
      aria-label="Owner material scanner and deployment workbench"
      className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7"
    >
      <div className="flex flex-col gap-2 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#15803d]">
            Seller Workbench
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Scan Leftover Product &amp; List Near You
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Upload a photo to auto-match its compartment, set a fair resale price, and pin your site for local pickup.
          </p>
        </div>
      </div>

      <form onSubmit={handleDeploy} className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* LEFT COLUMN: AI Product Scanner + Visual Compartment Router */}
        <div className="space-y-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                1. Scan Surplus Material
              </h3>
              <span className="text-xs font-medium text-[#15803d]">Auto-Compartment AI</span>
            </div>

            <div className="mt-3 flex items-center gap-4">
              <div className="relative flex h-24 w-32 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Material preview for scanning"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-slate-400">
                    <ImageIcon className="h-5 w-5" aria-hidden="true" />
                    <span className="text-[10px] font-medium">No photo</span>
                  </div>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  capture="environment"
                  onChange={handleFileChange}
                  className="sr-only"
                  id="material-scan-file"
                />
                <input
                  ref={extraPhotoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleAddGalleryPhotos}
                  className="sr-only"
                  id="material-extra-photos"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={scanning}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#15803d] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{scanning ? 'Analyzing...' : 'Upload / Snap Photo'}</span>
                </button>
                <div className="flex gap-2">
                  <label htmlFor="scan-note-input" className="sr-only">
                    Optional material scan note
                  </label>
                  <input
                    id="scan-note-input"
                    type="text"
                    value={scanNote}
                    onChange={(e) => setScanNote(e.target.value)}
                    placeholder="Optional note (e.g. 12 steel rods)"
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void runAiScan(uploadedBase64, uploadedMimeType, scanNote)
                    }
                    disabled={scanning || (!uploadedBase64 && !scanNote.trim())}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="h-3 w-3 text-[#15803d]" aria-hidden="true" />
                    <span>Analyze Price</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Multi-Image Product Gallery Strip */}
            <div className="mt-3 border-t border-slate-200 pt-3">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Product Photos ({galleryImages.length}/5)</span>
                {galleryImages.length < 5 && (
                  <button
                    type="button"
                    onClick={() => extraPhotoInputRef.current?.click()}
                    className="inline-flex items-center gap-1 font-semibold text-[#15803d] hover:text-[#166534]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>Add Photo</span>
                  </button>
                )}
              </div>
              {galleryImages.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {galleryImages.map((imgUrl, idx) => {
                    const isPrimary = imgUrl === previewUrl;
                    return (
                      <div
                        key={`${imgUrl.slice(0, 40)}-${idx}`}
                        className={`relative h-12 w-16 overflow-hidden rounded border ${
                          isPrimary ? 'border-[#15803d] ring-1 ring-[#15803d]' : 'border-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setPreviewUrl(imgUrl)}
                          aria-label={`Select photo ${idx + 1} as primary`}
                          className="h-full w-full"
                        >
                          <img
                            src={imgUrl}
                            alt={`Material photo ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove photo ${idx + 1}`}
                          onClick={() => {
                            const next = galleryImages.filter((_, i) => i !== idx);
                            setGalleryImages(next);
                            if (next.length === 0) {
                              setPreviewUrl('');
                              setUploadedBase64('');
                              setAiMarketPriceRange(null);
                              setScanStatus(null);
                            } else if (isPrimary && next[0]) {
                              setPreviewUrl(next[0]);
                            }
                          }}
                          className="absolute top-0.5 right-0.5 rounded bg-slate-900/75 p-0.5 text-white hover:bg-slate-900"
                        >
                          <X className="h-2.5 w-2.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {scanStatus && (
              <div
                role="status"
                className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-[#eef7f1] px-3 py-2.5 text-xs text-emerald-950"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803d]" aria-hidden="true" />
                <span>{scanStatus}</span>
              </div>
            )}
            {scanError && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
              >
                {scanError}
              </div>
            )}

            {/* AI Market Price Range Result */}
            <div
              aria-label="AI market selling price range"
              className="mt-3 rounded-xl border border-[#cde3d7] bg-white p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14283a]">
                  <TrendingUp className="h-3.5 w-3.5 text-[#15803d]" aria-hidden="true" />
                  <span>AI Market Price Range</span>
                </span>
                <span className="rounded bg-[#eef7f1] px-2 py-0.5 text-[10px] font-semibold text-[#15803d]">
                  OpenRouter AI
                </span>
              </div>
              {aiMarketPriceRange ? (
                <div className="mt-2">
                  <p className="text-lg font-extrabold text-[#15803d] tabular-nums">
                    {formatInr(aiMarketPriceRange.min)} – {formatInr(aiMarketPriceRange.max)}
                    <span className="ml-1 text-xs font-medium text-slate-600">
                      / {unit || 'unit'}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Estimated market price range in India where this item sells.
                  </p>
                </div>
              ) : (
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Upload a photo of your material to analyze the market selling price range with AI.
                </p>
              )}
            </div>

            {/* Direct Sell Image Price Card: Today's Price & Your Sell Price */}
            <div
              aria-label="Today's market price and selling price"
              className="mt-4 rounded-xl border border-[#cde3d7] bg-[#f4faf7] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#14283a]">
                  Today&apos;s Price &amp; Your Sell Price
                </span>
                <span className="rounded bg-[#dff2e7] px-2 py-0.5 text-[10px] font-bold text-[#15803d] tabular-nums">
                  {hasMarketPrice && hasSellingPrice
                    ? `${pricing.discountPercent}% off today's rate`
                    : 'Enter prices'}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="scan-today-price"
                    className="block text-[11px] font-medium text-[#4a5c6b]"
                  >
                    Today&apos;s Price (₹/{unit || 'unit'})
                  </label>
                  <input
                    id="scan-today-price"
                    type="number"
                    min={1}
                    step="1"
                    placeholder="0"
                    value={marketPrice}
                    onChange={(e) => setMarketPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6e4dd] bg-white px-2.5 py-1.5 text-sm font-bold text-[#172536] placeholder:text-slate-400 tabular-nums focus:border-[#15803d] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="scan-sell-price"
                    className="block text-[11px] font-medium text-[#4a5c6b]"
                  >
                    Sell For (₹/{unit || 'unit'})
                  </label>
                  <input
                    id="scan-sell-price"
                    type="number"
                    min={0}
                    step="1"
                    placeholder="0"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#15803d]/40 bg-white px-2.5 py-1.5 text-sm font-bold text-[#15803d] placeholder:text-slate-400 tabular-nums focus:border-[#15803d] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="scan-sell-qty"
                    className="block text-[11px] font-medium text-[#4a5c6b]"
                  >
                    Quantity ({unit || 'units'})
                  </label>
                  <input
                    id="scan-sell-qty"
                    type="number"
                    min={1}
                    max={5000}
                    placeholder="0"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6e4dd] bg-white px-2.5 py-1.5 text-sm font-bold text-[#172536] placeholder:text-slate-400 tabular-nums focus:border-[#15803d] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#d8eae0] pt-2 text-[11px] text-[#39495a] tabular-nums">
                <span>
                  Today&apos;s Market Value:{' '}
                  {hasMarketPrice && numericQuantity > 0 ? (
                    <del className="text-[#7c8c99]">{formatInr(pricing.marketTotal)}</del>
                  ) : (
                    <span className="text-[#7c8c99]">—</span>
                  )}
                </span>
                <span className="font-bold text-[#14283a]">
                  Total You Receive:{' '}
                  <span className="text-[#15803d]">
                    {hasSellingPrice && numericQuantity > 0 ? formatInr(pricing.buyerTotal) : '—'}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Automatic Compartment Routing Visual Grid */}
          <div className="border-t border-slate-200 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Layers className="h-4 w-4 text-[#15803d]" aria-hidden="true" />
                <span>2. Destination Compartment</span>
              </h3>
              <span className="text-xs font-semibold text-[#15803d]">
                {!compartment
                  ? 'Select one'
                  : routedHighlight === compartment
                    ? 'Auto-Matched'
                    : 'Selected'}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {COMPARTMENTS.map((comp) => {
                const active = compartment === comp.id;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() => setCompartment(comp.id)}
                    aria-pressed={active}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-[#15803d] bg-[#eef7f1] text-slate-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold">{comp.label}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{comp.shortLabel}</p>
                    </div>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: comp.pinColor }}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Market Price vs Selling Price, Quantity & Live Site Pin */}
        <div className="space-y-6 border-t border-slate-200 pt-6 lg:col-span-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              3. Material Details &amp; Pricing Summary
            </h3>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="owner-material-title"
                  className="block text-xs font-medium text-slate-700"
                >
                  Material Title
                </label>
                <input
                  id="owner-material-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. OPC 53 Cement Bags (50kg)"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="owner-material-description"
                  className="block text-xs font-medium text-slate-700"
                >
                  Condition Notes &amp; Storage Details
                </label>
                <textarea
                  id="owner-material-description"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe packaging, batch dates, storage conditions..."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="owner-quantity"
                  className="block text-xs font-medium text-slate-700"
                >
                  How Much to Sell (Quantity)
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="owner-quantity"
                    type="number"
                    min={1}
                    max={5000}
                    placeholder="Qty"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-28 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 tabular-nums focus:border-[#15803d] focus:outline-none"
                  />
                  <input
                    type="text"
                    aria-label="Unit of measure"
                    placeholder="Unit (e.g. bags, kg)"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="owner-condition"
                  className="block text-xs font-medium text-slate-700"
                >
                  Material Condition
                </label>
                <select
                  id="owner-condition"
                  value={conditionGrade}
                  onChange={(e) => setConditionGrade(e.target.value as ConditionGrade | '')}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803d] focus:outline-none"
                >
                  <option value="">Select condition</option>
                  <option value="Brand New">Brand New</option>
                  <option value="Unused Surplus">Unused Surplus</option>
                  <option value="Slightly Used">Slightly Used</option>
                  <option value="Reusable">Reusable</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="owner-market-price"
                  className="block text-xs font-medium text-slate-700"
                >
                  Current Market Price (₹ / {unit || 'unit'})
                </label>
                <input
                  id="owner-market-price"
                  type="number"
                  step="1"
                  min={1}
                  placeholder="Enter market price"
                  value={marketPrice}
                  onChange={(e) => setMarketPrice(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 tabular-nums focus:border-[#15803d] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="owner-selling-price"
                  className="block text-xs font-medium text-slate-700"
                >
                  Your Selling Price (₹ / {unit || 'unit'})
                </label>
                <input
                  id="owner-selling-price"
                  type="number"
                  step="1"
                  min={0}
                  placeholder="Enter selling price"
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 tabular-nums focus:border-[#15803d] focus:outline-none"
                />
              </div>
            </div>

            {/* Condition-Aware Price Recommendation & Interactive Comparison Bar */}
            <div className="mt-4 rounded-xl border border-emerald-200 bg-[#eef7f1] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-emerald-950">
                  {recommendedRange ? (
                    <>
                      Recommended for {conditionGrade}:{' '}
                      <strong className="tabular-nums">
                        {formatInr(recommendedRange.minPrice)} – {formatInr(recommendedRange.maxPrice)}
                      </strong>
                    </>
                  ) : (
                    'Enter market price and condition for a resale recommendation'
                  )}
                </span>
                {recommendedRange && (
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSellingPrice(String(recommendedRange.suggestedPrice))}
                      className="rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#15803d] hover:bg-emerald-50"
                    >
                      Apply Suggested ({formatInr(recommendedRange.suggestedPrice)})
                    </button>
                    <span className="font-semibold text-[#15803d] tabular-nums">
                      {pricing.discountPercent}% off · {pricing.recoveryLabel}
                    </span>
                  </div>
                )}
              </div>
              <input
                type="range"
                aria-label="Adjust selling price relative to market price"
                disabled={!hasMarketPrice}
                min={hasMarketPrice ? Math.round(Math.max(1, numericMarketPrice * 0.2)) : 0}
                max={hasMarketPrice ? Math.round(Math.max(5, numericMarketPrice * 0.95)) : 100}
                step={numericMarketPrice < 100 ? 1 : 5}
                value={
                  hasMarketPrice
                    ? Math.min(numericMarketPrice * 0.95, numericSellingPrice)
                    : 0
                }
                onChange={(e) => setSellingPrice(String(roundCurrency(Number(e.target.value))))}
                className="mt-3 w-full accent-[#15803d] disabled:opacity-40"
              />
              <div className="mt-3 grid grid-cols-3 gap-3 border-t border-emerald-200 pt-3 text-xs">
                <div>
                  <p className="text-slate-600">Market Lot Value</p>
                  <p className="mt-0.5 font-semibold text-slate-500 line-through tabular-nums">
                    {hasMarketPrice && numericQuantity > 0 ? formatInr(pricing.marketTotal) : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-600">
                    Your Payout ({numericQuantity > 0 ? numericQuantity : 0} {unit || 'units'})
                  </p>
                  <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                    {hasSellingPrice && numericQuantity > 0 ? formatInr(pricing.buyerTotal) : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-600">Buyer Cash Saved</p>
                  <p className="mt-0.5 font-semibold text-[#15803d] tabular-nums">
                    {hasMarketPrice && hasSellingPrice && numericQuantity > 0
                      ? formatInr(pricing.buyerSavingsTotal)
                      : '—'}
                  </p>
                </div>
              </div>
            </div>

            {/* Verification & Clearance Options */}
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2.5 text-xs text-slate-700">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={invoiceVerified}
                  onChange={(e) => setInvoiceVerified(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#15803d]"
                />
                <span>Original purchase invoice attached (Verified Badge)</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={allowPartialPickup}
                  onChange={(e) => setAllowPartialPickup(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#15803d]"
                />
                <span>Allow partial quantity pickup</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={clearanceMode}
                  onChange={(e) => setClearanceMode(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#15803d]"
                />
                <span>Site Clearance Mode (extra 10% off before handover)</span>
              </label>
            </div>
          </div>

          {/* Step 4: Live Site Location & Deploy */}
          <div className="border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900">
                4. Live Site Location &amp; Pickup Access
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCaptureGps}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Compass className="h-3.5 w-3.5 text-[#15803d]" aria-hidden="true" />
                  <span>Use My Live GPS</span>
                </button>
                <button
                  type="button"
                  onClick={onRequestMapPick}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#eef7f1] px-3 py-1.5 text-xs font-semibold text-[#15803d] hover:bg-emerald-100 whitespace-nowrap shrink-0"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pick on Live Map</span>
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="owner-site-name" className="block text-xs font-medium text-slate-700">
                  Completed Build Name
                </label>
                <input
                  id="owner-site-name"
                  type="text"
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  placeholder="e.g. Sunrise Residency"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="owner-name" className="block text-xs font-medium text-slate-700">
                  Owner / Supervisor
                </label>
                <input
                  id="owner-name"
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. Rajesh Kumar"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="owner-address" className="block text-xs font-medium text-slate-700">
                  Site Address / Landmark
                </label>
                <input
                  id="owner-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. Indiranagar 2nd Stage, Bengaluru"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="owner-window" className="block text-xs font-medium text-slate-700">
                  Pickup Window
                </label>
                <input
                  id="owner-window"
                  type="text"
                  value={pickupWindow}
                  onChange={(e) => setPickupWindow(e.target.value)}
                  placeholder="e.g. Today 2:00 PM – 6:30 PM"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
              <p className="font-mono text-xs text-slate-500 tabular-nums">
                {ownerCoords
                  ? `Pinned Coordinates: ${ownerCoords.lat.toFixed(4)}, ${ownerCoords.lng.toFixed(4)}`
                  : 'Site Coordinates: Not pinned yet'}
              </p>
              <button
                type="submit"
                disabled={deploying}
                className="rounded-lg bg-[#15803d] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803d] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {deploying ? 'Deploying Lot...' : 'Deploy Surplus to Live Marketplace'}
              </button>
            </div>

            {deployFeedback && (
              <div
                role="status"
                className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-[#eef7f1] px-3.5 py-2.5 text-xs text-emerald-950"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803d]" aria-hidden="true" />
                <span>{deployFeedback}</span>
              </div>
            )}
            {deployError && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                {deployError}
              </div>
            )}
          </div>
        </div>
      </form>
    </section>
  );
};
