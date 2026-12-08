import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Bookmark,
  Building2,
  CheckCircle2,
  Clock3,
  Factory,
  Heart,
  Leaf,
  MapPin,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  COMPARTMENTS,
  calculateImpactSummary,
  filterAndSortListings,
  getCompartmentMeta,
  isListingAvailable,
} from '../../marketplace/logic';
import {
  CompartmentId,
  Coordinates,
  MaterialListing,
  NearbyAlert,
  ReservationRecord,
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
            ${effectiveUnitPrice.toFixed(2)}
          </span>
          <span className="text-[10px] text-[#89949d]"> / {listing.unit}</span>
          <del className="ml-1.5 text-[10px] text-[#adb5bb]">
            ${listing.marketPricePerUnit.toFixed(2)}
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
  reservations: ReservationRecord[];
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
  onOpenImpactDashboard: () => void;
  onOpenMapExplorer: () => void;
}

export const MarketplaceCatalogView: React.FC<MarketplaceCatalogViewProps> = ({
  listings,
  reservations,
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
  onOpenImpactDashboard,
  onOpenMapExplorer,
}) => {
  const [maxRadiusKm, setMaxRadiusKm] = useState<number | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('nearest');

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

  const filteredListings = useMemo(
    () =>
      filterAndSortListings(listings, {
        compartment: activeCompartment,
        searchQuery,
        buyerLocation,
        maxRadiusKm,
        sortMode,
        onlySavedIds: onlySaved ? savedIds : undefined,
      }),
    [
      listings,
      activeCompartment,
      searchQuery,
      buyerLocation,
      maxRadiusKm,
      sortMode,
      onlySaved,
      savedIds,
    ]
  );

  const impact = useMemo(
    () => calculateImpactSummary(listings, reservations),
    [listings, reservations]
  );

  const liveRates = useMemo(() => {
    const effectivePrice = (l: MaterialListing) =>
      l.clearanceMode
        ? Math.round(l.sellingPricePerUnit * 0.9 * 100) / 100
        : l.sellingPricePerUnit;

    const available = listings.filter((item) => isListingAvailable(item));
    const steelLots = available.filter((l) => l.compartment === 'other');
    const cementLots = available.filter(
      (l) => l.compartment === 'masonry' && l.unit === 'bags'
    );
    const avgSteel =
      steelLots.length > 0
        ? steelLots.reduce((sum, l) => sum + effectivePrice(l), 0) / steelLots.length
        : 8.82;
    const avgCement =
      cementLots.length > 0
        ? cementLots.reduce((sum, l) => sum + effectivePrice(l), 0) / cementLots.length
        : 7.4;

    return {
      steelAvg: avgSteel,
      masonryAvg: avgCement,
    };
  }, [listings]);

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

      {/* 2-Column Market Layout matching main.jsx + style.css */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_278px]">
        {/* LEFT COLUMN: Deals near you + Product Grid */}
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

          {loadingMarketplace ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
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
                }}
                className="mt-4 rounded-md border border-[#e4e9ec] bg-[#f5f7f8] px-4 py-2 text-xs font-semibold text-[#172536] hover:bg-slate-200/70"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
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

        {/* RIGHT RAIL (278px on lg+): LiveRate, Around Your Site, The SAVER Impact */}
        <aside aria-label="Market intelligence and site overview" className="grid gap-3">
          {/* LiveRate Card */}
          <section className="rounded-lg border border-[#e8edf0] bg-white p-3.5">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[9px] font-bold tracking-[0.14em] text-[#a17d45] uppercase">
                  MARKET PULSE
                </span>
                <h3 className="mt-0.5 flex items-center gap-1.5 font-display text-sm font-extrabold text-[#1a2c3d]">
                  <span>LiveRate</span>
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#2bb27e]"
                    aria-hidden="true"
                  />
                </h3>
              </div>
              <span className="rounded bg-[#edf5f1] px-1.5 py-0.5 text-[9px] font-bold text-[#17865f]">
                LIVE AVG
              </span>
            </div>

            <p className="mt-1.5 text-[10px] text-[#9ba5ad]">
              Computed from active nearby surplus lots
            </p>

            <div className="mt-3 flex items-center justify-between border-t border-[#eff2f3] pt-2.5">
              <div>
                <span className="block text-[10px] text-[#7e8a95]">TMT steel · avg/rod</span>
                <b className="font-display text-base font-extrabold text-[#1b2c3d] tabular-nums">
                  ${liveRates.steelAvg.toFixed(2)}
                </b>
                <small className="mt-0.5 flex items-center gap-0.5 text-[10px] font-semibold text-[#1b9b72]">
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  <span>32% below retail</span>
                </small>
              </div>
              <svg viewBox="0 0 110 42" className="h-9 w-20 shrink-0" aria-hidden="true">
                <path
                  d="M2 32 C14 29 17 33 28 24 S43 27 53 17 S69 21 78 12 S94 17 108 5"
                  fill="none"
                  stroke="#1b9b72"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d="M2 32 C14 29 17 33 28 24 S43 27 53 17 S69 21 78 12 S94 17 108 5 L108 42 L2 42Z"
                  fill="#1b9b72"
                  opacity=".1"
                />
              </svg>
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-[#eff2f3] pt-2.5">
              <div>
                <span className="block text-[10px] text-[#7e8a95]">OPC cement · avg/bag</span>
                <b className="font-display text-base font-extrabold text-[#1b2c3d] tabular-nums">
                  ${liveRates.masonryAvg.toFixed(2)}
                </b>
                <small className="mt-0.5 flex items-center gap-0.5 text-[10px] font-semibold text-[#c38a43]">
                  <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                  <span>Ready for site pickup</span>
                </small>
              </div>
              <svg viewBox="0 0 110 42" className="h-9 w-20 shrink-0" aria-hidden="true">
                <path
                  d="M2 7 C14 14 18 10 29 19 S43 15 53 25 S69 20 78 30 S95 25 108 36"
                  fill="none"
                  stroke="#d49a40"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <div className="mt-2.5 flex items-center gap-1.5 border-t border-[#eff2f3] pt-2 text-[10px] text-[#8d99a4]">
              <Clock3 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Updated live as new lots are listed.</span>
            </div>
          </section>

          {/* Around Your Site Card */}
          <section className="rounded-lg border border-[#e8edf0] bg-white p-3.5">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[9px] font-bold tracking-[0.14em] text-[#a17d45] uppercase">
                  LOCAL INVENTORY
                </span>
                <h3 className="mt-0.5 font-display text-sm font-extrabold text-[#1a2c3d]">
                  Around your site
                </h3>
              </div>
              <button
                type="button"
                onClick={onOpenMapExplorer}
                aria-label="Open interactive Google Maps view"
                className="text-xs font-bold text-[#8b98a3] hover:text-[#1b9b72]"
              >
                ↗
              </button>
            </div>

            <div className="relative mt-3 h-32 overflow-hidden rounded-md bg-[#e9eee9]">
              <div
                aria-hidden="true"
                className="absolute inset-0 scale-125 -rotate-6 opacity-75"
                style={{
                  backgroundImage:
                    'linear-gradient(#cbd8d0 1px, transparent 1px), linear-gradient(90deg, #cbd8d0 1px, transparent 1px)',
                  backgroundSize: '23px 23px',
                }}
              />
              <div
                aria-hidden="true"
                className="absolute top-11 -left-4 h-2.5 w-[130%] rotate-[24deg] border border-[#d7ded9] bg-white"
              />
              <div
                aria-hidden="true"
                className="absolute top-22 -left-4 h-2 w-[130%] -rotate-[24deg] border border-[#d7ded9] bg-white"
              />

              <div
                aria-hidden="true"
                className="absolute top-6 left-1/4 flex h-6 w-6 -rotate-45 items-center justify-center rounded-full rounded-bl-xs border border-[#d6e5dc] bg-white text-[#188761] shadow-xs"
              >
                <Building2 className="h-3.5 w-3.5 rotate-45" />
              </div>
              <div
                aria-hidden="true"
                className="absolute top-16 left-2/3 flex h-6 w-6 -rotate-45 items-center justify-center rounded-full rounded-bl-xs border border-[#d6e5dc] bg-white text-[#188761] shadow-xs"
              >
                <Factory className="h-3.5 w-3.5 rotate-45" />
              </div>
              <div
                aria-hidden="true"
                className="absolute top-5 right-6 flex h-6 w-6 -rotate-45 items-center justify-center rounded-full rounded-bl-xs border border-[#d6e5dc] bg-white text-[#c38b42] shadow-xs"
              >
                <MapPin className="h-3.5 w-3.5 rotate-45" />
              </div>

              <span className="absolute top-[46%] left-[45%] rounded bg-[#142d40] px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-white">
                YOU
              </span>
              <span
                aria-hidden="true"
                className="absolute top-[66%] left-[49%] h-2.5 w-2.5 rounded-full border-2 border-white bg-[#1b9b72] shadow-[0_0_0_4px_rgba(27,155,114,0.22)]"
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between pt-1">
              <div>
                <b className="block font-display text-base font-extrabold text-[#1b2d3e] tabular-nums">
                  {activeLotsCount}
                </b>
                <span className="text-[10px] text-[#8e9aa4]">active listings nearby</span>
              </div>
              <button
                type="button"
                onClick={onOpenMapExplorer}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#198661] hover:text-[#14684b]"
              >
                <span>Explore map</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* The SAVER Impact Card */}
          <section className="relative flex min-h-[132px] gap-2.5 overflow-hidden rounded-lg bg-[#e9f2ed] p-3.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#d4e8dc] text-[#20825f]">
              <Leaf className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[9px] font-bold tracking-[0.12em] text-[#598b73] uppercase">
                THE SAVER IMPACT
              </span>
              <h3 className="mt-1 font-display text-sm leading-tight font-extrabold text-[#1c4437]">
                Good for your budget. Better for the planet.
              </h3>
              <p className="mt-1 text-[11px] text-[#58786a] tabular-nums">
                {impact.kgDiverted} kg diverted · ${impact.totalSavedByBuyers.toFixed(0)} saved
              </p>
              <button
                type="button"
                onClick={onOpenImpactDashboard}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#1c6d52] hover:underline"
              >
                <span>Reuse ledger</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};
