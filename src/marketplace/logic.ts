import {
  CompartmentId,
  CompartmentMeta,
  ConditionGrade,
  Coordinates,
  MaterialListing,
  ReservationRecord,
  SellerReview,
  SortMode,
} from './types';

export const COMPARTMENTS: CompartmentMeta[] = [
  {
    id: 'masonry',
    label: 'Masonry',
    shortLabel: 'Masonry',
    description: 'Bricks, Portland cement bags, sand, AAC concrete blocks.',
    imageUrl: '/src/assets/images/mat_cement_bags_1796623643802.jpg',
    pinColor: '#D97706',
    accentHex: '#F59E0B',
  },
  {
    id: 'carpentry',
    label: 'Carpentry',
    shortLabel: 'Carpentry',
    description: 'Wood studs, birch plywood sheets, doors, shuttering planks.',
    imageUrl: '/src/assets/images/mat_timber_lumber_1796623644715.jpg',
    pinColor: '#B45309',
    accentHex: '#FBBF24',
  },
  {
    id: 'flooring',
    label: 'Flooring',
    shortLabel: 'Flooring',
    description: 'Ceramic & porcelain tiles, marble slabs, granite, pavers.',
    imageUrl: '/src/assets/images/mat_ceramic_tiles_1796623645333.jpg',
    pinColor: '#0D9488',
    accentHex: '#2DD4BF',
  },
  {
    id: 'plumbing',
    label: 'Plumbing',
    shortLabel: 'Plumbing',
    description: 'PVC/CPVC pipes, brass valves, taps, bathroom fittings.',
    imageUrl: '/src/assets/images/mat_electrical_plumbing_1796623647216.jpg',
    pinColor: '#0284C7',
    accentHex: '#38BDF8',
  },
  {
    id: 'electrical',
    label: 'Electrical',
    shortLabel: 'Electrical',
    description: 'FR copper wire spools, switches, sockets, LED fixtures.',
    imageUrl: '/src/assets/images/mat_electrical_plumbing_1796623647216.jpg',
    pinColor: '#7C3AED',
    accentHex: '#A78BFA',
  },
  {
    id: 'painting',
    label: 'Painting',
    shortLabel: 'Painting',
    description: 'Interior & exterior emulsions, primers, rollers, wall putty.',
    imageUrl: '/src/assets/images/mat_ceramic_tiles_1796623645333.jpg',
    pinColor: '#DB2777',
    accentHex: '#F472B6',
  },
  {
    id: 'other',
    label: 'Steel & Other',
    shortLabel: 'Steel & Other',
    description: 'TMT rebar rods, structural angles, steel mesh, hardware.',
    imageUrl: '/src/assets/images/mat_steel_rebar_1796623644635.jpg',
    pinColor: '#2563EB',
    accentHex: '#60A5FA',
  },
];

export const DEFAULT_BUYER_LOCATION: Coordinates = {
  lat: 12.9716,
  lng: 77.5946,
};

export function getCompartmentMeta(id: CompartmentId): CompartmentMeta {
  return COMPARTMENTS.find((c) => c.id === id) ?? COMPARTMENTS[0];
}

/**
 * Classifies a scanned material name / description into one of the 7 SAVER compartments.
 */
export function routeMaterialToCompartment(
  materialName: string,
  hint?: string
): CompartmentId {
  const haystack = `${materialName} ${hint ?? ''}`.toLowerCase();

  if (
    /(paint|primer|brush|roller|putty|emulsion|varnish|enamel|coat)/.test(
      haystack
    )
  ) {
    return 'painting';
  }
  if (
    /(pipe|tap|valve|faucet|pvc|cpvc|upvc|plumbing|drain|elbow|fitting)/.test(
      haystack
    )
  ) {
    return 'plumbing';
  }
  if (
    /(wire|copper|cable|switch|socket|breaker|lighting|electrical|conduit|mcb)/.test(
      haystack
    )
  ) {
    return 'electrical';
  }
  if (
    /(tile|porcelain|ceramic|marble|granite|paver|slate|flooring|terrazzo)/.test(
      haystack
    )
  ) {
    return 'flooring';
  }
  if (
    /(timber|wood|plywood|pine|plank|lumber|stud|door|batten|veneer|mdf|carpentry|cabinet|drawer|handle|knob|hinge|latch|furniture)/.test(
      haystack
    )
  ) {
    return 'carpentry';
  }
  if (
    /(rebar|steel|tmt|rod|beam|girder|iron|angle|mesh|channel|metal|fastener)/.test(
      haystack
    )
  ) {
    return 'other';
  }
  return 'masonry';
}

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value * 100) / 100);
}

/**
 * Recommends an optimal resale unit price range given market retail price & condition grade.
 */
export function getRecommendedPriceForCondition(
  marketPricePerUnit: number,
  conditionGrade: ConditionGrade
): { minPrice: number; suggestedPrice: number; maxPrice: number } {
  const market = Math.max(0.1, marketPricePerUnit);
  const factors: Record<ConditionGrade, [number, number, number]> = {
    'Brand New': [0.68, 0.75, 0.84],
    'Unused Surplus': [0.58, 0.66, 0.74],
    'Slightly Used': [0.42, 0.5, 0.6],
    Reusable: [0.3, 0.4, 0.5],
  };
  const [low, mid, high] = factors[conditionGrade] ?? factors['Unused Surplus'];
  return {
    minPrice: roundCurrency(market * low),
    suggestedPrice: roundCurrency(market * mid),
    maxPrice: roundCurrency(market * high),
  };
}

export function getEffectiveUnitPrice(
  listing: Pick<
    MaterialListing,
    'sellingPricePerUnit' | 'clearanceMode' | 'clearanceDiscountPercent'
  >
): number {
  const base = Math.max(0, listing.sellingPricePerUnit);
  if (!listing.clearanceMode) return roundCurrency(base);
  const pct = Math.max(0, Math.min(50, listing.clearanceDiscountPercent));
  return roundCurrency(base * (1 - pct / 100));
}

export interface PricingMetrics {
  discountPercent: number;
  buyerTotal: number;
  marketTotal: number;
  buyerSavingsTotal: number;
  recoveryLabel: 'Quick-Sell Zone' | 'Fair Surplus' | 'Near Retail';
}

export function calculatePricingMetrics(
  marketPricePerUnit: number,
  sellingPricePerUnit: number,
  quantity: number
): PricingMetrics {
  const qty = Math.max(0, quantity);
  const market = Math.max(0.01, marketPricePerUnit);
  const selling = Math.max(0, sellingPricePerUnit);

  const rawDiscount = ((market - selling) / market) * 100;
  const discountPercent = Math.max(0, Math.min(95, Math.round(rawDiscount)));
  const marketTotal = roundCurrency(market * qty);
  const buyerTotal = roundCurrency(selling * qty);
  const buyerSavingsTotal = roundCurrency(Math.max(0, marketTotal - buyerTotal));

  let recoveryLabel: PricingMetrics['recoveryLabel'] = 'Near Retail';
  if (discountPercent >= 25) {
    recoveryLabel = 'Quick-Sell Zone';
  } else if (discountPercent >= 12) {
    recoveryLabel = 'Fair Surplus';
  }

  return {
    discountPercent,
    buyerTotal,
    marketTotal,
    buyerSavingsTotal,
    recoveryLabel,
  };
}

/**
 * Great-circle Haversine distance in kilometers.
 */
export function calculateDistanceKm(
  a: Coordinates,
  b: Coordinates
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(earthRadiusKm * c * 10) / 10;
}

/**
 * Formats an Indian Rupee (INR) currency amount with en-IN digit grouping.
 */
export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isWhole = Math.abs(safe - Math.round(safe)) < 0.005;
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  }).format(isWhole ? Math.round(safe) : safe)}`;
}

/**
 * Compact Tata Ace Mini-Truck delivery estimator in INR based on distance & haul weight.
 */
export function calculateMiniTruckFee(
  distanceKm: number,
  totalWeightKg: number
): number {
  const baseHaul = 350;
  const distanceCharge = Math.max(0, distanceKm) * 45;
  const weightSurcharge = Math.max(0, totalWeightKg - 150) * 0.6;
  return Math.round(baseHaul + distanceCharge + weightSurcharge);
}

export interface ListingWithDistance {
  listing: MaterialListing;
  distanceKm: number;
  effectiveUnitPrice: number;
  discountPercent: number;
}

export function isListingAvailable(listing: MaterialListing): boolean {
  const status = listing.status ?? 'available';
  return status === 'available' && listing.quantityAvailable > 0;
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 4_500_000;
  }
  return false;
}

export function recalculateListingRating(
  reviews: SellerReview[],
  listing: MaterialListing
): { sellerRating: number; sellerReviewCount: number } {
  const published = reviews.filter(
    (rev) => rev.listingId === listing.id && rev.status !== 'hidden'
  );
  if (published.length === 0) {
    return {
      sellerRating: listing.sellerRating || 4.8,
      sellerReviewCount: listing.sellerReviewCount || 0,
    };
  }
  const sum = published.reduce((acc, rev) => acc + rev.rating, 0);
  const avg = Math.round((sum / published.length) * 10) / 10;
  return {
    sellerRating: avg,
    sellerReviewCount: published.length,
  };
}

export function filterAndSortListings(
  listings: MaterialListing[],
  options: {
    compartment: CompartmentId | 'all';
    searchQuery: string;
    buyerLocation: Coordinates;
    maxRadiusKm: number | null;
    sortMode: SortMode;
    onlySavedIds?: string[];
    includeSoldOut?: boolean;
  }
): ListingWithDistance[] {
  const q = options.searchQuery.trim().toLowerCase();
  const savedSet = options.onlySavedIds ? new Set(options.onlySavedIds) : null;

  const enriched: ListingWithDistance[] = listings
    .filter((item) => (options.includeSoldOut ? true : isListingAvailable(item)))
    .filter((item) => (savedSet ? savedSet.has(item.id) : true))
    .filter((item) =>
      options.compartment === 'all' ? true : item.compartment === options.compartment
    )
    .filter((item) => {
      if (!q) return true;
      const meta = getCompartmentMeta(item.compartment);
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.siteName.toLowerCase().includes(q) ||
        item.address.toLowerCase().includes(q) ||
        meta.label.toLowerCase().includes(q)
      );
    })
    .map((listing) => {
      const distanceKm = calculateDistanceKm(options.buyerLocation, {
        lat: listing.lat,
        lng: listing.lng,
      });
      const effectiveUnitPrice = getEffectiveUnitPrice(listing);
      const metrics = calculatePricingMetrics(
        listing.marketPricePerUnit,
        effectiveUnitPrice,
        1
      );
      return {
        listing,
        distanceKm,
        effectiveUnitPrice,
        discountPercent: metrics.discountPercent,
      };
    })
    .filter((entry) =>
      options.maxRadiusKm === null ? true : entry.distanceKm <= options.maxRadiusKm
    );

  enriched.sort((a, b) => {
    if (options.sortMode === 'nearest') {
      return a.distanceKm - b.distanceKm;
    }
    if (options.sortMode === 'savings') {
      return b.discountPercent - a.discountPercent;
    }
    return a.effectiveUnitPrice - b.effectiveUnitPrice;
  });

  return enriched;
}

export interface ImpactSummary {
  activeLots: number;
  availableUnits: number;
  availableValue: number;
  totalSavedByBuyers: number;
  sellerRecovered: number;
  kgDiverted: number;
  co2SavedKg: number;
}

export function calculateImpactSummary(
  listings: MaterialListing[],
  reservations: ReservationRecord[]
): ImpactSummary {
  let activeLots = 0;
  let availableUnits = 0;
  let availableValue = 0;
  let kgDiverted = 0;
  let co2SavedKg = 0;

  for (const item of listings) {
    if (isListingAvailable(item)) {
      activeLots += 1;
      availableUnits += item.quantityAvailable;
      availableValue +=
        getEffectiveUnitPrice(item) * item.quantityAvailable;
    }
  }

  let totalSavedByBuyers = 0;
  let sellerRecovered = 0;
  const byId: Record<string, MaterialListing> = {};
  for (const item of listings) {
    byId[item.id] = item;
  }

  for (const res of reservations) {
    const matched = byId[res.listingId];
    sellerRecovered += res.unitPricePaid * res.quantityReserved;
    if (matched) {
      const marketUnit = matched.marketPricePerUnit;
      totalSavedByBuyers += Math.max(
        0,
        (marketUnit - res.unitPricePaid) * res.quantityReserved
      );
      kgDiverted += matched.weightKgPerUnit * res.quantityReserved;
      co2SavedKg += matched.co2KgPerUnit * res.quantityReserved;
    }
  }

  return {
    activeLots,
    availableUnits,
    availableValue: roundCurrency(availableValue),
    totalSavedByBuyers: roundCurrency(totalSavedByBuyers),
    sellerRecovered: roundCurrency(sellerRecovered),
    kgDiverted: Math.round(kgDiverted),
    co2SavedKg: Math.round(co2SavedKg),
  };
}

const KNOWN_SEARCH_TOKENS = [
  'cement',
  'brick',
  'bricks',
  'concrete',
  'block',
  'sand',
  'mortar',
  'rebar',
  'steel',
  'tmt',
  'tile',
  'tiles',
  'porcelain',
  'ceramic',
  'marble',
  'granite',
  'plywood',
  'pine',
  'timber',
  'wood',
  'door',
  'pipe',
  'pipes',
  'cpvc',
  'pvc',
  'valve',
  'copper',
  'cable',
  'wire',
  'switch',
  'paint',
  'emulsion',
  'primer',
  'putty',
];

export function extractVisualSearchKeyword(materialName: string): string {
  const cleaned = materialName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  if (!cleaned) return '';

  const words = cleaned.split(/\s+/).filter(Boolean);
  for (const token of KNOWN_SEARCH_TOKENS) {
    if (words.includes(token)) {
      return token.charAt(0).toUpperCase() + token.slice(1);
    }
  }

  const meaningful = words.filter(
    (w) => w.length >= 3 && !/^(new|used|surplus|leftover|grade|mm|kg|pcs)$/.test(w)
  );
  if (meaningful.length === 0) return words[0] ?? '';
  return meaningful
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export interface BundleItemEstimate {
  listing: MaterialListing;
  quantity: number;
}

export interface ProjectBundleSummary {
  totalLots: number;
  totalUnits: number;
  totalWeightKg: number;
  totalCo2SavedKg: number;
  marketTotal: number;
  surplusTotal: number;
  totalSavings: number;
  savingsPercent: number;
  recommendedVehicle: 'Compact Utility Van' | 'Mini-Truck (Tata Ace)' | '3-Ton Flatbed Truck';
}

export function estimateProjectBundleSavings(
  items: BundleItemEstimate[]
): ProjectBundleSummary {
  let totalUnits = 0;
  let totalWeightKg = 0;
  let totalCo2SavedKg = 0;
  let marketTotal = 0;
  let surplusTotal = 0;

  for (const item of items) {
    const qty = Math.max(1, Math.min(item.listing.quantityAvailable, Math.round(item.quantity)));
    const effective = getEffectiveUnitPrice(item.listing);
    totalUnits += qty;
    totalWeightKg += item.listing.weightKgPerUnit * qty;
    totalCo2SavedKg += item.listing.co2KgPerUnit * qty;
    marketTotal += item.listing.marketPricePerUnit * qty;
    surplusTotal += effective * qty;
  }

  const roundedMarket = roundCurrency(marketTotal);
  const roundedSurplus = roundCurrency(surplusTotal);
  const totalSavings = roundCurrency(Math.max(0, roundedMarket - roundedSurplus));
  const savingsPercent =
    roundedMarket > 0 ? Math.round((totalSavings / roundedMarket) * 100) : 0;

  let recommendedVehicle: ProjectBundleSummary['recommendedVehicle'] = 'Compact Utility Van';
  if (totalWeightKg > 1200) {
    recommendedVehicle = '3-Ton Flatbed Truck';
  } else if (totalWeightKg > 250) {
    recommendedVehicle = 'Mini-Truck (Tata Ace)';
  }

  return {
    totalLots: items.length,
    totalUnits,
    totalWeightKg: Math.round(totalWeightKg),
    totalCo2SavedKg: Math.round(totalCo2SavedKg),
    marketTotal: roundedMarket,
    surplusTotal: roundedSurplus,
    totalSavings,
    savingsPercent,
    recommendedVehicle,
  };
}

