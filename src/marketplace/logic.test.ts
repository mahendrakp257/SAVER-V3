import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDistanceKm,
  calculateImpactSummary,
  calculateMiniTruckFee,
  calculatePricingMetrics,
  filterAndSortListings,
  getEffectiveUnitPrice,
  getRecommendedPriceForCondition,
  isListingAvailable,
  isSafeImageUrl,
  recalculateListingRating,
  routeMaterialToCompartment,
} from './logic';
import { SEED_LISTINGS, SEED_RESERVATIONS, SEED_REVIEWS } from './seed';

test('routes scanned materials into all 7 README compartments cleanly', () => {
  assert.equal(routeMaterialToCompartment('OPC 53 Portland Cement Bags'), 'masonry');
  assert.equal(routeMaterialToCompartment('18mm Baltic Birch Plywood Sheets'), 'carpentry');
  assert.equal(routeMaterialToCompartment('Matte Porcelain Floor Tiles'), 'flooring');
  assert.equal(routeMaterialToCompartment('CPVC Pressure Pipes & Brass Valves'), 'plumbing');
  assert.equal(routeMaterialToCompartment('FR Copper Wiring Spool & Switches'), 'electrical');
  assert.equal(routeMaterialToCompartment('Weather-Shield Exterior Emulsion Paint'), 'painting');
  assert.equal(routeMaterialToCompartment('12mm TMT Steel Rebar Bundle'), 'other');
});

test('computes condition-aware price recommendations and surplus savings accurately', () => {
  const rec = getRecommendedPriceForCondition(100, 'Brand New');
  assert.equal(rec.suggestedPrice, 75);
  assert.ok(rec.minPrice < rec.suggestedPrice && rec.suggestedPrice < rec.maxPrice);

  const quickSell = calculatePricingMetrics(12.0, 7.5, 10);
  assert.equal(quickSell.discountPercent, 38);
  assert.equal(quickSell.marketTotal, 120);
  assert.equal(quickSell.buyerTotal, 75);
  assert.equal(quickSell.buyerSavingsTotal, 45);
  assert.equal(quickSell.recoveryLabel, 'Quick-Sell Zone');

  const clearancePrice = getEffectiveUnitPrice({
    sellingPricePerUnit: 10,
    clearanceMode: true,
    clearanceDiscountPercent: 10,
  });
  assert.equal(clearancePrice, 9);
});

test('calculates distance, mini-truck delivery fee, radius, and saved wishlist filtering', () => {
  const origin = { lat: 12.9716, lng: 77.5946 };
  const indiranagar = { lat: 12.9784, lng: 77.6408 };
  const dist = calculateDistanceKm(origin, indiranagar);
  assert.ok(dist > 3 && dist < 8);

  const fee = calculateMiniTruckFee(5, 250);
  assert.ok(fee > 6.5);

  const masonryNearby = filterAndSortListings(SEED_LISTINGS, {
    compartment: 'masonry',
    searchQuery: '',
    buyerLocation: origin,
    maxRadiusKm: 10,
    sortMode: 'nearest',
  });
  assert.equal(masonryNearby.length, 1);
  assert.equal(masonryNearby[0].listing.id, 'lst-cement-indiranagar');

  const savedOnly = filterAndSortListings(SEED_LISTINGS, {
    compartment: 'all',
    searchQuery: '',
    buyerLocation: origin,
    maxRadiusKm: null,
    sortMode: 'nearest',
    onlySavedIds: ['lst-tiles-jayanagar'],
  });
  assert.equal(savedOnly.length, 1);
  assert.equal(savedOnly[0].listing.id, 'lst-tiles-jayanagar');
});

test('excludes sold and unavailable lots from buyer discovery and recalculates ratings cleanly', () => {
  const withSold = SEED_LISTINGS.map((item, idx) =>
    idx === 0 ? { ...item, status: 'sold' as const } : item
  );
  assert.equal(isListingAvailable(withSold[0]), false);

  const activeOnly = filterAndSortListings(withSold, {
    compartment: 'all',
    searchQuery: '',
    buyerLocation: { lat: 12.9716, lng: 77.5946 },
    maxRadiusKm: null,
    sortMode: 'nearest',
  });
  assert.equal(activeOnly.length, SEED_LISTINGS.length - 1);

  const target = SEED_LISTINGS[0];
  const updatedStats = recalculateListingRating(
    [
      ...SEED_REVIEWS,
      {
        id: 'rev-test',
        listingId: target.id,
        sellerName: target.ownerName,
        reviewerName: 'Tester',
        rating: 2,
        qualityRating: 2,
        communicationRating: 3,
        comment: 'Okay',
        status: 'published',
        createdAt: '2026-12-07T00:00:00.000Z',
      },
    ],
    target
  );
  assert.equal(updatedStats.sellerReviewCount, 3);
  assert.equal(updatedStats.sellerRating, 4);
});

test('validates safe image URLs and rejects javascript schemes', () => {
  assert.equal(isSafeImageUrl('/src/assets/images/mat_cement_bags_1796623643802.jpg'), true);
  assert.equal(isSafeImageUrl('https://example.com/photo.jpg'), true);
  assert.equal(isSafeImageUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('//evil.example/img.png'), false);
});

test('calculates real impact ledger totals including buyer savings and seller recovery', () => {
  const summary = calculateImpactSummary(SEED_LISTINGS, SEED_RESERVATIONS);
  assert.equal(summary.activeLots, SEED_LISTINGS.length);
  assert.ok(summary.availableValue > 0);
  assert.ok(summary.totalSavedByBuyers > 30);
  assert.ok(summary.sellerRecovered > 50);
  assert.equal(summary.kgDiverted, 400);
});
