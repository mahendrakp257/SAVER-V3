import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Compass,
  Layers,
  MapPin,
  Plus,
  Sparkles,
  Upload,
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

export interface ScannedHandoffPayload {
  result: ScanMaterialResult;
  previewUrl?: string;
}

interface OwnerScannerWorkbenchProps {
  ownerCoords: Coordinates;
  onUpdateOwnerCoords: (coords: Coordinates) => void;
  onRequestMapPick: () => void;
  onDeployed: (listing: MaterialListing) => void;
  currentUser: PublicUserProfile | null;
  authToken: string | null;
  initialScan?: ScannedHandoffPayload | null;
}

const SAMPLE_SITE_SCANS: Array<{
  label: string;
  imageUrl: string;
  note: string;
}> = [
  {
    label: 'Scan Cement & Bricks',
    imageUrl: '/src/assets/images/mat_cement_bags_1796623643802.jpg',
    note: 'Leftover Portland cement bags on pallet from finished build',
  },
  {
    label: 'Scan Steel Rebar',
    imageUrl: '/src/assets/images/mat_steel_rebar_1796623644635.jpg',
    note: 'Unused bundled 12mm ribbed rebar rods and steel angles',
  },
  {
    label: 'Scan Porcelain Tiles',
    imageUrl: '/src/assets/images/mat_ceramic_tiles_1796623645333.jpg',
    note: 'Unopened boxes of matte grey porcelain tiles',
  },
];

async function urlToBase64(url: string): Promise<{ base64: string; mimeType: string }> {
  const res = await fetch(url);
  const blob = await res.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read image bytes.'));
    reader.readAsDataURL(blob);
  });
  return compressDataUrl(dataUrl);
}

async function compressDataUrl(dataUrl: string): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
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
        resolve({ base64: canvas.toDataURL('image/jpeg', 0.78), mimeType: 'image/jpeg' });
        return;
      }
      resolve({ base64: dataUrl, mimeType: 'image/jpeg' });
    };
    img.onerror = () => resolve({ base64: dataUrl, mimeType: 'image/jpeg' });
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
  initialScan,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const extraPhotoInputRef = useRef<HTMLInputElement>(null);

  const [scanNote, setScanNote] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string>(
    '/src/assets/images/mat_cement_bags_1796623643802.jpg'
  );
  const [galleryImages, setGalleryImages] = useState<string[]>([
    '/src/assets/images/mat_cement_bags_1796623643802.jpg',
  ]);
  const [uploadedBase64, setUploadedBase64] = useState<string>('');
  const [uploadedMimeType, setUploadedMimeType] = useState<string>('image/jpeg');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanStatus, setScanStatus] = useState<string | null>(null);

  const [title, setTitle] = useState('OPC 53 Surplus Cement Bags (50kg)');
  const [description, setDescription] = useState(
    'Unopened moisture-sealed bags stored on raised timber pallets under cover after completion.'
  );
  const [compartment, setCompartment] = useState<CompartmentId>('masonry');
  const [conditionGrade, setConditionGrade] =
    useState<ConditionGrade>('Brand New');
  const [quantity, setQuantity] = useState<number>(15);
  const [unit, setUnit] = useState<string>('bags');
  const [marketPrice, setMarketPrice] = useState<number>(410);
  const [sellingPrice, setSellingPrice] = useState<number>(320);
  const [weightKgPerUnit, setWeightKgPerUnit] = useState<number>(50);
  const [co2KgPerUnit, setCo2KgPerUnit] = useState<number>(36);
  const [allowPartialPickup, setAllowPartialPickup] = useState<boolean>(true);
  const [clearanceMode, setClearanceMode] = useState<boolean>(false);
  const [invoiceVerified, setInvoiceVerified] = useState<boolean>(true);

  const [siteName, setSiteName] = useState('Completed Villa #204');
  const [ownerName, setOwnerName] = useState('Site Owner');
  const [address, setAddress] = useState('HAL 2nd Stage, Indiranagar, Bengaluru');
  const [pickupWindow, setPickupWindow] = useState('Today 2:00 PM – 6:30 PM');

  const [deploying, setDeploying] = useState(false);
  const [deployFeedback, setDeployFeedback] = useState<string | null>(null);
  const [deployError, setDeployError] = useState<string | null>(null);
  const [routedHighlight, setRoutedHighlight] = useState<CompartmentId | null>(null);

  useEffect(() => {
    if (!initialScan?.result) return;
    const { result, previewUrl: scannedPreview } = initialScan;
    setTitle(result.materialName);
    setCompartment(result.compartment);
    setRoutedHighlight(result.compartment);
    setConditionGrade(result.conditionGrade);
    setQuantity(result.detectedQuantity);
    setUnit(result.unit);
    setMarketPrice(result.currentMarketPrice);
    setSellingPrice(result.recommendedResalePrice);
    setWeightKgPerUnit(result.weightKgPerUnit);
    setCo2KgPerUnit(result.co2KgPerUnit);
    if (scannedPreview) {
      setPreviewUrl(scannedPreview);
      setGalleryImages((prev) =>
        [scannedPreview, ...prev.filter((u) => u !== scannedPreview)].slice(0, 5)
      );
    }
    const compMeta = getCompartmentMeta(result.compartment);
    setScanStatus(
      `Imported camera scan -> routed to "${compMeta.label}". ${result.confidenceNote}`
    );
  }, [initialScan]);

  const effectivePreviewPrice = clearanceMode
    ? roundCurrency(sellingPrice * 0.9)
    : sellingPrice;
  const pricing = calculatePricingMetrics(marketPrice, effectivePreviewPrice, quantity);
  const recommendedRange = getRecommendedPriceForCondition(marketPrice, conditionGrade);

  const runGeminiScan = async (
    base64: string,
    mimeType: string,
    noteText: string,
    displayPreview?: string
  ) => {
    setScanning(true);
    setScanError(null);
    setScanStatus('Scanning material with Gemini Vision and routing to compartment...');
    try {
      const response = await fetch('/api/scan-material', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          note: noteText,
        }),
      });

      const payload = (await response.json()) as ScanMaterialResult & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || 'Material scan failed.');
      }

      setTitle(payload.materialName);
      setCompartment(payload.compartment);
      setRoutedHighlight(payload.compartment);
      setConditionGrade(payload.conditionGrade);
      setQuantity(payload.detectedQuantity);
      setUnit(payload.unit);
      setMarketPrice(payload.currentMarketPrice);
      setSellingPrice(payload.recommendedResalePrice);
      setWeightKgPerUnit(payload.weightKgPerUnit);
      setCo2KgPerUnit(payload.co2KgPerUnit);
      if (displayPreview) {
        setPreviewUrl(displayPreview);
        setGalleryImages((prev) =>
          [displayPreview, ...prev.filter((u) => u !== displayPreview)].slice(0, 5)
        );
      }

      const compMeta = getCompartmentMeta(payload.compartment);
      setScanStatus(
        `Scanned & automatically routed to "${compMeta.label}" compartment. ${payload.confidenceNote}`
      );
    } catch (err: unknown) {
      setScanStatus(null);
      setScanError(
        err instanceof Error
          ? err.message
          : 'Unable to scan product right now.'
      );
    } finally {
      setScanning(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 5);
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
          const compressed = await compressDataUrl(dataUrl);
          setUploadedBase64(compressed.base64);
          setUploadedMimeType(compressed.mimeType);
          setPreviewUrl(dataUrl);
          void runGeminiScan(compressed.base64, compressed.mimeType, scanNote, dataUrl);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAddGalleryPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 5);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = String(reader.result ?? '');
        if (!dataUrl) return;
        setGalleryImages((prev) => Array.from(new Set([...prev, dataUrl])).slice(0, 5));
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSampleScan = async (sample: (typeof SAMPLE_SITE_SCANS)[number]) => {
    setScanNote(sample.note);
    setPreviewUrl(sample.imageUrl);
    setGalleryImages((prev) =>
      [sample.imageUrl, ...prev.filter((u) => u !== sample.imageUrl)].slice(0, 5)
    );
    try {
      const { base64, mimeType } = await urlToBase64(sample.imageUrl);
      setUploadedBase64(base64);
      setUploadedMimeType(mimeType);
      await runGeminiScan(base64, mimeType, sample.note, sample.imageUrl);
    } catch (err: unknown) {
      setScanError(
        err instanceof Error ? err.message : 'Unable to load sample image.'
      );
    }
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

  const handleDeploy = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeployError(null);
    setDeployFeedback(null);

    if (!title.trim()) {
      setDeployError('Enter a material name before deploying.');
      return;
    }
    if (quantity <= 0) {
      setDeployError('Quantity must be at least 1.');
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
          quantityAvailable: quantity,
          unit,
          marketPricePerUnit: marketPrice,
          sellingPricePerUnit: sellingPrice,
          allowPartialPickup,
          clearanceMode,
          clearanceDiscountPercent: 10,
          invoiceVerified,
          siteName: siteName.trim() || currentUser?.siteName || 'Completed Residence',
          ownerName: ownerName.trim() || currentUser?.name || 'Site Owner',
          address,
          lat: ownerCoords.lat,
          lng: ownerCoords.lng,
          pickupWindow,
          imageUrl: primaryImage,
          images: imagesToSend,
          weightKgPerUnit,
          co2KgPerUnit,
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
              <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                <img
                  src={previewUrl}
                  alt="Material preview for scanning"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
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
                  <span>{scanning ? 'Scanning...' : 'Upload / Snap Photo'}</span>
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
                      void runGeminiScan(uploadedBase64, uploadedMimeType, scanNote)
                    }
                    disabled={scanning || (!uploadedBase64 && !scanNote.trim())}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="h-3 w-3 text-[#15803d]" aria-hidden="true" />
                    <span>Analyze</span>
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
                      {galleryImages.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove photo ${idx + 1}`}
                          onClick={() => {
                            const next = galleryImages.filter((_, i) => i !== idx);
                            setGalleryImages(next);
                            if (isPrimary && next[0]) {
                              setPreviewUrl(next[0]);
                            }
                          }}
                          className="absolute top-0.5 right-0.5 rounded bg-slate-900/75 p-0.5 text-white hover:bg-slate-900"
                        >
                          <X className="h-2.5 w-2.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick 1-click real image scan triggers */}
            <div className="mt-3 border-t border-slate-200 pt-3">
              <p className="text-[11px] font-medium text-slate-500">
                Quick-test AI vision scan with site sample photos:
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {SAMPLE_SITE_SCANS.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    disabled={scanning}
                    onClick={() => void handleSampleScan(sample)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 transition-colors hover:border-[#15803d] hover:bg-[#eef7f1] hover:text-[#15803d] disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3 w-3 text-[#15803d]" aria-hidden="true" />
                    <span>{sample.label}</span>
                  </button>
                ))}
              </div>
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
                  {pricing.discountPercent}% off today&apos;s rate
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
                    value={marketPrice}
                    onChange={(e) => {
                      const nextMarket = Math.max(1, Number(e.target.value) || 1);
                      setMarketPrice(nextMarket);
                      if (sellingPrice > nextMarket) {
                        setSellingPrice(roundCurrency(nextMarket * 0.7));
                      }
                    }}
                    className="mt-1 w-full rounded-lg border border-[#d6e4dd] bg-white px-2.5 py-1.5 text-sm font-bold text-[#172536] tabular-nums focus:border-[#15803d] focus:outline-none"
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
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full rounded-lg border border-[#15803d]/40 bg-white px-2.5 py-1.5 text-sm font-bold text-[#15803d] tabular-nums focus:border-[#15803d] focus:outline-none"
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
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1 w-full rounded-lg border border-[#d6e4dd] bg-white px-2.5 py-1.5 text-sm font-bold text-[#172536] tabular-nums focus:border-[#15803d] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#d8eae0] pt-2 text-[11px] text-[#39495a] tabular-nums">
                <span>
                  Today&apos;s Market Value: <del className="text-[#7c8c99]">{formatInr(pricing.marketTotal)}</del>
                </span>
                <span className="font-bold text-[#14283a]">
                  Total You Receive: <span className="text-[#15803d]">{formatInr(pricing.buyerTotal)}</span>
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
                {routedHighlight === compartment ? 'Auto-Matched' : 'Selected'}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {COMPARTMENTS.map((comp) => {
                const active = compartment === comp.id;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() => {
                      setCompartment(comp.id);
                      if (!uploadedBase64) {
                        setPreviewUrl(comp.imageUrl);
                      }
                    }}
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
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#15803d] focus:outline-none"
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
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                    className="w-28 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#15803d] focus:outline-none"
                  />
                  <input
                    type="text"
                    aria-label="Unit of measure"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803d] focus:outline-none"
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
                  onChange={(e) => setConditionGrade(e.target.value as ConditionGrade)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803d] focus:outline-none"
                >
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
                  value={marketPrice}
                  onChange={(e) => {
                    const nextMarket = Math.max(1, Number(e.target.value) || 1);
                    setMarketPrice(nextMarket);
                    if (sellingPrice > nextMarket) {
                      setSellingPrice(roundCurrency(nextMarket * 0.7));
                    }
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#15803d] focus:outline-none"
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
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#15803d] focus:outline-none"
                />
              </div>
            </div>

            {/* Condition-Aware Price Recommendation & Interactive Comparison Bar */}
            <div className="mt-4 rounded-xl border border-emerald-200 bg-[#eef7f1] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-emerald-950">
                  Recommended for {conditionGrade}:{' '}
                  <strong className="tabular-nums">
                    {formatInr(recommendedRange.minPrice)} – {formatInr(recommendedRange.maxPrice)}
                  </strong>
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSellingPrice(recommendedRange.suggestedPrice)}
                    className="rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#15803d] hover:bg-emerald-50"
                  >
                    Apply Suggested ({formatInr(recommendedRange.suggestedPrice)})
                  </button>
                  <span className="font-semibold text-[#15803d] tabular-nums">
                    {pricing.discountPercent}% off · {pricing.recoveryLabel}
                  </span>
                </div>
              </div>
              <input
                type="range"
                aria-label="Adjust selling price relative to market price"
                min={Math.round(Math.max(1, marketPrice * 0.2))}
                max={Math.round(Math.max(5, marketPrice * 0.95))}
                step={marketPrice < 100 ? 1 : 5}
                value={Math.min(marketPrice * 0.95, sellingPrice)}
                onChange={(e) => setSellingPrice(roundCurrency(Number(e.target.value)))}
                className="mt-3 w-full accent-[#15803d]"
              />
              <div className="mt-3 grid grid-cols-3 gap-3 border-t border-emerald-200 pt-3 text-xs">
                <div>
                  <p className="text-slate-600">Market Lot Value</p>
                  <p className="mt-0.5 font-semibold text-slate-500 line-through tabular-nums">
                    {formatInr(pricing.marketTotal)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-600">Your Payout ({quantity} {unit})</p>
                  <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                    {formatInr(pricing.buyerTotal)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-600">Buyer Cash Saved</p>
                  <p className="mt-0.5 font-semibold text-[#15803d] tabular-nums">
                    {formatInr(pricing.buyerSavingsTotal)}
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
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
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
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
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
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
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
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
              <p className="font-mono text-xs text-slate-500 tabular-nums">
                Pinned Coordinates: {ownerCoords.lat.toFixed(4)}, {ownerCoords.lng.toFixed(4)}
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
