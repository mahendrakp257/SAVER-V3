import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Bookmark,
  CheckCircle2,
  ClipboardList,
  Leaf,
  Loader2,
  MapPin,
  MessageSquare,
  Navigation,
  Package,
  PlusCircle,
  Recycle,
  Shield,
  User,
} from 'lucide-react';
import {
  COMPARTMENTS,
  calculateImpactSummary,
  getCompartmentMeta,
  getEffectiveUnitPrice,
} from '../../marketplace/logic';
import {
  CompartmentId,
  Coordinates,
  ListingMessage,
  MaterialListing,
  NearbyAlert,
  PublicUserProfile,
  ReservationRecord,
  SellerReview,
  UserRole,
} from '../../marketplace/types';
import { SellerAdminConsole } from './SellerAdminConsole';

export type DashboardTab =
  | 'listings'
  | 'wishlist'
  | 'passes'
  | 'messages'
  | 'profile'
  | 'alerts'
  | 'impact'
  | 'admin';

interface DashboardViewProps {
  initialTab?: DashboardTab;
  currentUser: PublicUserProfile | null;
  authToken: string | null;
  adminConfigured: boolean;
  listings: MaterialListing[];
  reservations: ReservationRecord[];
  messages: ListingMessage[];
  alerts: NearbyAlert[];
  reviews: SellerReview[];
  users: PublicUserProfile[];
  savedIds: string[];
  buyerLocation: Coordinates;
  onOpenAccountModal: () => void;
  onAuthSuccess: (user: PublicUserProfile, token: string, adminNowConfigured?: boolean) => void;
  onProfileUpdated: (user: PublicUserProfile, token: string) => void;
  onListingUpdated: (listing: MaterialListing) => void;
  onListingDeleted: (listingId: string) => void;
  onReviewModerated: (review: SellerReview, updatedListing?: MaterialListing) => void;
  onAlertCreated: (alert: NearbyAlert) => void;
  onToggleSaved: (listingId: string) => void;
  onNavigateSell: () => void;
  onNavigateMarketplace: () => void;
  onOpenListingModal: (listing: MaterialListing, tab: 'reserve' | 'chat' | 'reviews') => void;
  onLocateListingOnMap: (listingId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  initialTab = 'listings',
  currentUser,
  authToken,
  adminConfigured,
  listings,
  reservations,
  messages,
  alerts,
  reviews,
  users,
  savedIds,
  buyerLocation,
  onOpenAccountModal,
  onAuthSuccess,
  onProfileUpdated,
  onListingUpdated,
  onListingDeleted,
  onReviewModerated,
  onAlertCreated,
  onToggleSaved,
  onNavigateSell,
  onNavigateMarketplace,
  onOpenListingModal,
  onLocateListingOnMap,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Profile form state (mirrors uploaded dashboard/page.tsx)
  const [fullName, setFullName] = useState(currentUser?.name ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [siteName, setSiteName] = useState(currentUser?.siteName ?? '');
  const [role, setRole] = useState<UserRole>(
    currentUser && currentUser.role !== 'admin' ? currentUser.role : 'both'
  );
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setFullName(currentUser?.name ?? '');
    setPhone(currentUser?.phone ?? '');
    setSiteName(currentUser?.siteName ?? '');
    setRole(currentUser && currentUser.role !== 'admin' ? currentUser.role : 'both');
  }, [currentUser]);

  // Alert Preferences state
  const [prefCompartments, setPrefCompartments] = useState<CompartmentId[]>(['masonry', 'flooring']);
  const [prefRadius, setPrefRadius] = useState<number>(10);
  const [alertKeyword, setAlertKeyword] = useState<string>('');
  const [savingPrefs, setSavingPrefs] = useState(false);

  const savedSet = useMemo(() => new Set(savedIds), [savedIds]);

  const myListings = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return listings;
    return listings.filter((item) => item.ownerUserId === currentUser.id);
  }, [listings, currentUser]);

  const activeMyListingsCount = useMemo(
    () => myListings.filter((item) => (item.status ?? 'available') === 'available').length,
    [myListings]
  );

  const soldMyListingsCount = useMemo(
    () => myListings.filter((item) => item.status === 'sold').length,
    [myListings]
  );

  const wishlistListings = useMemo(
    () => listings.filter((item) => savedSet.has(item.id)),
    [listings, savedSet]
  );

  // Group chat threads by listing
  const conversationThreads = useMemo(() => {
    const byListing = new Map<string, { listing: MaterialListing; messages: ListingMessage[] }>();
    for (const msg of messages) {
      const lot = listings.find((l) => l.id === msg.listingId);
      if (!lot) continue;
      const existing = byListing.get(lot.id);
      if (existing) {
        existing.messages.push(msg);
      } else {
        byListing.set(lot.id, { listing: lot, messages: [msg] });
      }
    }
    return Array.from(byListing.values());
  }, [messages, listings]);

  const impact = useMemo(
    () => calculateImpactSummary(listings, reservations),
    [listings, reservations]
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onOpenAccountModal();
      return;
    }
    setSavingProfile(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: fullName.trim(),
          phone: phone.trim(),
          siteName: siteName.trim(),
          role,
        }),
      });
      const data = (await res.json()) as {
        user?: PublicUserProfile;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Could not update profile.');
      }
      onProfileUpdated(data.user, data.token);
      setFeedback({ type: 'success', text: 'Profile details updated.' });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveAlertPreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    setFeedback(null);
    try {
      const targetComp: CompartmentId | 'all' =
        prefCompartments.length === 1 ? prefCompartments[0] : 'all';
      const response = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          compartment: targetComp,
          maxRadiusKm: prefRadius,
          keyword: alertKeyword.trim(),
        }),
      });
      const payload = (await response.json()) as { alert?: NearbyAlert; error?: string };
      if (!response.ok || !payload.alert) {
        throw new Error(payload.error || 'Could not save alert preference.');
      }
      onAlertCreated(payload.alert);
      setAlertKeyword('');
      setFeedback({
        type: 'success',
        text: `Nearby material alert saved for within ${prefRadius} km.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save preferences.',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const togglePrefCompartment = (id: CompartmentId) => {
    setPrefCompartments((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <section
      id="dashboard"
      aria-label="SAVER user dashboard"
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8"
    >
      {/* Header matching uploaded dashboard/page.tsx */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {currentUser ? `Welcome, ${currentUser.name}` : 'SAVER Dashboard'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Manage your listings, saved materials, messages, gate passes, and sustainability impact.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!currentUser && (
            <button
              type="button"
              onClick={onOpenAccountModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <User className="h-4 w-4 text-[#15803d]" aria-hidden="true" />
              <span>Sign In</span>
            </button>
          )}
          <button
            type="button"
            onClick={onNavigateSell}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803d] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>New Material Listing</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border p-3.5 text-sm ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* 4 Overview Stats Cards matching uploaded dashboard/page.tsx */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Listings</span>
            <Package className="h-4 w-4 text-[#15803d]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {currentUser ? activeMyListingsCount : impact.activeLots}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{currentUser ? 'Sold Materials' : 'Gate Passes'}</span>
            <CheckCircle2 className="h-4 w-4 text-[#15803d]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {currentUser ? soldMyListingsCount : reservations.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Conversations</span>
            <MessageSquare className="h-4 w-4 text-[#15803d]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {conversationThreads.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Wishlist Items</span>
            <Bookmark className="h-4 w-4 text-[#15803d]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {wishlistListings.length}
          </p>
        </div>
      </div>

      {/* Dashboard Tab Switcher */}
      <div
        role="tablist"
        aria-label="Dashboard sections"
        className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1.5"
      >
        {(
          [
            { id: 'listings', label: `My Listings (${myListings.length})` },
            { id: 'wishlist', label: `Wishlist (${wishlistListings.length})` },
            { id: 'passes', label: `Gate Passes (${reservations.length})` },
            { id: 'messages', label: `Messages (${conversationThreads.length})` },
            { id: 'profile', label: 'Profile' },
            { id: 'alerts', label: `Nearby Alerts (${alerts.length})` },
            { id: 'impact', label: 'Environmental Impact' },
            { id: 'admin', label: 'Admin Moderation' },
          ] as Array<{ id: DashboardTab; label: string }>
        ).map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selected
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: MY LISTINGS */}
      {activeTab === 'listings' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <SellerAdminConsole
            embedded
            activeTab="seller"
            onTabChange={(next) => setActiveTab(next === 'admin' ? 'admin' : 'listings')}
            currentUser={currentUser}
            authToken={authToken}
            adminConfigured={adminConfigured}
            listings={listings}
            reviews={reviews}
            users={users}
            reservations={reservations}
            onOpenAccountModal={onOpenAccountModal}
            onAuthSuccess={onAuthSuccess}
            onListingUpdated={onListingUpdated}
            onListingDeleted={onListingDeleted}
            onReviewModerated={onReviewModerated}
          />
        </div>
      )}

      {/* TAB 2: WISHLIST */}
      {activeTab === 'wishlist' && (
        <div>
          {wishlistListings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <p className="font-semibold text-slate-900">Your wishlist is empty</p>
              <p className="mt-1 text-sm text-slate-600">
                Save interesting surplus materials while browsing to compare later.
              </p>
              <button
                type="button"
                onClick={onNavigateMarketplace}
                className="mt-4 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50"
              >
                Browse Materials
              </button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {wishlistListings.map((item) => {
                const meta = getCompartmentMeta(item.compartment);
                const price = getEffectiveUnitPrice(item);
                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white"
                  >
                    <div>
                      <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="p-4">
                        <p className="text-xs font-medium text-[#15803d]">
                          {meta.label} · {item.conditionGrade}
                        </p>
                        <h3 className="mt-1 text-base font-bold text-slate-900">{item.title}</h3>
                        <p className="mt-1 text-xs text-slate-600 tabular-nums">
                          ${price.toFixed(2)} / {item.unit} · {item.quantityAvailable} {item.unit}{' '}
                          left
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2 border-t border-slate-100 px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onOpenListingModal(item, 'reserve')}
                        className="flex-1 rounded-lg bg-[#15803d] px-3 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
                      >
                        Reserve / Chat
                      </button>
                      <button
                        type="button"
                        onClick={() => onLocateListingOnMap(item.id)}
                        aria-label={`View ${item.title} on live map`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Map</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSaved(item.id)}
                        className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Remove
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CONFIRMED GATE PASSES */}
      {activeTab === 'passes' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-[#15803d]" aria-hidden="true" />
              <h3 className="text-lg font-semibold text-slate-900">
                Confirmed Pickup Gate Passes
              </h3>
            </div>
          </div>

          {reservations.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-slate-900">No gate passes issued yet.</p>
              <p className="mt-1 text-xs text-slate-600">
                Reserve any surplus lot in Marketplace to generate an instant pickup pass.
              </p>
              <button
                type="button"
                onClick={onNavigateMarketplace}
                className="mt-4 rounded-lg bg-[#15803d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
              >
                Explore Materials
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {reservations.map((res) => {
                const compMeta = getCompartmentMeta(res.compartment);
                return (
                  <div
                    key={res.id}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-xs text-slate-500">
                        <span className="font-mono font-bold text-[#15803d]">{res.orderCode}</span>{' '}
                        ·{' '}
                        {res.deliveryMethod === 'mini-truck'
                          ? 'Mini-Truck Dispatch'
                          : 'Self-Pickup'}
                      </p>
                      <h4 className="mt-1 text-sm font-bold text-slate-900">{res.materialTitle}</h4>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {compMeta.label} · Receiving site: {res.buyerSiteName} · Pickup:{' '}
                        {res.pickupAddress}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs shrink-0">
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {res.quantityReserved} {res.unit} · ${res.totalPaid.toFixed(2)}
                      </span>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&origin=${buyerLocation.lat},${buyerLocation.lng}&destination=${res.lat},${res.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-[#15803d] hover:bg-emerald-50"
                      >
                        <Navigation className="h-3 w-3" aria-hidden="true" />
                        <span>Route</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: MESSAGES */}
      {activeTab === 'messages' && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Direct buyer &amp; seller conversations linked to material listings.
          </p>
          {conversationThreads.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
              No messages yet. Message a seller from any product card to ask about condition or
              pickup.
            </div>
          ) : (
            <div className="space-y-2.5">
              {conversationThreads.map(({ listing, messages: threadMsgs }) => {
                const latest = threadMsgs[threadMsgs.length - 1];
                return (
                  <button
                    key={listing.id}
                    type="button"
                    onClick={() => onOpenListingModal(listing, 'chat')}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">
                        {listing.ownerName} · {listing.siteName}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-[#15803d]">{listing.title}</p>
                      {latest && (
                        <p className="mt-1 truncate text-xs text-slate-600">
                          {latest.senderName}: {latest.text}
                        </p>
                      )}
                    </div>
                    <span className="ml-4 shrink-0 text-xs font-semibold text-slate-500 tabular-nums">
                      {threadMsgs.length} {threadMsgs.length === 1 ? 'msg' : 'msgs'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: PROFILE SETTINGS */}
      {activeTab === 'profile' && (
        <div className="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h3 className="text-lg font-semibold text-slate-900">Profile Settings</h3>
          {!currentUser ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                Sign in or create an account to save your contractor profile, manage listings, and
                verify purchases.
              </p>
              <button
                type="button"
                onClick={onOpenAccountModal}
                className="rounded-lg bg-[#15803d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534]"
              >
                Sign In / Create Account
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="dash-prof-name" className="block text-xs font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  id="dash-prof-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803d] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="dash-prof-email" className="block text-xs font-medium text-slate-700">
                  Email
                </label>
                <input
                  id="dash-prof-email"
                  type="email"
                  value={currentUser.email}
                  disabled
                  className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="dash-prof-phone" className="block text-xs font-medium text-slate-700">
                  Phone Number
                </label>
                <input
                  id="dash-prof-phone"
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98450 11223"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803d] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="dash-prof-site" className="block text-xs font-medium text-slate-700">
                  Neighborhood / Build Site
                </label>
                <input
                  id="dash-prof-site"
                  type="text"
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  placeholder="Indiranagar, Bengaluru"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803d] focus:outline-none"
                />
              </div>

              {currentUser.role !== 'admin' && (
                <div className="space-y-1.5">
                  <label htmlFor="dash-prof-role" className="block text-xs font-medium text-slate-700">
                    Active Marketplace Mode
                  </label>
                  <select
                    id="dash-prof-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803d] focus:outline-none"
                  >
                    <option value="both">Both Buyer &amp; Seller</option>
                    <option value="buyer">Buyer Only</option>
                    <option value="seller">Seller Only</option>
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-lg bg-[#15803d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
              >
                {savingProfile && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Save Profile</span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 6: NEARBY ALERTS */}
      {activeTab === 'alerts' && (
        <form
          onSubmit={handleSaveAlertPreferences}
          className="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 space-y-5"
        >
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-[#15803d]" aria-hidden="true" />
            <h3 className="text-lg font-semibold text-slate-900">
              Nearby Material Alert Preferences
            </h3>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dash-alert-radius" className="block text-xs font-medium text-slate-700">
              Preferred Alert Distance
            </label>
            <select
              id="dash-alert-radius"
              value={prefRadius}
              onChange={(e) => setPrefRadius(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803d] focus:outline-none"
            >
              <option value={5}>Within 5 KM</option>
              <option value={10}>Within 10 KM</option>
              <option value={15}>Within 15 KM</option>
              <option value={20}>Within 20 KM</option>
            </select>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700">
              Preferred Material Categories
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              {COMPARTMENTS.map((comp) => (
                <label
                  key={comp.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-2.5 text-sm text-slate-800 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={prefCompartments.includes(comp.id)}
                    onChange={() => togglePrefCompartment(comp.id)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#15803d]"
                  />
                  <span>{comp.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="dash-alert-kw" className="block text-xs font-medium text-slate-700">
              Optional Material Keyword
            </label>
            <input
              id="dash-alert-kw"
              type="text"
              value={alertKeyword}
              onChange={(e) => setAlertKeyword(e.target.value)}
              placeholder="e.g. cement, tiles, rebar"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803d] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingPrefs}
            className="inline-flex items-center gap-2 rounded-lg bg-[#15803d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
          >
            {savingPrefs && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>Save Alert Preferences</span>
          </button>

          {alerts.length > 0 && (
            <div className="border-t border-slate-100 pt-4 space-y-2">
              <p className="text-xs font-semibold text-slate-700">Active Alerts ({alerts.length})</p>
              <div className="space-y-1.5 text-xs text-slate-600">
                {alerts.slice(0, 4).map((a) => (
                  <p key={a.id}>
                    Within {a.maxRadiusKm} km ·{' '}
                    {a.compartment === 'all' ? 'All Categories' : getCompartmentMeta(a.compartment).label}
                    {a.keyword ? ` · "${a.keyword}"` : ''}
                  </p>
                ))}
              </div>
            </div>
          )}
        </form>
      )}

      {/* TAB 7: ENVIRONMENTAL IMPACT */}
      {activeTab === 'impact' && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Leaf className="h-5 w-5 text-[#15803d]" aria-hidden="true" />
              <h3 className="text-lg font-semibold text-emerald-950">
                Completed Material Reuse Impact
              </h3>
            </div>
            <span className="text-xs font-semibold text-[#15803d]">
              Verified Surplus Ledger
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-emerald-200 bg-white p-4">
              <p className="text-xs text-slate-500">Completed Exchanges</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {reservations.length}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-white p-4">
              <p className="text-xs text-slate-500">Waste Diverted</p>
              <p className="mt-1 text-2xl font-bold text-[#15803d] tabular-nums">
                {impact.kgDiverted} kg
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-white p-4">
              <p className="text-xs text-slate-500">CO₂ Embodied Saved</p>
              <p className="mt-1 text-2xl font-bold text-[#15803d] tabular-nums">
                {impact.co2SavedKg} kg
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-white p-4">
              <p className="text-xs text-slate-500">Buyer Savings</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                ${impact.totalSavedByBuyers.toFixed(0)}
              </p>
            </div>
          </div>

          <p className="flex items-center gap-1.5 text-xs text-emerald-900/80">
            <Recycle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Calculated from completed surplus material reservations and local reuse dispatches.
          </p>
        </div>
      )}

      {/* TAB 8: ADMIN MODERATION */}
      {activeTab === 'admin' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
            <Shield className="h-5 w-5 text-[#15803d]" aria-hidden="true" />
            <h3 className="text-lg font-semibold text-slate-900">
              Admin &amp; Moderation Dashboard
            </h3>
          </div>
          <SellerAdminConsole
            embedded
            activeTab="admin"
            onTabChange={(next) => setActiveTab(next === 'admin' ? 'admin' : 'listings')}
            currentUser={currentUser}
            authToken={authToken}
            adminConfigured={adminConfigured}
            listings={listings}
            reviews={reviews}
            users={users}
            reservations={reservations}
            onOpenAccountModal={onOpenAccountModal}
            onAuthSuccess={onAuthSuccess}
            onListingUpdated={onListingUpdated}
            onListingDeleted={onListingDeleted}
            onReviewModerated={onReviewModerated}
          />
        </div>
      )}
    </section>
  );
};
