import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Camera,
  ChevronDown,
  CircleHelp,
  Compass,
  Download,
  Grid2X2,
  LogIn,
  Menu,
  MapPin,
  Plus,
  RotateCcw,
  ScanLine,
  Search,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react';
import { DEFAULT_BUYER_LOCATION } from '../marketplace/logic';
import {
  CompartmentId,
  Coordinates,
  ListingMessage,
  MaterialListing,
  NearbyAlert,
  PublicUserProfile,
  ReservationRecord,
  ScanMaterialResult,
  SellerReview,
} from '../marketplace/types';
import { AboutView } from './marketplace/AboutView';
import { AccountModal } from './marketplace/AccountModal';
import { CameraSearchModal } from './marketplace/CameraSearchModal';
import { DashboardTab, DashboardView } from './marketplace/DashboardView';
import { LiveLocationMap } from './marketplace/LiveLocationMap';
import { LoginPageView } from './marketplace/LoginPageView';
import { MarketplaceCatalogView } from './marketplace/MarketplaceCatalogView';
import {
  OwnerScannerWorkbench,
  ScannedHandoffPayload,
} from './marketplace/OwnerScannerWorkbench';
import { ReserveLotModal } from './marketplace/ReserveLotModal';

export type WorkspaceMode =
  | 'discover'
  | 'marketplace'
  | 'map'
  | 'sell'
  | 'dashboard'
  | 'about'
  | 'login';
export type SaverOptionId = WorkspaceMode;

// Starting offsets relative to each packet slot while IntroStage opens into Discover
const BOX_FALL_ORIGINS = [
  { startX: 160, startY: -240, startRot: -18 },
  { startX: 50, startY: -270, startRot: 14 },
  { startX: -60, startY: -280, startRot: -15 },
  { startX: -165, startY: -250, startRot: 20 },
];

interface AppOptionsViewProps {
  onReplayIntro: () => void;
  visible: boolean;
  interfaceRiseProgress?: number;
  boxesFallProgress?: number;
  boxesOpenProgress?: number;
  chromeRevealProgress?: number;
  listings: MaterialListing[];
  reservations: ReservationRecord[];
  messages: ListingMessage[];
  alerts: NearbyAlert[];
  reviews: SellerReview[];
  users: PublicUserProfile[];
  adminConfigured: boolean;
  currentUser: PublicUserProfile | null;
  authToken: string | null;
  savedIds: string[];
  loadingMarketplace: boolean;
  marketplaceError: string | null;
  onRetryLoad: () => void;
  onAuthSuccess: (user: PublicUserProfile, token: string, adminNowConfigured?: boolean) => void;
  onProfileUpdated: (user: PublicUserProfile, token: string) => void;
  onSignOut: () => void;
  onListingDeployed: (listing: MaterialListing) => void;
  onListingUpdated: (listing: MaterialListing) => void;
  onListingDeleted: (listingId: string) => void;
  onReservationCreated: (
    updatedListing: MaterialListing,
    reservation: ReservationRecord
  ) => void;
  onMessageSent: (message: ListingMessage) => void;
  onAlertCreated: (alert: NearbyAlert) => void;
  onListingReported: (updatedListing: MaterialListing) => void;
  onReviewSubmitted: (review: SellerReview, updatedListing: MaterialListing) => void;
  onReviewReported: (review: SellerReview) => void;
  onReviewModerated: (review: SellerReview, updatedListing?: MaterialListing) => void;
  onToggleSaved: (listingId: string) => void;
}

export const AppOptionsView: React.FC<AppOptionsViewProps> = ({
  onReplayIntro,
  visible,
  interfaceRiseProgress = 1,
  boxesFallProgress = 1,
  boxesOpenProgress = 1,
  chromeRevealProgress = 1,
  listings,
  reservations,
  messages,
  alerts,
  reviews,
  users,
  adminConfigured,
  currentUser,
  authToken,
  savedIds,
  loadingMarketplace,
  marketplaceError,
  onRetryLoad,
  onAuthSuccess,
  onProfileUpdated,
  onSignOut,
  onListingDeployed,
  onListingUpdated,
  onListingDeleted,
  onReservationCreated,
  onMessageSent,
  onAlertCreated,
  onListingReported,
  onReviewSubmitted,
  onReviewReported,
  onReviewModerated,
  onToggleSaved,
}) => {
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceMode>('discover');
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('passes');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  // Marketplace Filter & Discovery State
  const [activeCompartment, setActiveCompartment] = useState<CompartmentId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlySaved, setOnlySaved] = useState<boolean>(false);
  const [showAlertDrawer, setShowAlertDrawer] = useState<boolean>(false);

  // Live Location & Map Selection State
  const [buyerLocation, setBuyerLocation] = useState<Coordinates>(DEFAULT_BUYER_LOCATION);
  const [buyerLocationLabel, setBuyerLocationLabel] = useState<string>('Central Bengaluru Hub');
  const [selectedMapListingId, setSelectedMapListingId] = useState<string | null>(null);

  // Owner Deployment & Map Coordinate Pick State
  const [ownerCoords, setOwnerCoords] = useState<Coordinates>({
    lat: 12.9784,
    lng: 77.6408,
  });
  const [mapPickMode, setMapPickMode] = useState<boolean>(false);

  // Buyer Reservation, Chat & Reviews Modal State
  const [reservingListing, setReservingListing] = useState<MaterialListing | null>(null);
  const [modalInitialTab, setModalInitialTab] = useState<'reserve' | 'chat' | 'reviews'>('reserve');

  // Account Modal & Camera Search Modal
  const [accountModalOpen, setAccountModalOpen] = useState<boolean>(false);
  const [cameraSearchOpen, setCameraSearchOpen] = useState<boolean>(false);
  const [scannedSellPrefill, setScannedSellPrefill] =
    useState<ScannedHandoffPayload | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Global Cmd/Ctrl + K search shortcut & Escape closes mobile nav
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setActiveWorkspace('discover');
        window.setTimeout(() => searchInputRef.current?.focus(), 40);
      } else if (event.key === 'Escape' && mobileNavOpen) {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileNavOpen]);

  const savedSet = useMemo(() => new Set(savedIds), [savedIds]);

  const myListingsCount = useMemo(() => {
    if (!currentUser) return 0;
    if (currentUser.role === 'admin') return listings.length;
    return listings.filter((item) => item.ownerUserId === currentUser.id).length;
  }, [listings, currentUser]);

  const userInitials = useMemo(() => {
    if (!currentUser?.name) return 'SV';
    const parts = currentUser.name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }, [currentUser]);

  const isDiscoverActive =
    activeWorkspace === 'discover' || activeWorkspace === 'marketplace';

  const switchWorkspace = (mode: WorkspaceMode) => {
    setActiveWorkspace(mode);
    setMobileNavOpen(false);
    if (mode !== 'map') {
      setMapPickMode(false);
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openDashboardWithTab = (tab: DashboardTab) => {
    setDashboardTab(tab);
    switchWorkspace('dashboard');
  };

  const handleLocateListingOnMap = (listingId: string) => {
    setSelectedMapListingId(listingId);
    setMapPickMode(false);
    switchWorkspace('map');
  };

  const handleOwnerDeployed = (newListing: MaterialListing) => {
    onListingDeployed(newListing);
    setOnlySaved(false);
    setActiveCompartment(newListing.compartment);
    setSelectedMapListingId(newListing.id);
    switchWorkspace('discover');
  };

  const isAnimating = boxesOpenProgress < 1;
  const riseVh = (1 - interfaceRiseProgress) * 58;
  const riseScale = 0.96 + 0.04 * interfaceRiseProgress;

  return (
    <div
      data-testid="app-options-view"
      aria-hidden={!visible}
      className="relative z-20 min-h-screen bg-[#f4f6f8] text-[#172536]"
      style={{
        opacity: interfaceRiseProgress > 0 ? 1 : 0,
        transform: isAnimating
          ? `translate3d(0, ${riseVh}vh, 0) scale(${riseScale})`
          : undefined,
        willChange: isAnimating ? 'transform, opacity' : undefined,
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <button
          type="button"
          aria-label="Close navigation drawer"
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-30 bg-[#0d1b28]/60 backdrop-blur-[1px] lg:hidden"
        />
      )}

      {/* Fixed Dark Navy Sidebar */}
      <aside
        aria-label="SAVER workspace sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex w-[246px] flex-col bg-[#101d2b] px-[17px] pt-6 pb-4 text-white transition-transform duration-200 lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{
          opacity: chromeRevealProgress,
        }}
      >
        {/* Brand Block */}
        <div className="flex items-center gap-2.5 px-2.5 pb-8">
          <button
            type="button"
            onClick={() => switchWorkspace('discover')}
            className="flex flex-1 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-[#d5ad67]"
          >
            <img
              src="/assets/aistudio/image_4d237331.png"
              alt="SAVER logo"
              className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-0.5 shadow-md"
            />
            <span className="min-w-0">
              <strong className="block font-display text-lg leading-none font-extrabold tracking-[2px] text-white">
                SAVER
              </strong>
              <small className="mt-1 block text-[8px] tracking-[1.4px] text-[#9ba9b6] uppercase">
                BUILD SMART. WASTE LESS.
              </small>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close sidebar"
            className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Workspace Navigation */}
        <div className="px-3 pb-2.5 text-[9px] font-bold tracking-[1.5px] text-[#758697] uppercase">
          WORKSPACE
        </div>
        <nav aria-label="Workspace tools" className="grid gap-1">
          <button
            type="button"
            onClick={() => switchWorkspace('discover')}
            aria-current={isDiscoverActive ? 'page' : undefined}
            className={`relative flex h-[41px] items-center gap-3 rounded-lg px-3 text-left text-xs font-semibold transition-colors ${
              isDiscoverActive
                ? 'bg-[#203346] text-white'
                : 'text-[#aab7c3] hover:bg-[#203346]/70 hover:text-white'
            }`}
          >
            {isDiscoverActive && (
              <span
                aria-hidden="true"
                className="absolute top-2 -left-[17px] h-6 w-[3px] rounded-r bg-[#d6b16f]"
              />
            )}
            <Grid2X2
              className={`h-4 w-4 shrink-0 ${isDiscoverActive ? 'text-[#e2bf7d]' : ''}`}
              aria-hidden="true"
            />
            <span>Discover</span>
            {isDiscoverActive && (
              <span
                aria-hidden="true"
                className="ml-auto h-1.5 w-1.5 rounded-full bg-[#d7b779]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => switchWorkspace('sell')}
            aria-current={activeWorkspace === 'sell' ? 'page' : undefined}
            className={`relative flex h-[41px] items-center gap-3 rounded-lg px-3 text-left text-xs font-semibold transition-colors ${
              activeWorkspace === 'sell'
                ? 'bg-[#203346] text-white'
                : 'text-[#aab7c3] hover:bg-[#203346]/70 hover:text-white'
            }`}
          >
            {activeWorkspace === 'sell' && (
              <span
                aria-hidden="true"
                className="absolute top-2 -left-[17px] h-6 w-[3px] rounded-r bg-[#d6b16f]"
              />
            )}
            <ScanLine
              className={`h-4 w-4 shrink-0 ${activeWorkspace === 'sell' ? 'text-[#e2bf7d]' : ''}`}
              aria-hidden="true"
            />
            <span>AI material scan</span>
            <span className="ml-auto rounded bg-[#284c47] px-1.5 py-0.5 text-[8px] font-bold text-[#75d2ad]">
              AI
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchWorkspace('map')}
            aria-current={activeWorkspace === 'map' ? 'page' : undefined}
            className={`relative flex h-[41px] items-center gap-3 rounded-lg px-3 text-left text-xs font-semibold transition-colors ${
              activeWorkspace === 'map'
                ? 'bg-[#203346] text-white'
                : 'text-[#aab7c3] hover:bg-[#203346]/70 hover:text-white'
            }`}
          >
            {activeWorkspace === 'map' && (
              <span
                aria-hidden="true"
                className="absolute top-2 -left-[17px] h-6 w-[3px] rounded-r bg-[#d6b16f]"
              />
            )}
            <Compass
              className={`h-4 w-4 shrink-0 ${activeWorkspace === 'map' ? 'text-[#e2bf7d]' : ''}`}
              aria-hidden="true"
            />
            <span>Nearby deals</span>
            {activeWorkspace === 'map' && (
              <span
                aria-hidden="true"
                className="ml-auto h-1.5 w-1.5 rounded-full bg-[#d7b779]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => openDashboardWithTab('passes')}
            aria-current={
              activeWorkspace === 'dashboard' && dashboardTab !== 'impact'
                ? 'page'
                : undefined
            }
            className={`relative flex h-[41px] items-center gap-3 rounded-lg px-3 text-left text-xs font-semibold transition-colors ${
              activeWorkspace === 'dashboard' && dashboardTab !== 'impact'
                ? 'bg-[#203346] text-white'
                : 'text-[#aab7c3] hover:bg-[#203346]/70 hover:text-white'
            }`}
          >
            {activeWorkspace === 'dashboard' && dashboardTab !== 'impact' && (
              <span
                aria-hidden="true"
                className="absolute top-2 -left-[17px] h-6 w-[3px] rounded-r bg-[#d6b16f]"
              />
            )}
            <ShoppingBag
              className={`h-4 w-4 shrink-0 ${
                activeWorkspace === 'dashboard' && dashboardTab !== 'impact'
                  ? 'text-[#e2bf7d]'
                  : ''
              }`}
              aria-hidden="true"
            />
            <span>My orders</span>
            {reservations.length > 0 && (
              <span className="ml-auto rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-[#e2bf7d] tabular-nums">
                {reservations.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => switchWorkspace('sell')}
            className="flex h-[41px] items-center gap-3 rounded-lg px-3 text-left text-xs font-semibold text-[#aab7c3] transition-colors hover:bg-[#203346]/70 hover:text-white"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sell materials</span>
          </button>

          <button
            type="button"
            onClick={() => switchWorkspace('login')}
            aria-current={activeWorkspace === 'login' ? 'page' : undefined}
            className={`relative flex h-[41px] items-center gap-3 rounded-lg px-3 text-left text-xs font-semibold transition-colors ${
              activeWorkspace === 'login'
                ? 'bg-[#203346] text-white'
                : 'text-[#aab7c3] hover:bg-[#203346]/70 hover:text-white'
            }`}
          >
            {activeWorkspace === 'login' && (
              <span
                aria-hidden="true"
                className="absolute top-2 -left-[17px] h-6 w-[3px] rounded-r bg-[#d6b16f]"
              />
            )}
            <LogIn
              className={`h-4 w-4 shrink-0 ${activeWorkspace === 'login' ? 'text-[#e2bf7d]' : ''}`}
              aria-hidden="true"
            />
            <span>{currentUser ? 'Site Profile' : 'Site Login'}</span>
          </button>
        </nav>

        {/* Sidebar Bottom: Support Card + Account Footer */}
        <div className="mt-auto pt-4">
          <div className="mb-4 rounded-[10px] border border-[#2a3c4d] bg-[#1a2b3c] p-3.5">
            <CircleHelp className="mb-2 h-4 w-4 text-[#d8b675]" aria-hidden="true" />
            <strong className="block text-[11px] font-bold text-white">Need a hand?</strong>
            <p className="mt-1 mb-2.5 text-[10px] leading-relaxed text-[#9eacb9]">
              Our team can help you buy or list surplus stock.
            </p>
            <button
              type="button"
              onClick={() => switchWorkspace('about')}
              className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#e1bd7a] hover:text-[#edd097]"
            >
              <span>About SAVER &amp; support</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (currentUser) {
                setAccountModalOpen(true);
              } else {
                switchWorkspace('login');
              }
            }}
            className="flex w-full items-center gap-2.5 border-t border-[#2a3948] px-1 pt-3.5 text-left transition-opacity hover:opacity-90"
          >
            <span className="flex h-[31px] w-[31px] shrink-0 items-center justify-center rounded-full bg-[#c7d7d1] text-[10px] font-bold text-[#203a37]">
              {userInitials}
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate text-[11px] font-bold text-white">
                {currentUser ? currentUser.name : 'Sign In / Account'}
              </strong>
              <small className="block truncate text-[9px] text-[#8e9eac]">
                {currentUser
                  ? currentUser.siteName || 'Verified site account'
                  : 'Verified site account'}
              </small>
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#8393a1]" aria-hidden="true" />
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-h-screen flex-col lg:pl-[246px]">
        {/* Sticky Topbar */}
        <header
          className={`sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-[#e8edf0] px-4 sm:gap-5 sm:px-7 lg:px-10 ${
            isAnimating ? 'bg-white' : 'bg-white/95 backdrop-blur-md'
          }`}
          style={{
            opacity: chromeRevealProgress,
            transform: isAnimating
              ? `translate3d(0, ${(1 - chromeRevealProgress) * -10}px, 0)`
              : undefined,
          }}
        >
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            className="rounded-md p-1.5 text-[#526271] hover:bg-slate-100 lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => switchWorkspace('discover')}
            className="flex items-center gap-2 lg:hidden"
            aria-label="SAVER home"
          >
            <img
              src="/assets/aistudio/image_4d237331.png"
              alt="SAVER logo"
              className="h-8 w-8 rounded-lg bg-white object-contain p-0.5 shadow-xs"
            />
            <span className="font-display text-sm font-extrabold tracking-wider text-[#14283a]">
              SAVER
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchWorkspace('map')}
            className="hidden shrink-0 items-center gap-2 text-left sm:flex"
          >
            <MapPin className="h-4 w-4 shrink-0 text-[#b28b4d]" aria-hidden="true" />
            <span>
              <span className="block text-[8px] font-bold tracking-[1.2px] text-[#9ba5ae] uppercase">
                DELIVERING TO
              </span>
              <span className="mt-0.5 flex items-center gap-1 text-[11px] font-bold text-[#29394a]">
                <span className="max-w-[165px] truncate">{buyerLocationLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#8d99a4]" aria-hidden="true" />
              </span>
            </span>
          </button>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => {
                setShowAlertDrawer((prev) => !prev);
                if (!isDiscoverActive) {
                  switchWorkspace('discover');
                }
              }}
              aria-label="Toggle nearby material alerts"
              aria-pressed={showAlertDrawer}
              className="relative rounded-md p-2 text-[#607080] hover:bg-slate-100"
            >
              <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#e3a95d]"
              />
            </button>

            <button
              type="button"
              onClick={() => {
                setOnlySaved((prev) => !prev);
                if (!isDiscoverActive) {
                  switchWorkspace('discover');
                }
              }}
              aria-pressed={onlySaved}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                onlySaved
                  ? 'border-[#cfe7dc] bg-[#eaf5f0] text-[#17865f]'
                  : 'border-[#e7ecef] bg-white text-[#39495a] hover:bg-slate-50'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Shortlist</span>
              <span className="rounded-full bg-[#edf5f1] px-1.5 py-0.5 text-[10px] font-bold text-[#17865f] tabular-nums">
                {savedIds.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (currentUser) {
                  setAccountModalOpen(true);
                } else {
                  switchWorkspace('login');
                }
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                activeWorkspace === 'login'
                  ? 'border-[#14283a] bg-[#14283a] text-white'
                  : 'border-[#e7ecef] bg-white text-[#172536] hover:bg-slate-50'
              }`}
            >
              <LogIn className="h-3.5 w-3.5 text-[#1b9b72]" aria-hidden="true" />
              <span>{currentUser ? currentUser.name.split(' ')[0] : 'Sign In'}</span>
            </button>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="mx-auto w-full max-w-[1510px] flex-1 px-4 py-6 sm:px-7 lg:px-10">
          {isDiscoverActive && (
            <div className="space-y-5">
              {/* Full-Width Prominent Rounded Search Bar */}
              <section
                aria-label="Search construction materials"
                className="w-full pt-0.5"
                style={{ opacity: chromeRevealProgress }}
              >
                <div className="flex h-[50px] w-full items-center gap-2 rounded-full border border-[#cfd9e0] bg-white pr-2 pl-5 text-[#7a8793] shadow-[0_3px_14px_rgba(20,40,58,0.06)] transition-colors focus-within:border-[#1b9b72] focus-within:shadow-[0_6px_18px_rgba(27,155,114,0.12)] sm:h-[54px] sm:pl-6">
                  <label htmlFor="global-material-search" className="sr-only">
                    Search construction materials
                  </label>
                  <input
                    id="global-material-search"
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (!isDiscoverActive) {
                        setActiveWorkspace('discover');
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        window.setTimeout(() => {
                          document
                            .getElementById('marketplace')
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }, 40);
                      }
                    }}
                    placeholder="Search steel, cement, bricks, tiles, pipes, cables..."
                    className="w-full min-w-0 bg-transparent text-sm text-[#172536] placeholder:text-[#8d99a4] focus:outline-none sm:text-[15px]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search query"
                      className="shrink-0 rounded-full p-1.5 text-[#8d99a4] hover:bg-slate-100 hover:text-[#172536]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCameraSearchOpen(true)}
                    aria-label="Camera visual material search"
                    title="Search by camera or photo"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e3eaee] bg-[#f8fafb] text-[#39495a] transition-colors hover:border-[#1b9b72] hover:bg-[#e5f3ec] hover:text-[#17865f] sm:h-10 sm:w-10"
                  >
                    <Camera className="h-4.5 w-4.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      searchInputRef.current?.focus();
                      window.setTimeout(() => {
                        document
                          .getElementById('marketplace')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }, 40);
                    }}
                    aria-label="Search materials"
                    title="Search materials"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#14283a] text-white transition-colors hover:bg-[#1b9b72] sm:h-10 sm:w-10"
                  >
                    <Search className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </section>

              {/* Brief animated falling packets overlay solely during IntroStage handoff */}
              {isAnimating && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none grid grid-cols-4 gap-3 py-1"
                >
                  {['01.', '02.', '03.', '04.'].map((idxLabel, idx) => {
                    const origin = BOX_FALL_ORIGINS[idx] ?? BOX_FALL_ORIGINS[0];
                    const fallRaw = Math.max(
                      0,
                      Math.min(1, (boxesFallProgress - idx * 0.12) / 0.64)
                    );
                    const gravityT = fallRaw * fallRaw;
                    const boxX = origin.startX * (1 - fallRaw);
                    const boxY = origin.startY * (1 - gravityT);
                    const boxRot = origin.startRot * (1 - fallRaw);
                    const openRaw = Math.max(
                      0,
                      Math.min(1, (boxesOpenProgress - idx * 0.08) / 0.76)
                    );
                    const closedOpacity = Math.max(0, 1 - openRaw * 2.4);
                    if (fallRaw <= 0.02 || closedOpacity <= 0.01) return null;
                    return (
                      <div
                        key={idxLabel}
                        className="flex justify-center"
                        style={{
                          opacity: closedOpacity,
                          transform: `translate3d(${boxX}px, ${boxY}px, 0) rotate(${boxRot}deg)`,
                        }}
                      >
                        <div className="flex h-16 w-28 flex-col items-center justify-center rounded-lg border-2 border-[#d5ad67] bg-[#14283a] text-white shadow-lg">
                          <span className="font-display text-sm font-extrabold text-[#d9b875]">
                            {idxLabel}
                          </span>
                          <span className="text-[9px] tracking-widest text-slate-300 uppercase">
                            SURPLUS
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Browse by Material + Full-Width Deals Grid */}
              <MarketplaceCatalogView
                listings={listings}
                alerts={alerts}
                savedIds={savedIds}
                searchQuery={searchQuery}
                onChangeSearchQuery={setSearchQuery}
                buyerLocation={buyerLocation}
                buyerLocationLabel={buyerLocationLabel}
                activeCompartment={activeCompartment}
                onlySaved={onlySaved}
                showAlertDrawer={showAlertDrawer}
                onToggleAlertDrawer={setShowAlertDrawer}
                loadingMarketplace={loadingMarketplace}
                marketplaceError={marketplaceError}
                onChangeCompartment={setActiveCompartment}
                onChangeOnlySaved={setOnlySaved}
                onRetryLoad={onRetryLoad}
                onToggleSaved={onToggleSaved}
                onAlertCreated={onAlertCreated}
                onOpenModal={(item, tab) => {
                  setModalInitialTab(tab);
                  setReservingListing(item);
                }}
                onLocateOnMap={handleLocateListingOnMap}
              />

              {/* Bottom Promo Banner */}
              <section
                aria-label="List surplus materials call to action"
                className="flex flex-col gap-3 rounded-lg border border-[#e8edf0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#f5f0e6] text-[#a27e45]">
                    <Truck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <strong className="block text-xs font-bold text-[#283b4d]">
                      Have surplus materials on site?
                    </strong>
                    <span className="block text-[11px] text-[#7a8793]">
                      Turn idle inventory into recovered value with AI compartment scanning on SAVER.
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => switchWorkspace('sell')}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[5px] bg-[#172c3e] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#223e56]"
                >
                  <span>List your materials</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </section>
            </div>
          )}

          {/* LIVE GOOGLE MAPS VIEW */}
          {activeWorkspace === 'map' && (
            <LiveLocationMap
              listings={listings}
              buyerLocation={buyerLocation}
              onUpdateBuyerLocation={(coords, label) => {
                setBuyerLocation(coords);
                if (label) setBuyerLocationLabel(label);
              }}
              selectedListingId={selectedMapListingId}
              onSelectListing={setSelectedMapListingId}
              onReserveListing={(item) => {
                setModalInitialTab('reserve');
                setReservingListing(item);
              }}
              mapPickMode={mapPickMode}
              onPickOwnerCoords={(coords) => {
                setOwnerCoords(coords);
                setMapPickMode(false);
                switchWorkspace('sell');
              }}
              onCancelPickMode={() => {
                setMapPickMode(false);
                switchWorkspace('sell');
              }}
              buyerLocationLabel={buyerLocationLabel}
            />
          )}

          {/* SELL SURPLUS / AI SCANNER VIEW */}
          {activeWorkspace === 'sell' && (
            <OwnerScannerWorkbench
              ownerCoords={ownerCoords}
              onUpdateOwnerCoords={setOwnerCoords}
              onRequestMapPick={() => {
                setMapPickMode(true);
                switchWorkspace('map');
              }}
              onDeployed={handleOwnerDeployed}
              currentUser={currentUser}
              authToken={authToken}
              initialScan={scannedSellPrefill}
            />
          )}

          {/* LOGIN & SITE ACCOUNT VIEW */}
          {activeWorkspace === 'login' && (
            <LoginPageView
              currentUser={currentUser}
              onAuthSuccess={(user, token, adminNowConfigured) => {
                onAuthSuccess(user, token, adminNowConfigured);
              }}
              onCompleteRedirect={() => switchWorkspace('discover')}
              onOpenAccountDetails={() => setAccountModalOpen(true)}
            />
          )}

          {/* DASHBOARD VIEW */}
          {activeWorkspace === 'dashboard' && (
            <DashboardView
              key={dashboardTab}
              initialTab={dashboardTab}
              currentUser={currentUser}
              authToken={authToken}
              adminConfigured={adminConfigured}
              listings={listings}
              reservations={reservations}
              messages={messages}
              alerts={alerts}
              reviews={reviews}
              users={users}
              savedIds={savedIds}
              buyerLocation={buyerLocation}
              onOpenAccountModal={() => setAccountModalOpen(true)}
              onAuthSuccess={onAuthSuccess}
              onProfileUpdated={onProfileUpdated}
              onListingUpdated={onListingUpdated}
              onListingDeleted={onListingDeleted}
              onReviewModerated={onReviewModerated}
              onAlertCreated={onAlertCreated}
              onToggleSaved={onToggleSaved}
              onNavigateSell={() => switchWorkspace('sell')}
              onNavigateMarketplace={() => switchWorkspace('discover')}
              onOpenListingModal={(item, tab) => {
                setModalInitialTab(tab);
                setReservingListing(item);
              }}
              onLocateListingOnMap={handleLocateListingOnMap}
            />
          )}

          {/* ABOUT VIEW */}
          {activeWorkspace === 'about' && (
            <AboutView
              onExploreMaterials={() => switchWorkspace('discover')}
              onListSurplus={() => switchWorkspace('sell')}
            />
          )}

          {/* Compact Editorial Footer */}
          <footer className="mt-8 flex flex-col gap-3 border-t border-[#e8edf0] pt-4 text-[11px] text-[#7c8995] sm:flex-row sm:items-center sm:justify-between">
            <span>
              © 2026 SAVER Marketplace · Built for a more circular construction industry
            </span>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-medium text-[#64748b]">
              <button
                type="button"
                onClick={() => switchWorkspace('about')}
                className="hover:text-[#1b9b72]"
              >
                About
              </button>
              <button
                type="button"
                onClick={() => openDashboardWithTab('admin')}
                className="hover:text-[#1b9b72]"
              >
                Admin Moderation
              </button>
              <button
                type="button"
                onClick={onReplayIntro}
                className="inline-flex items-center gap-1 hover:text-[#1b9b72]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Replay Intro</span>
              </button>
              <a
                href="/downloads/saver-intro-only.zip"
                download="saver-intro-only.zip"
                className="inline-flex items-center gap-1 hover:text-[#1b9b72]"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                <span>Intro ZIP</span>
              </a>
            </div>
          </footer>
        </main>
      </div>

      {reservingListing && (
        <ReserveLotModal
          key={`${reservingListing.id}-${modalInitialTab}`}
          listing={listings.find((item) => item.id === reservingListing.id) ?? reservingListing}
          buyerLocation={buyerLocation}
          messages={messages}
          reviews={reviews}
          currentUser={currentUser}
          authToken={authToken}
          initialTab={modalInitialTab}
          onClose={() => setReservingListing(null)}
          onReserved={onReservationCreated}
          onMessageSent={onMessageSent}
          onListingReported={onListingReported}
          onReviewSubmitted={onReviewSubmitted}
          onReviewReported={onReviewReported}
        />
      )}

      <AccountModal
        isOpen={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        currentUser={currentUser}
        authToken={authToken}
        savedListings={listings.filter((item) => savedSet.has(item.id))}
        myListingsCount={myListingsCount}
        onAuthSuccess={onAuthSuccess}
        onProfileUpdated={onProfileUpdated}
        onSignOut={onSignOut}
        onJumpToSaved={() => {
          setOnlySaved(true);
          switchWorkspace('discover');
        }}
        onJumpToMyListings={() => openDashboardWithTab('listings')}
      />

      <CameraSearchModal
        isOpen={cameraSearchOpen}
        onClose={() => setCameraSearchOpen(false)}
        listings={listings}
        buyerLocation={buyerLocation}
        onApplySearch={(keyword, suggestedCompartment) => {
          setOnlySaved(false);
          setSearchQuery(keyword);
          if (suggestedCompartment && suggestedCompartment !== 'all') {
            setActiveCompartment(suggestedCompartment);
          } else {
            setActiveCompartment('all');
          }
          setActiveWorkspace('discover');
          window.setTimeout(() => {
            document.getElementById('marketplace')?.scrollIntoView({ behavior: 'smooth' });
          }, 80);
        }}
        onListScannedMaterial={(result: ScanMaterialResult) => {
          setScannedSellPrefill({ result });
          switchWorkspace('sell');
        }}
      />
    </div>
  );
};
