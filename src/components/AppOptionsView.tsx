import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bell,
  ChevronDown,
  CircleHelp,
  Compass,
  Download,
  Grid2X2,
  Menu,
  MapPin,
  Plus,
  RotateCcw,
  ScanLine,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import {
  DEFAULT_BUYER_LOCATION,
  calculateImpactSummary,
} from '../marketplace/logic';
import {
  CompartmentId,
  Coordinates,
  ListingMessage,
  MaterialListing,
  NearbyAlert,
  PublicUserProfile,
  ReservationRecord,
  SellerReview,
} from '../marketplace/types';
import { AboutView } from './marketplace/AboutView';
import { AccountModal } from './marketplace/AccountModal';
import { DashboardTab, DashboardView } from './marketplace/DashboardView';
import { LiveLocationMap } from './marketplace/LiveLocationMap';
import { MarketplaceCatalogView } from './marketplace/MarketplaceCatalogView';
import { OwnerScannerWorkbench } from './marketplace/OwnerScannerWorkbench';
import { ReserveLotModal } from './marketplace/ReserveLotModal';

export type WorkspaceMode =
  | 'discover'
  | 'marketplace'
  | 'map'
  | 'sell'
  | 'dashboard'
  | 'about';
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

  // Account Modal
  const [accountModalOpen, setAccountModalOpen] = useState<boolean>(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Global Cmd/Ctrl + K search shortcut & Escape closes mobile nav
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === 'Escape' && mobileNavOpen) {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileNavOpen]);

  const impact = useMemo(
    () => calculateImpactSummary(listings, reservations),
    [listings, reservations]
  );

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

  const handleJumpToLiveRate = () => {
    setActiveWorkspace('discover');
    setMobileNavOpen(false);
    window.setTimeout(() => {
      document.getElementById('marketplace')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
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
            <span className="flex h-[37px] w-[37px] shrink-0 items-center justify-center rounded-[11px] bg-[#d5ad67] font-display text-[22px] font-extrabold text-[#142333] shadow-md">
              S
            </span>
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
        </nav>

        {/* Intelligence Section */}
        <div className="mt-7 px-3 pb-2.5 text-[9px] font-bold tracking-[1.5px] text-[#758697] uppercase">
          INTELLIGENCE
        </div>
        <nav aria-label="Market intelligence tools" className="grid gap-1">
          <button
            type="button"
            onClick={handleJumpToLiveRate}
            className="flex h-[41px] items-center gap-3 rounded-lg px-3 text-left text-xs font-semibold text-[#aab7c3] transition-colors hover:bg-[#203346]/70 hover:text-white"
          >
            <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>LiveRate</span>
            <span
              aria-hidden="true"
              className="ml-auto h-1.5 w-1.5 rounded-full bg-[#46c88c] shadow-[0_0_0_4px_rgba(70,200,140,0.18)]"
            />
          </button>

          <button
            type="button"
            onClick={() => openDashboardWithTab('impact')}
            aria-current={
              activeWorkspace === 'dashboard' && dashboardTab === 'impact'
                ? 'page'
                : undefined
            }
            className={`relative flex h-[41px] items-center gap-3 rounded-lg px-3 text-left text-xs font-semibold transition-colors ${
              activeWorkspace === 'dashboard' && dashboardTab === 'impact'
                ? 'bg-[#203346] text-white'
                : 'text-[#aab7c3] hover:bg-[#203346]/70 hover:text-white'
            }`}
          >
            {activeWorkspace === 'dashboard' && dashboardTab === 'impact' && (
              <span
                aria-hidden="true"
                className="absolute top-2 -left-[17px] h-6 w-[3px] rounded-r bg-[#d6b16f]"
              />
            )}
            <Wallet
              className={`h-4 w-4 shrink-0 ${
                activeWorkspace === 'dashboard' && dashboardTab === 'impact'
                  ? 'text-[#e2bf7d]'
                  : ''
              }`}
              aria-hidden="true"
            />
            <span>Waste-to-Wallet</span>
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
            onClick={() => setAccountModalOpen(true)}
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
                  ? `${currentUser.role.charAt(0).toUpperCase()}${currentUser.role.slice(1)} account`
                  : 'Buyer & seller portal'}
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

          <div className="flex h-[38px] max-w-[510px] min-w-0 flex-1 items-center gap-2.5 rounded-[7px] border border-[#edf0f2] bg-[#f5f7f8] px-3 text-[#8996a1] focus-within:border-[#1b9b72] focus-within:bg-white">
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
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
              placeholder="Search steel, cement, bricks, tiles..."
              className="w-full min-w-0 bg-transparent text-xs text-[#29394a] placeholder:text-[#9aa4ad] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search query"
                className="text-[#8d99a4] hover:text-[#172536]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            <kbd className="hidden shrink-0 rounded border border-[#e1e6e9] bg-white px-1.5 py-0.5 text-[9px] font-medium text-[#9aa4ad] sm:inline-block">
              ⌘ K
            </kbd>
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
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
              className={`inline-flex shrink-0 items-center gap-2 rounded-md border px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                onlySaved
                  ? 'border-[#cfe7dc] bg-[#eaf5f0] text-[#17865f]'
                  : 'border-[#e7ecef] bg-white text-[#39495a] hover:bg-slate-50'
              }`}
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Shortlist</span>
              <span className="rounded-full bg-[#edf5f1] px-1.5 py-0.5 text-[10px] font-bold text-[#17865f] tabular-nums">
                {savedIds.length}
              </span>
            </button>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="mx-auto w-full max-w-[1510px] flex-1 px-4 py-6 sm:px-7 lg:px-10">
          {isDiscoverActive && (
            <div className="space-y-6">
              {/* Welcome Row */}
              <div
                className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
                style={{
                  opacity: chromeRevealProgress,
                  transform: isAnimating
                    ? `translate3d(0, ${(1 - chromeRevealProgress) * 14}px, 0)`
                    : undefined,
                }}
              >
                <div>
                  <div className="flex items-center gap-2 text-[9px] font-bold tracking-[1.45px] text-[#a17d45] uppercase">
                    <span className="h-px w-5 bg-[#c8a66c]" aria-hidden="true" />
                    <span>THE CIRCULAR CONSTRUCTION MARKETPLACE</span>
                  </div>
                  <h1 className="mt-2 font-display text-3xl leading-[1.12] font-extrabold tracking-tight text-[#16283a] sm:text-[35px]">
                    Build more.
                    <br />
                    <span className="text-[#1b9b72]">Waste less.</span>
                  </h1>
                  <p className="mt-2 max-w-[440px] text-xs leading-relaxed text-[#6b7885]">
                    Find quality surplus materials from verified sites around you — at prices
                    that make every project go further.
                  </p>
                </div>

                <div className="hidden text-right sm:block">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#dcece5] bg-[#f0f8f4] px-3 py-1.5 text-[9px] font-bold tracking-[0.7px] text-[#248360] uppercase">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-[#24aa78] shadow-[0_0_0_4px_rgba(36,170,120,0.16)]"
                    />
                    <span>MARKETPLACE OPEN</span>
                  </div>
                  <small className="mt-2 block text-[10px] text-[#8d99a4]">
                    {impact.activeLots} active lots · Local pickup &amp; delivery
                  </small>
                </div>
              </div>

              {/* Dark Navy Hero Card with AI Scan Reticle */}
              <section
                aria-label="Smart material scanning and sourcing"
                className="relative flex min-h-[256px] overflow-hidden rounded-xl bg-[#14283a] text-white shadow-[0_12px_30px_rgba(28,48,64,0.1)]"
                style={{ opacity: chromeRevealProgress }}
              >
                <div className="relative z-10 flex w-full flex-col justify-center p-6 sm:w-[56%] sm:px-8 sm:py-7">
                  <div className="inline-flex items-center gap-1.5 text-[9px] font-bold tracking-[1.4px] text-[#d8b87e] uppercase">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>SMARTER MATERIAL SOURCING</span>
                  </div>
                  <h2 className="mt-3 font-display text-2xl leading-[1.08] font-extrabold tracking-tight sm:text-[30px]">
                    See it. Scan it.
                    <br />
                    <span className="text-[#d9b875]">Save on it.</span>
                  </h2>
                  <p className="mt-2.5 max-w-[360px] text-xs leading-relaxed text-[#b5c1cb]">
                    Use Gemini Vision scanning to auto-route surplus into the right compartment,
                    estimate fair resale rates, and pin GPS pickup.
                  </p>

                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => switchWorkspace('sell')}
                      className="inline-flex items-center gap-2.5 rounded-[5px] bg-[#d9b875] px-4 py-2.5 text-xs font-bold text-[#172b3b] shadow-sm transition-colors hover:bg-[#e8c98e]"
                    >
                      <span>Try AI material scan</span>
                      <ScanLine className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3.5 flex items-center gap-1.5 text-[10px] text-[#9cb0c0]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#80c9a9]" aria-hidden="true" />
                    <span>AI suggestions are estimates. You confirm final lot details.</span>
                  </div>
                </div>

                {/* Right Geometric Scan Graphic */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 right-0 hidden h-full w-[58%] overflow-hidden bg-gradient-to-br from-[#263c4c] via-[#535e5c] to-[#293c49] sm:block"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-[#14283a] via-[#14283a]/75 to-transparent" />
                  <div className="absolute right-24 -bottom-16 h-56 w-80 bg-gradient-to-br from-[#c1b7a0]/55 to-[#706f68]/45 [clip-path:polygon(15%_30%,70%_0,100%_25%,100%_100%,0_100%,0_50%)]" />

                  <div className="absolute top-4 right-28 h-56 w-56 rounded-full border border-[#d5bd86]/35" />
                  <div className="absolute -top-2 right-21 h-72 w-72 rounded-full border border-white/10" />

                  <div className="absolute top-10 right-36 h-[170px] w-[210px] border border-[#e2c17d]/50">
                    <span className="absolute -top-0.5 -left-0.5 h-4 w-4 border-t-2 border-l-2 border-[#e6c77f]" />
                    <span className="absolute -top-0.5 -right-0.5 h-4 w-4 border-t-2 border-r-2 border-[#e6c77f]" />
                    <span className="absolute -bottom-0.5 -left-0.5 h-4 w-4 border-b-2 border-l-2 border-[#e6c77f]" />
                    <span className="absolute -right-0.5 -bottom-0.5 h-4 w-4 border-r-2 border-b-2 border-[#e6c77f]" />
                    <span className="absolute top-1/2 right-0 left-0 h-px bg-[#a5e1c3] shadow-[0_0_12px_#83e1b5]" />
                  </div>

                  <div className="absolute right-8 bottom-6 min-w-[162px] rounded-lg bg-white px-3.5 py-2.5 text-[#263849] shadow-xl">
                    <div className="flex items-center gap-1.5 text-[9px] font-bold tracking-wide text-[#5d6f7e]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#24aa78]" />
                      <span>MATERIAL DETECTED</span>
                    </div>
                    <strong className="mt-1 block font-display text-xs font-extrabold text-[#16283a]">
                      Concrete blocks
                    </strong>
                    <small className="block text-[9px] text-[#8a969f]">
                      AI match · Masonry compartment
                    </small>
                  </div>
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

              {/* Browse by Material + Deals Near You + Right Rail */}
              <MarketplaceCatalogView
                listings={listings}
                reservations={reservations}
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
                onOpenImpactDashboard={() => openDashboardWithTab('impact')}
                onOpenMapExplorer={() => switchWorkspace('map')}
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
    </div>
  );
};
