import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Bookmark,
  CheckCircle2,
  Heart,
  MapPin,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  X,
} from 'lucide-react';
import {
  COMPARTMENTS,
  estimateProjectBundleSavings,
  filterAndSortListings,
  formatInr,
  getCompartmentMeta,
  isListingAvailable,
} from '../../marketplace/logic';
import {
  CompartmentId,
  Coordinates,
  MaterialListing,
  NearbyAlert,
  SortMode,
} from '../../marketplace/types';

interface ListingCardProps {
  entry: ReturnType<typeof filterAndSortListings>[number];
  isSaved: boolean;
  onToggleSaved: (listingId: string) => void;
  onOpenModal: (listing: MaterialListing, tab: 'reserve' | 'chat' | 'reviews') => void;
  onLocateOnMap: (listingId: string) => void;
}

const COMPARTMENT_SYMBOLS: Record<CompartmentId, string> = {
  masonry: '▤',
  carpentry: '▧',
  flooring: '▦',
  plumbing: '⌁',
  electrical: '⚡',
  painting: '▥',
  other: '◈',
};

export const SurplusListingCard: React.FC<ListingCardProps> = ({
  entry,
  isSaved,
  onToggleSaved,
  onOpenModal,
  onLocateOnMap,
}) => {
  const { listing, distanceKm, effectiveUnitPrice, discountPercent } = entry;
  const compMeta = getCompartmentMeta(listing.compartment);

  const badgeLabel = listing.clearanceMode
    ? 'Lot clearance'
    : discountPercent >= 35
      ? `${discountPercent}% off`
      : listing.conditionGrade;

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-lg border border-[#e9eef0] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div>
        <div className="relative h-36 w-full overflow-hidden bg-[#d6d9d7]">
          <img
            src={listing.imageUrl}
            alt={listing.title}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0e1e2b]/35 via-transparent to-transparent"
          />

          <span className="absolute top-2.5 left-2.5 rounded bg-white px-2 py-1 text-[10px] font-bold text-[#287b60] shadow-xs">
            {badgeLabel}
          </span>

          <button
            type="button"
            onClick={() => onToggleSaved(listing.id)}
            aria-pressed={isSaved}
            aria-label={
              isSaved
                ? `Remove ${listing.title} from wishlist`
                : `Save ${listing.title} to wishlist`
            }
            className={`absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-xs transition-colors ${
              isSaved ? 'text-[#d36d68]' : 'text-[#64717c] hover:text-[#172536]'
            }`}
          >
            <Heart
              className="h-3.5 w-3.5"
              fill={isSaved ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="p-3.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#8d99a4]">
            <span className="truncate font-medium">{compMeta.label}</span>
            {listing.invoiceVerified ? (
              <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#278c69]">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span>Verified</span>
              </span>
            ) : (
              <span className="shrink-0 text-[10px] text-[#8d99a4]">{listing.conditionGrade}</span>
            )}
          </div>

          <h4 className="mt-1.5 truncate font-display text-[13px] font-bold text-[#203245]">
            <button
              type="button"
              onClick={() => onOpenModal(listing, 'reserve')}
              className="max-w-full truncate text-left hover:text-[#1b9b72] focus-visible:outline-2 focus-visible:outline-[#1b9b72]"
            >
              {listing.title}
            </button>
          </h4>

          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-[#5c6b78] tabular-nums">
            <PackageCheck className="h-3.5 w-3.5 shrink-0 text-[#a98a56]" aria-hidden="true" />
            <span>
              {listing.quantityAvailable} {listing.unit}
            </span>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => onOpenModal(listing, 'reviews')}
              className="text-[11px] font-semibold text-[#5c6b78] hover:text-[#1b9b72]"
            >
              {listing.sellerRating.toFixed(1)} ★ ({listing.sellerReviewCount})
            </button>
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-1 text-[11px] text-[#8a96a0]">
            <span className="inline-flex min-w-0 items-center gap-1 truncate">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{listing.siteName}</span>
            </span>
            <button
              type="button"
              onClick={() => onLocateOnMap(listing.id)}
              aria-label={`View ${listing.title} on live map`}
              className="shrink-0 font-medium text-[#1b9b72] hover:underline tabular-nums"
            >
              {distanceKm} km
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#eff2f3] px-3.5 py-2.5">
        <div className="min-w-0 tabular-nums">
          <span className="font-display text-sm font-extrabold text-[#1b2c3d]">
            {formatInr(effectiveUnitPrice)}
          </span>
          <span className="text-[10px] text-[#89949d]"> / {listing.unit}</span>
          <del className="ml-1.5 text-[10px] text-[#adb5bb]">
            {formatInr(listing.marketPricePerUnit)}
          </del>
        </div>

        <button
          type="button"
          onClick={() => onOpenModal(listing, 'reserve')}
          aria-label={`Reserve or chat about ${listing.title}`}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#cfe7dc] bg-[#eff8f4] text-[#16845e] transition-colors hover:bg-[#1b9b72] hover:text-white"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
};

interface MarketplaceCatalogViewProps {
  listings: MaterialListing[];
  alerts: NearbyAlert[];
  savedIds: string[];
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  buyerLocation: Coordinates;
  buyerLocationLabel: string;
  activeCompartment: CompartmentId | 'all';
  onlySaved: boolean;
  showAlertDrawer: boolean;
  onToggleAlertDrawer: (open: boolean) => void;
  loadingMarketplace: boolean;
  marketplaceError: string | null;
  onChangeCompartment: (comp: CompartmentId | 'all') => void;
  onChangeOnlySaved: (val: boolean) => void;
  onRetryLoad: () => void;
  onToggleSaved: (listingId: string) => void;
  onAlertCreated: (alert: NearbyAlert) => void;
  onOpenModal: (listing: MaterialListing, tab: 'reserve' | 'chat' | 'reviews') => void;
  onLocateOnMap: (listingId: string) => void;
}

export const MarketplaceCatalogView: React.FC<MarketplaceCatalogViewProps> = ({
  listings,
  alerts,
  savedIds,
  searchQuery,
  onChangeSearchQuery,
  buyerLocation,
  buyerLocationLabel,
  activeCompartment,
  onlySaved,
  showAlertDrawer,
  onToggleAlertDrawer,
  loadingMarketplace,
  marketplaceError,
  onChangeCompartment,
  onChangeOnlySaved,
  onRetryLoad,
  onToggleSaved,
  onAlertCreated,
  onOpenModal,
  onLocateOnMap,
}) => {
  const [maxRadiusKm, setMaxRadiusKm] = useState<number | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('nearest');
  const [onlyVerified, setOnlyVerified] = useState<boolean>(false);

  const [alertCompartment, setAlertCompartment] = useState<CompartmentId | 'all'>('all');
  const [alertRadiusKm, setAlertRadiusKm] = useState<number>(10);
  const [alertKeyword, setAlertKeyword] = useState('');
  const [savingAlert, setSavingAlert] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null);

  const activeLotsCount = useMemo(
    () => listings.filter((item) => isListingAvailable(item)).length,
    [listings]
  );

  const compartmentCounts = useMemo(() => {
    const counts: Record<CompartmentId, number> = {
      masonry: 0,
      carpentry: 0,
      flooring: 0,
      plumbing: 0,
      electrical: 0,
      painting: 0,
      other: 0,
    };
    for (const item of listings) {
      if (isListingAvailable(item)) {
        counts[item.compartment] = (counts[item.compartment] ?? 0) + 1;
      }
    }
    return counts;
  }, [listings]);

  const filteredListings = useMemo(() => {
    const base = filterAndSortListings(listings, {
      compartment: activeCompartment,
      searchQuery,
      buyerLocation,
      maxRadiusKm,
      sortMode,
      onlySavedIds: onlySaved ? savedIds : undefined,
    });
    return onlyVerified ? base.filter((entry) => entry.listing.invoiceVerified) : base;
  }, [
    listings,
    activeCompartment,
    searchQuery,
    buyerLocation,
    maxRadiusKm,
    sortMode,
    onlySaved,
    savedIds,
    onlyVerified,
  ]);

  const savedBundleSummary = useMemo(() => {
    const savedLots = listings.filter(
      (item) => savedIds.includes(item.id) && isListingAvailable(item)
    );
    if (savedLots.length === 0) return null;
    return estimateProjectBundleSavings(
      savedLots.map((listing) => ({
        listing,
        quantity: Math.min(listing.quantityAvailable, 5),
      }))
    );
  }, [listings, savedIds]);

  const savedSet = useMemo(() => new Set(savedIds), [savedIds]);

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAlert(true);
    setAlertFeedback(null);
    try {
      const response = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compartment: alertCompartment,
          maxRadiusKm: alertRadiusKm,
          keyword: alertKeyword.trim(),
        }),
      });
      const payload = (await response.json()) as { alert?: NearbyAlert };
      if (response.ok && payload.alert) {
        onAlertCreated(payload.alert);
        const matches = filterAndSortListings(listings, {
          compartment: payload.alert.compartment,
          searchQuery: payload.alert.keyword,
          buyerLocation,
          maxRadiusKm: payload.alert.maxRadiusKm,
          sortMode: 'nearest',
        }).length;
        setAlertKeyword('');
        setAlertFeedback(
          `Alert active within ${payload.alert.maxRadiusKm} km (${matches} matching lot${matches === 1 ? '' : 's'} nearby now).`
        );
      }
    } finally {
      setSavingAlert(false);
    }
  };

  return (
    <div id="marketplace" className="space-y-6">
      {/* Category Browse Section */}
      <section aria-label="Browse by material category" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold tracking-[0.14em] text-[#a17d45] uppercase">
              BROWSE BY MATERIAL
            </span>
            <h3 className="mt-1 font-display text-lg font-extrabold tracking-tight text-[#1a2c3d]">
              What are you building with?
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              onChangeOnlySaved(false);
              onChangeCompartment('all');
              onChangeSearchQuery('');
              setMaxRadiusKm(null);
              setOnlyVerified(false);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1b906b] hover:text-[#166534]"
          >
            <span>View all materials</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Material compartments"
          className="flex gap-2 overflow-x-auto pb-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCompartment === 'all' && !onlySaved}
            onClick={() => {
              onChangeOnlySaved(false);
              onChangeCompartment('all');
            }}
            className={`inline-flex shrink-0 items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeCompartment === 'all' && !onlySaved
                ? 'border-[#cfe7dc] bg-[#eaf5f0] text-[#18845f]'
                : 'border-[#e8edf0] bg-white text-[#596877] hover:bg-slate-50'
            }`}
          >
            <span className="text-sm text-[#b28d54]" aria-hidden="true">
              ◈
            </span>
            <span>All materials ({activeLotsCount})</span>
          </button>

          {COMPARTMENTS.map((comp) => {
            const selected = activeCompartment === comp.id && !onlySaved;
            const count = compartmentCounts[comp.id] ?? 0;
            return (
              <button
                key={comp.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  onChangeOnlySaved(false);
                  onChangeCompartment(comp.id);
                }}
                className={`inline-flex shrink-0 items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selected
                    ? 'border-[#cfe7dc] bg-[#eaf5f0] text-[#18845f]'
                    : 'border-[#e8edf0] bg-white text-[#596877] hover:bg-slate-50'
                }`}
              >
                <span className="text-sm text-[#b28d54]" aria-hidden="true">
                  {COMPARTMENT_SYMBOLS[comp.id]}
                </span>
                <span>
                  {comp.label} ({count})
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Collapsible Nearby Alert Drawer */}
      {(showAlertDrawer || alertFeedback) && (
        <form
          onSubmit={handleCreateAlert}
          aria-label="Nearby material alerts subscription"
          className="flex flex-col gap-3 rounded-lg border border-[#cfe7dc] bg-[#eaf5f0] p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2.5 text-xs text-[#172b3b]">
            <Bell className="h-4 w-4 shrink-0 text-[#1b9b72]" aria-hidden="true" />
            <div>
              <span className="font-bold">Nearby Stock Alert: </span>
              <span className="text-[#456157]">
                {alertFeedback || 'Get notified when matching surplus lists near your site.'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="alert-compartment" className="sr-only">
              Alert material category
            </label>
            <select
              id="alert-compartment"
              value={alertCompartment}
              onChange={(e) => setAlertCompartment(e.target.value as CompartmentId | 'all')}
              className="rounded-md border border-[#d6e4dd] bg-white px-2.5 py-1.5 text-xs text-[#172536] focus:border-[#1b9b72] focus:outline-none"
            >
              <option value="all">Any Category</option>
              {COMPARTMENTS.map((comp) => (
                <option key={comp.id} value={comp.id}>
                  {comp.label}
                </option>
              ))}
            </select>

            <label htmlFor="alert-radius" className="sr-only">
              Alert distance radius
            </label>
            <select
              id="alert-radius"
              value={alertRadiusKm}
              onChange={(e) => setAlertRadiusKm(Number(e.target.value))}
              className="rounded-md border border-[#d6e4dd] bg-white px-2.5 py-1.5 text-xs text-[#172536] focus:border-[#1b9b72] focus:outline-none"
            >
              <option value={5}>Within 5 km</option>
              <option value={10}>Within 10 km</option>
              <option value={15}>Within 15 km</option>
              <option value={20}>Within 20 km</option>
            </select>

            <label htmlFor="alert-keyword" className="sr-only">
              Alert keyword
            </label>
            <input
              id="alert-keyword"
              type="text"
              value={alertKeyword}
              onChange={(e) => setAlertKeyword(e.target.value)}
              placeholder="Keyword (e.g. cement, tiles)"
              className="w-40 rounded-md border border-[#d6e4dd] bg-white px-2.5 py-1.5 text-xs text-[#172536] placeholder:text-[#9ba5ae] focus:border-[#1b9b72] focus:outline-none"
            />

            <button
              type="submit"
              disabled={savingAlert}
              className="rounded-md bg-[#14283a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1d3952] disabled:opacity-60 whitespace-nowrap"
            >
              {savingAlert ? 'Saving...' : 'Notify Me'}
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleAlertDrawer(false);
                setAlertFeedback(null);
              }}
              aria-label="Dismiss stock alerts"
              className="rounded-md p-1 text-[#456157] hover:bg-white/60"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </form>
      )}

      {/* Full-Width Deals Near You Product Grid */}
      <section aria-label="Deals near your site">
          <div className="mb-3.5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold tracking-[0.14em] text-[#a17d45] uppercase">
                CLOSE TO YOUR SITE · {buyerLocationLabel}
              </span>
              <div className="mt-1 flex items-center gap-2">
                <h3 className="font-display text-lg font-extrabold tracking-tight text-[#1a2c3d]">
                  Deals near you
                </h3>
                <span className="rounded-full bg-[#edf1f3] px-2 py-0.5 text-[11px] font-semibold text-[#6f7e8a] tabular-nums">
                  {String(filteredListings.length).padStart(2, '0')}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-md border border-[#e4e9ec] bg-white px-2 py-1.5 text-[11px] text-[#596877]">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#8d99a4]" aria-hidden="true" />
                <label htmlFor="radius-filter" className="sr-only">
                  Filter by distance radius
                </label>
                <select
                  id="radius-filter"
                  value={maxRadiusKm === null ? 'all' : String(maxRadiusKm)}
                  onChange={(e) =>
                    setMaxRadiusKm(e.target.value === 'all' ? null : Number(e.target.value))
                  }
                  className="bg-transparent font-medium text-[#39495a] focus:outline-none"
                >
                  <option value="all">Any distance</option>
                  <option value="5">Within 5 km</option>
                  <option value="10">Within 10 km</option>
                  <option value="15">Within 15 km</option>
                  <option value="20">Within 20 km</option>
                </select>
              </div>

              <button
                type="button"
                aria-pressed={onlyVerified}
                onClick={() => setOnlyVerified((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  onlyVerified
                    ? 'border-[#cfe7dc] bg-[#eaf5f0] text-[#18845f]'
                    : 'border-[#e4e9ec] bg-white text-[#596877] hover:bg-slate-50'
                }`}
              >
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                <span>Verified</span>
              </button>

              <button
                type="button"
                aria-pressed={onlySaved}
                onClick={() => onChangeOnlySaved(!onlySaved)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  onlySaved
                    ? 'border-[#cfe7dc] bg-[#eaf5f0] text-[#18845f]'
                    : 'border-[#e4e9ec] bg-white text-[#596877] hover:bg-slate-50'
                }`}
              >
                <Bookmark className="h-3 w-3" aria-hidden="true" />
                <span>Saved ({savedIds.length})</span>
              </button>

              <button
                type="button"
                aria-expanded={showAlertDrawer}
                onClick={() => onToggleAlertDrawer(!showAlertDrawer)}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  showAlertDrawer || alerts.length > 0
                    ? 'border-[#cfe7dc] bg-[#eaf5f0] text-[#18845f]'
                    : 'border-[#e4e9ec] bg-white text-[#596877] hover:bg-slate-50'
                }`}
              >
                <Bell className="h-3 w-3" aria-hidden="true" />
                <span>Alerts{alerts.length > 0 ? ` (${alerts.length})` : ''}</span>
              </button>

              <label htmlFor="sort-mode" className="sr-only">
                Sort surplus materials
              </label>
              <select
                id="sort-mode"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="rounded-md border border-[#e4e9ec] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#596877] focus:border-[#1b9b72] focus:outline-none"
              >
                <option value="nearest">Nearest first</option>
                <option value="savings">Highest Savings</option>
                <option value="lowestPrice">Price: low to high</option>
              </select>
            </div>
          </div>

          {onlySaved && savedBundleSummary && (
            <div className="mb-4 flex flex-col gap-3 rounded-lg border border-[#cfe7dc] bg-[#f4faf7] p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5 text-xs text-[#172b3b]">
                <Truck className="h-4 w-4 shrink-0 text-[#1b9b72]" aria-hidden="true" />
                <div>
                  <span className="font-bold">Shortlist Haul Estimate: </span>
                  <span className="text-[#456157] tabular-nums">
                    {savedBundleSummary.totalWeightKg} kg · {savedBundleSummary.recommendedVehicle} ·{' '}
                    {savedBundleSummary.totalCo2SavedKg} kg CO₂ saved
                  </span>
                </div>
              </div>
              <div className="text-xs font-bold text-[#17865f] tabular-nums">
                Est. savings {formatInr(savedBundleSummary.totalSavings)}
              </div>
            </div>
          )}

          {loadingMarketplace ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
                <div
                  key={idx}
                  className="h-64 animate-pulse rounded-lg border border-[#e8edf0] bg-white"
                />
              ))}
            </div>
          ) : marketplaceError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
              <p className="text-sm font-medium text-red-800">{marketplaceError}</p>
              <button
                type="button"
                onClick={onRetryLoad}
                className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-4 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : filteredListings.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#dce4e7] bg-white px-6 py-12 text-center">
              <Search className="h-6 w-6 text-[#8d9aa4]" aria-hidden="true" />
              <p className="mt-2.5 text-sm font-bold text-[#35495a]">No materials found</p>
              <p className="mt-1 text-xs text-[#8d9aa4]">
                Try clearing your search filter, changing compartment, or expanding your pickup radius.
              </p>
              <button
                type="button"
                onClick={() => {
                  onChangeSearchQuery('');
                  onChangeCompartment('all');
                  onChangeOnlySaved(false);
                  setMaxRadiusKm(null);
                  setOnlyVerified(false);
                }}
                className="mt-4 rounded-md border border-[#e4e9ec] bg-[#f5f7f8] px-4 py-2 text-xs font-semibold text-[#172536] hover:bg-slate-200/70"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredListings.map((entry) => (
                <SurplusListingCard
                  key={entry.listing.id}
                  entry={entry}
                  isSaved={savedSet.has(entry.listing.id)}
                  onToggleSaved={onToggleSaved}
                  onOpenModal={onOpenModal}
                  onLocateOnMap={onLocateOnMap}
                />
              ))}
            </div>
          )}
      </section>
    </div>
  );
};
