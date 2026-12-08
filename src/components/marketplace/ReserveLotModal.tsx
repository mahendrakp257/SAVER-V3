import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Flag,
  MessageSquare,
  Navigation,
  Send,
  ShieldCheck,
  Star,
  Truck,
  X,
} from 'lucide-react';
import {
  calculateDistanceKm,
  calculateMiniTruckFee,
  formatInr,
  getCompartmentMeta,
  getEffectiveUnitPrice,
  roundCurrency,
} from '../../marketplace/logic';
import {
  Coordinates,
  ListingMessage,
  MaterialListing,
  PublicUserProfile,
  ReservationRecord,
  SellerReview,
} from '../../marketplace/types';

interface ReserveLotModalProps {
  listing: MaterialListing | null;
  buyerLocation: Coordinates;
  messages: ListingMessage[];
  reviews: SellerReview[];
  currentUser: PublicUserProfile | null;
  authToken: string | null;
  initialTab?: 'reserve' | 'chat' | 'reviews';
  onClose: () => void;
  onReserved: (updatedListing: MaterialListing, reservation: ReservationRecord) => void;
  onMessageSent: (message: ListingMessage) => void;
  onListingReported: (updatedListing: MaterialListing) => void;
  onReviewSubmitted: (review: SellerReview, updatedListing: MaterialListing) => void;
  onReviewReported: (review: SellerReview) => void;
}

export const ReserveLotModal: React.FC<ReserveLotModalProps> = ({
  listing,
  buyerLocation,
  messages,
  reviews,
  currentUser,
  authToken,
  initialTab = 'reserve',
  onClose,
  onReserved,
  onMessageSent,
  onListingReported,
  onReviewSubmitted,
  onReviewReported,
}) => {
  const [activeTab, setActiveTab] = useState<'reserve' | 'chat' | 'reviews'>(initialTab);
  const [activeImageUrl, setActiveImageUrl] = useState<string>(listing?.imageUrl ?? '');

  useEffect(() => {
    if (!listing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [listing, onClose]);

  const [quantity, setQuantity] = useState<number>(() =>
    listing
      ? Math.min(listing.quantityAvailable, Math.max(1, Math.ceil(listing.quantityAvailable / 2)))
      : 1
  );
  const [deliveryMethod, setDeliveryMethod] = useState<'self-pickup' | 'mini-truck'>('mini-truck');
  const [buyerSiteName, setBuyerSiteName] = useState(
    currentUser?.siteName || 'Active Frame Build #18'
  );
  const [buyerContact, setBuyerContact] = useState(currentUser?.phone || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedPass, setConfirmedPass] = useState<ReservationRecord | null>(null);

  // In-app chat & counter-offer state
  const [chatSenderName, setChatSenderName] = useState(
    currentUser?.name || 'Active Frame Build #18'
  );
  const [chatText, setChatText] = useState('');
  const [offerPriceInput, setOfferPriceInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Reviews & ratings state
  const [reviewerName, setReviewerName] = useState(currentUser?.name || 'Verified Site Buyer');
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [qualityRating, setQualityRating] = useState<number>(5);
  const [communicationRating, setCommunicationRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reportedReviewIds, setReportedReviewIds] = useState<string[]>([]);

  // Authenticity report state
  const [reporting, setReporting] = useState(false);
  const [reportNotice, setReportNotice] = useState<string | null>(null);

  if (!listing) return null;

  const meta = getCompartmentMeta(listing.compartment);
  const gallery =
    listing.images && listing.images.length > 0 ? listing.images : [listing.imageUrl];
  const displayImage = activeImageUrl || gallery[0] || listing.imageUrl;

  const effectiveUnit = getEffectiveUnitPrice(listing);
  const clampedQty = listing.allowPartialPickup
    ? Math.max(1, Math.min(listing.quantityAvailable, quantity))
    : listing.quantityAvailable;
  const distKm = calculateDistanceKm(buyerLocation, {
    lat: listing.lat,
    lng: listing.lng,
  });
  const totalWeightKg = clampedQty * listing.weightKgPerUnit;
  const deliveryFee =
    deliveryMethod === 'mini-truck'
      ? calculateMiniTruckFee(distKm, totalWeightKg)
      : 0;
  const materialSubtotal = roundCurrency(effectiveUnit * clampedQty);
  const grandTotal = roundCurrency(materialSubtotal + deliveryFee);
  const marketValue = roundCurrency(listing.marketPricePerUnit * clampedQty);
  const savings = roundCurrency(Math.max(0, marketValue - materialSubtotal));
  const lotMessages = messages.filter((m) => m.listingId === listing.id);
  const lotReviews = reviews.filter(
    (rev) => rev.listingId === listing.id && rev.status !== 'hidden'
  );

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!buyerSiteName.trim()) {
      setErrorMsg('Enter your receiving construction site name.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: listing.id,
          quantityReserved: clampedQty,
          deliveryMethod,
          buyerSiteName: buyerSiteName.trim(),
          buyerContact: buyerContact.trim() || 'Site Supervisor',
          buyerLat: buyerLocation.lat,
          buyerLng: buyerLocation.lng,
        }),
      });
      const payload = (await response.json()) as {
        listing?: MaterialListing;
        reservation?: ReservationRecord;
        error?: string;
      };
      if (!response.ok || !payload.listing || !payload.reservation) {
        throw new Error(payload.error || 'Could not confirm reservation.');
      }

      setConfirmedPass(payload.reservation);
      onReserved(payload.listing, payload.reservation);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to complete reservation.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    setChatError(null);
    if (!chatText.trim()) {
      setChatError('Write a question or pickup note for the seller.');
      return;
    }

    const parsedOffer =
      offerPriceInput.trim() && Number(offerPriceInput) > 0
        ? Number(offerPriceInput)
        : undefined;

    setSendingChat(true);
    try {
      const response = await fetch(`/api/listings/${listing.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: chatSenderName.trim() || 'Active Site Buyer',
          senderRole: 'buyer',
          text: chatText.trim(),
          offerPricePerUnit: parsedOffer,
        }),
      });
      const payload = (await response.json()) as {
        message?: ListingMessage;
        error?: string;
      };
      if (!response.ok || !payload.message) {
        throw new Error(payload.error || 'Could not send message.');
      }
      onMessageSent(payload.message);
      setChatText('');
      setOfferPriceInput('');
    } catch (err: unknown) {
      setChatError(
        err instanceof Error ? err.message : 'Failed to send message.'
      );
    } finally {
      setSendingChat(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    if (!reviewComment.trim()) {
      setReviewError('Write brief feedback about material quality and seller communication.');
      return;
    }

    setSubmittingReview(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const response = await fetch(`/api/listings/${listing.id}/reviews`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          reviewerName: reviewerName.trim() || 'Verified Site Buyer',
          rating: reviewRating,
          qualityRating,
          communicationRating,
          comment: reviewComment.trim(),
        }),
      });
      const payload = (await response.json()) as {
        review?: SellerReview;
        listing?: MaterialListing;
        error?: string;
      };
      if (!response.ok || !payload.review || !payload.listing) {
        throw new Error(payload.error || 'Could not submit review.');
      }
      onReviewSubmitted(payload.review, payload.listing);
      setReviewComment('');
    } catch (err: unknown) {
      setReviewError(err instanceof Error ? err.message : 'Review failed.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleReportReview = async (reviewId: string) => {
    try {
      const response = await fetch(`/api/reviews/${reviewId}/report`, {
        method: 'POST',
      });
      const payload = (await response.json()) as { review?: SellerReview };
      if (response.ok && payload.review) {
        onReviewReported(payload.review);
        setReportedReviewIds((prev) => [...prev, reviewId]);
      }
    } catch {
      // Ignore transient error
    }
  };

  const handleReportListing = async () => {
    setReporting(true);
    try {
      const response = await fetch(`/api/listings/${listing.id}/report`, {
        method: 'POST',
      });
      const payload = (await response.json()) as {
        listing?: MaterialListing;
      };
      if (response.ok && payload.listing) {
        onListingReported(payload.listing);
        setReportNotice('Flagged for quality & authenticity review.');
      }
    } finally {
      setReporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reserve-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-semibold text-[#15803d]">
              {meta.label} · {listing.conditionGrade} · {distKm} km away
              {listing.invoiceVerified ? ' · Invoice Verified' : ''}
            </p>
            <h2 id="reserve-modal-title" className="mt-1 text-xl font-bold text-slate-900">
              {confirmedPass ? 'Verified Pickup Gate Pass' : listing.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reservation dialog"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Lot Summary Strip + Multi-Image Switcher */}
        {!confirmedPass && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <img
                src={displayImage}
                alt={listing.title}
                referrerPolicy="no-referrer"
                className="h-20 w-28 shrink-0 rounded-lg border border-slate-200 object-cover"
              />
              <div className="min-w-0 flex-1 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {listing.ownerName} · {listing.siteName}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#15803d] tabular-nums">
                    {listing.invoiceVerified && (
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {listing.sellerRating.toFixed(1)} ★ ({listing.sellerReviewCount})
                    </span>
                  </span>
                </div>
                <p className="mt-1 text-slate-600">{listing.description}</p>
                <p className="mt-1.5 tabular-nums">
                  <span className="text-sm font-bold text-slate-900">
                    {formatInr(effectiveUnit)}/{listing.unit}
                  </span>{' '}
                  <span className="text-slate-400 line-through">
                    {formatInr(listing.marketPricePerUnit)}
                  </span>{' '}
                  <span className="font-medium text-[#15803d]">
                    · {listing.quantityAvailable} {listing.unit} left · {listing.address}
                  </span>
                </p>
              </div>
            </div>

            {gallery.length > 1 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5">
                <span className="text-[11px] text-slate-500">Photos ({gallery.length}):</span>
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl.slice(0, 32)}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageUrl(imgUrl)}
                    aria-label={`View lot photo ${idx + 1}`}
                    className={`h-9 w-12 overflow-hidden rounded border transition-colors ${
                      displayImage === imgUrl
                        ? 'border-[#15803d] ring-1 ring-[#15803d]'
                        : 'border-slate-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${listing.title} photo ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Mode Switcher Tabs */}
        {!confirmedPass && (
          <div
            role="tablist"
            aria-label="Lot actions"
            className="mt-4 flex flex-wrap gap-2 border-b border-slate-200 pb-3"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reserve'}
              onClick={() => setActiveTab('reserve')}
              className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'reserve'
                  ? 'border-[#15803d] bg-[#eef7f1] text-[#15803d]'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              Reserve &amp; Dispatch
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              onClick={() => setActiveTab('chat')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'chat'
                  ? 'border-[#15803d] bg-[#eef7f1] text-[#15803d]'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Chat &amp; Negotiate ({lotMessages.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reviews'}
              onClick={() => setActiveTab('reviews')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'reviews'
                  ? 'border-[#15803d] bg-[#eef7f1] text-[#15803d]'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              <Star className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Seller Reviews ({lotReviews.length})</span>
            </button>
          </div>
        )}

        {confirmedPass ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-[#eef7f1] p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803d]" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-emerald-950">
                  Pass {confirmedPass.orderCode} Confirmed
                </p>
                <p className="mt-1 text-xs text-emerald-900/80">
                  Reserved {confirmedPass.quantityReserved} {confirmedPass.unit} of{' '}
                  {confirmedPass.materialTitle} for {confirmedPass.buyerSiteName}.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div>
                <p className="text-slate-500">Pickup Location</p>
                <p className="mt-0.5 font-medium text-slate-900">{confirmedPass.pickupAddress}</p>
              </div>
              <div>
                <p className="text-slate-500">Dispatch Mode</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {confirmedPass.deliveryMethod === 'mini-truck'
                    ? 'SAVER Mini-Truck Dispatch'
                    : 'Direct Site Self-Pickup'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Total Payable</p>
                <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                  {formatInr(confirmedPass.totalPaid)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Buyer Savings vs Retail</p>
                <p className="mt-0.5 text-base font-bold text-[#15803d] tabular-nums">
                  {formatInr(savings)} saved
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <a
                href={`https://www.google.com/maps/dir/?api=1&origin=${buyerLocation.lat},${buyerLocation.lng}&destination=${confirmedPass.lat},${confirmedPass.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Navigation className="h-3.5 w-3.5 text-[#15803d]" aria-hidden="true" />
                <span>Open Route Directions</span>
              </a>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-[#15803d] px-5 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
              >
                Done
              </button>
            </div>
          </div>
        ) : activeTab === 'reserve' ? (
          <form onSubmit={handleConfirm} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reserve-qty" className="block text-xs font-medium text-slate-700">
                  Quantity ({listing.unit})
                </label>
                <input
                  id="reserve-qty"
                  type="number"
                  min={listing.allowPartialPickup ? 1 : listing.quantityAvailable}
                  max={listing.quantityAvailable}
                  disabled={!listing.allowPartialPickup}
                  value={clampedQty}
                  onChange={(e) => setQuantity(Number(e.target.value) || 1)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#15803d] focus:outline-none disabled:bg-slate-100"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700">
                  Transport Method
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('self-pickup')}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                      deliveryMethod === 'self-pickup'
                        ? 'border-[#15803d] bg-[#eef7f1] text-[#15803d]'
                        : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Self Pickup (₹0)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod('mini-truck')}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                      deliveryMethod === 'mini-truck'
                        ? 'border-[#15803d] bg-[#eef7f1] text-[#15803d]'
                        : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Mini-Truck</span>
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="buyer-site" className="block text-xs font-medium text-slate-700">
                  Receiving Build Site
                </label>
                <input
                  id="buyer-site"
                  type="text"
                  value={buyerSiteName}
                  onChange={(e) => setBuyerSiteName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="buyer-phone" className="block text-xs font-medium text-slate-700">
                  Contact Phone / Supervisor (Optional)
                </label>
                <input
                  id="buyer-phone"
                  type="text"
                  placeholder="+91 98..."
                  value={buyerContact}
                  onChange={(e) => setBuyerContact(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>
                  Materials ({clampedQty} {listing.unit} × {formatInr(effectiveUnit)})
                </span>
                <span className="tabular-nums font-medium text-slate-900">
                  {formatInr(materialSubtotal)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>
                  {deliveryMethod === 'mini-truck'
                    ? `Compact Mini-Truck (${distKm} km · ${totalWeightKg} kg)`
                    : 'Self-Pickup (Owner Driveway)'}
                </span>
                <span className="tabular-nums font-medium text-slate-900">
                  {formatInr(deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                <span>Total (You Save {formatInr(savings)} vs Retail)</span>
                <span className="tabular-nums text-[#15803d]">{formatInr(grandTotal)}</span>
              </div>
            </div>

            {errorMsg && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {errorMsg}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={reporting || Boolean(reportNotice)}
                onClick={() => void handleReportListing()}
                className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 hover:text-red-700 disabled:opacity-60"
              >
                <Flag className="h-3 w-3" aria-hidden="true" />
                <span>{reportNotice || 'Report misleading listing'}</span>
              </button>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#15803d] px-5 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
                >
                  {submitting ? 'Reserving...' : 'Confirm & Issue Gate Pass'}
                </button>
              </div>
            </div>
          </form>
        ) : activeTab === 'chat' ? (
          <div className="mt-4 space-y-4">
            <div className="max-h-56 space-y-2.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              {lotMessages.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Start a direct thread with {listing.ownerName} to verify material condition, inspect invoices, or propose a bulk offer.
                </p>
              ) : (
                lotMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-lg border p-3 text-xs ${
                      msg.senderRole === 'seller'
                        ? 'border-slate-200 bg-white text-slate-900'
                        : 'border-emerald-200 bg-[#eef7f1] text-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-900">
                        {msg.senderName} ({msg.senderRole})
                      </span>
                      {msg.offerPricePerUnit !== undefined && (
                        <span className="font-semibold text-[#15803d] tabular-nums">
                          Offer: {formatInr(msg.offerPricePerUnit)}/{listing.unit}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-700">{msg.text}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSendChat} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="chat-sender" className="block text-xs font-medium text-slate-700">
                    Your Site / Name
                  </label>
                  <input
                    id="chat-sender"
                    type="text"
                    value={chatSenderName}
                    onChange={(e) => setChatSenderName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="chat-offer" className="block text-xs font-medium text-slate-700">
                    Optional Counter-Offer (₹ / {listing.unit})
                  </label>
                  <input
                    id="chat-offer"
                    type="number"
                    step="1"
                    min={1}
                    placeholder={`e.g. ${Math.round(effectiveUnit * 0.9)}`}
                    value={offerPriceInput}
                    onChange={(e) => setOfferPriceInput(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="chat-message" className="block text-xs font-medium text-slate-700">
                  Message to {listing.ownerName}
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    id="chat-message"
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Ask about batch age, invoice copy, or loading access..."
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{sendingChat ? 'Sending...' : 'Send'}</span>
                  </button>
                </div>
              </div>

              {chatError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {chatError}
                </p>
              )}
            </form>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="max-h-48 space-y-2.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              {lotReviews.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No written buyer reviews on this lot yet. Rate {listing.ownerName}&apos;s material quality and site communication below.
                </p>
              ) : (
                lotReviews.map((rev) => {
                  const alreadyReported = reportedReviewIds.includes(rev.id);
                  return (
                    <div
                      key={rev.id}
                      className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {rev.reviewerName} ·{' '}
                          <span className="text-[#15803d] tabular-nums">{rev.rating} ★</span>
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          Quality {rev.qualityRating}/5 · Comm {rev.communicationRating}/5
                        </span>
                      </div>
                      <p className="mt-1 leading-relaxed text-slate-700">{rev.comment}</p>
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          disabled={alreadyReported}
                          onClick={() => void handleReportReview(rev.id)}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-red-700 disabled:opacity-60"
                        >
                          <Flag className="h-2.5 w-2.5" aria-hidden="true" />
                          <span>{alreadyReported ? 'Reported to Admin' : 'Report review'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-bold text-slate-900">
                Rate &amp; Review {listing.ownerName}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label htmlFor="rev-name" className="block text-[11px] font-medium text-slate-700">
                    Your Site / Name
                  </label>
                  <input
                    id="rev-name"
                    type="text"
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="rev-overall" className="block text-[11px] font-medium text-slate-700">
                    Overall Stars
                  </label>
                  <select
                    id="rev-overall"
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                  >
                    <option value={5}>5 ★ Excellent</option>
                    <option value={4}>4 ★ Good</option>
                    <option value={3}>3 ★ Fair</option>
                    <option value={2}>2 ★ Poor</option>
                    <option value={1}>1 ★ Issue</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="rev-quality" className="block text-[11px] font-medium text-slate-700">
                    Material Quality
                  </label>
                  <select
                    id="rev-quality"
                    value={qualityRating}
                    onChange={(e) => setQualityRating(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                  >
                    <option value={5}>5 / 5</option>
                    <option value={4}>4 / 5</option>
                    <option value={3}>3 / 5</option>
                    <option value={2}>2 / 5</option>
                    <option value={1}>1 / 5</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label htmlFor="rev-comm" className="block text-[11px] font-medium text-slate-700">
                    Communication
                  </label>
                  <select
                    id="rev-comm"
                    value={communicationRating}
                    onChange={(e) => setCommunicationRating(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                  >
                    <option value={5}>5 / 5</option>
                    <option value={4}>4 / 5</option>
                    <option value={3}>3 / 5</option>
                    <option value={2}>2 / 5</option>
                    <option value={1}>1 / 5</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="rev-comment" className="block text-[11px] font-medium text-slate-700">
                    Written Feedback
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      id="rev-comment"
                      type="text"
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Comment on material accuracy, packaging, or gate pickup speed..."
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="rounded-lg bg-[#15803d] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {submittingReview ? 'Posting...' : 'Post Review'}
                    </button>
                  </div>
                </div>
              </div>

              {reviewError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {reviewError}
                </p>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
