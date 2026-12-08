export type CompartmentId =
  | 'masonry'
  | 'carpentry'
  | 'flooring'
  | 'plumbing'
  | 'electrical'
  | 'painting'
  | 'other';

export type ConditionGrade =
  | 'Brand New'
  | 'Unused Surplus'
  | 'Slightly Used'
  | 'Reusable';

export type ListingStatus = 'available' | 'sold' | 'unavailable';

export type UserRole = 'buyer' | 'seller' | 'both' | 'admin';

export type SortMode = 'nearest' | 'savings' | 'lowestPrice';

export interface CompartmentMeta {
  id: CompartmentId;
  label: string;
  shortLabel: string;
  description: string;
  imageUrl: string;
  pinColor: string;
  accentHex: string;
}

export interface PublicUserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  siteName: string;
  role: UserRole;
  createdAt: string;
}

export interface MaterialListing {
  id: string;
  title: string;
  description: string;
  compartment: CompartmentId;
  conditionGrade: ConditionGrade;
  status?: ListingStatus;
  quantityAvailable: number;
  unit: string;
  marketPricePerUnit: number;
  sellingPricePerUnit: number;
  allowPartialPickup: boolean;
  clearanceMode: boolean;
  clearanceDiscountPercent: number;
  invoiceVerified: boolean;
  sellerRating: number;
  sellerReviewCount: number;
  siteName: string;
  ownerName: string;
  ownerUserId?: string;
  address: string;
  lat: number;
  lng: number;
  pickupWindow: string;
  imageUrl: string;
  images?: string[];
  co2KgPerUnit: number;
  weightKgPerUnit: number;
  reportCount?: number;
  createdAt: string;
}

export interface SellerReview {
  id: string;
  listingId: string;
  sellerName: string;
  reviewerName: string;
  rating: number;
  qualityRating: number;
  communicationRating: number;
  comment: string;
  reportCount?: number;
  status?: 'published' | 'hidden';
  createdAt: string;
}

export interface ReservationRecord {
  id: string;
  orderCode: string;
  listingId: string;
  materialTitle: string;
  compartment: CompartmentId;
  quantityReserved: number;
  unit: string;
  unitPricePaid: number;
  deliveryMethod: 'self-pickup' | 'mini-truck';
  deliveryFee: number;
  totalPaid: number;
  buyerSiteName: string;
  buyerContact: string;
  pickupAddress: string;
  lat: number;
  lng: number;
  createdAt: string;
}

export interface ListingMessage {
  id: string;
  listingId: string;
  senderRole: 'buyer' | 'seller';
  senderName: string;
  text: string;
  offerPricePerUnit?: number;
  createdAt: string;
}

export interface NearbyAlert {
  id: string;
  compartment: CompartmentId | 'all';
  maxRadiusKm: number;
  keyword: string;
  createdAt: string;
}

export interface ScanMaterialResult {
  materialName: string;
  compartment: CompartmentId;
  detectedQuantity: number;
  unit: string;
  conditionGrade: ConditionGrade;
  marketPriceMin: number;
  marketPriceMax: number;
  currentMarketPrice: number;
  recommendedResalePrice: number;
  weightKgPerUnit: number;
  co2KgPerUnit: number;
  confidenceNote: string;
}

export interface Coordinates {
  lat: number;
  lng: number;
}
