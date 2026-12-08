import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  EyeOff,
  PackageCheck,
  Shield,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { COMPARTMENTS, formatInr, getCompartmentMeta } from '../../marketplace/logic';
import {
  ConditionGrade,
  ListingStatus,
  MaterialListing,
  PublicUserProfile,
  ReservationRecord,
  SellerReview,
} from '../../marketplace/types';

interface SellerAdminConsoleProps {
  activeTab: 'seller' | 'admin';
  onTabChange: (tab: 'seller' | 'admin') => void;
  embedded?: boolean;
  currentUser: PublicUserProfile | null;
  authToken: string | null;
  adminConfigured: boolean;
  listings: MaterialListing[];
  reviews: SellerReview[];
  users: PublicUserProfile[];
  reservations: ReservationRecord[];
  onOpenAccountModal: () => void;
  onAuthSuccess: (user: PublicUserProfile, token: string, adminNowConfigured?: boolean) => void;
  onListingUpdated: (listing: MaterialListing) => void;
  onListingDeleted: (listingId: string) => void;
  onReviewModerated: (review: SellerReview, updatedListing?: MaterialListing) => void;
}

export const SellerAdminConsole: React.FC<SellerAdminConsoleProps> = ({
  activeTab,
  onTabChange,
  embedded = false,
  currentUser,
  authToken,
  adminConfigured,
  listings,
  reviews,
  users,
  reservations,
  onOpenAccountModal,
  onAuthSuccess,
  onListingUpdated,
  onListingDeleted,
  onReviewModerated,
}) => {
  // Inline Seller Editing State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState<number>(0);
  const [editQty, setEditQty] = useState<number>(0);
  const [editCondition, setEditCondition] = useState<ConditionGrade>('Brand New');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [consoleFeedback, setConsoleFeedback] = useState<string | null>(null);
  const [consoleError, setConsoleError] = useState<string | null>(null);

  // Admin Claim / Login State
  const [adminPasscode, setAdminPasscode] = useState('');
  const [adminDisplayName, setAdminDisplayName] = useState('Marketplace Moderator');
  const [adminBusy, setAdminBusy] = useState(false);

  const myListings = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return listings;
    return listings.filter((item) => item.ownerUserId === currentUser.id);
  }, [listings, currentUser]);

  const reportedListings = useMemo(
    () => listings.filter((item) => (item.reportCount ?? 0) > 0),
    [listings]
  );

  const flaggedReviews = useMemo(
    () => reviews.filter((rev) => (rev.reportCount ?? 0) > 0 || rev.status === 'hidden'),
    [reviews]
  );

  const categoryBreakdown = useMemo(() => {
    return COMPARTMENTS.map((comp) => ({
      ...comp,
      count: listings.filter((l) => l.compartment === comp.id).length,
    }));
  }, [listings]);

  const handleQuickDemoSeller = async () => {
    setConsoleError(null);
    try {
      const res = await fetch('/api/auth/demo-session', { method: 'POST' });
      const data = (await res.json()) as {
        user?: PublicUserProfile;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Could not sign in as demo seller.');
      }
      onAuthSuccess(data.user, data.token);
      setConsoleFeedback(`Signed in as ${data.user.name}. Your site listings are ready below.`);
    } catch (err: unknown) {
      setConsoleError(err instanceof Error ? err.message : 'Unable to start demo session.');
    }
  };

  const startEditing = (item: MaterialListing) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditPrice(item.sellingPricePerUnit);
    setEditQty(item.quantityAvailable);
    setEditCondition(item.conditionGrade);
    setConsoleError(null);
  };

  const handleSaveEdit = async (itemId: string) => {
    if (!authToken) return;
    setBusyId(itemId);
    setConsoleError(null);
    setConsoleFeedback(null);
    try {
      const res = await fetch(`/api/listings/${itemId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title: editTitle.trim(),
          sellingPricePerUnit: editPrice,
          quantityAvailable: editQty,
          conditionGrade: editCondition,
        }),
      });
      const data = (await res.json()) as { listing?: MaterialListing; error?: string };
      if (!res.ok || !data.listing) {
        throw new Error(data.error || 'Failed to update listing.');
      }
      onListingUpdated(data.listing);
      setEditingId(null);
      setConsoleFeedback(`Updated "${data.listing.title}".`);
    } catch (err: unknown) {
      setConsoleError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSetStatus = async (item: MaterialListing, status: ListingStatus) => {
    if (!authToken) return;
    setBusyId(item.id);
    setConsoleError(null);
    setConsoleFeedback(null);
    try {
      const res = await fetch(`/api/listings/${item.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          status,
          quantityAvailable:
            status === 'available' && item.quantityAvailable === 0
              ? 1
              : item.quantityAvailable,
        }),
      });
      const data = (await res.json()) as { listing?: MaterialListing; error?: string };
      if (!res.ok || !data.listing) {
        throw new Error(data.error || 'Could not change status.');
      }
      onListingUpdated(data.listing);
      setConsoleFeedback(`Marked "${data.listing.title}" as ${status}.`);
    } catch (err: unknown) {
      setConsoleError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteListing = async (itemId: string, title: string) => {
    if (!authToken) return;
    setBusyId(itemId);
    setConsoleError(null);
    setConsoleFeedback(null);
    try {
      const res = await fetch(`/api/listings/${itemId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = (await res.json()) as { deletedId?: string; error?: string };
      if (!res.ok || !data.deletedId) {
        throw new Error(data.error || 'Failed to remove listing.');
      }
      onListingDeleted(data.deletedId);
      setConsoleFeedback(`Removed "${title}" from marketplace.`);
    } catch (err: unknown) {
      setConsoleError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClaimOrLoginAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminBusy(true);
    setConsoleError(null);
    setConsoleFeedback(null);
    try {
      const endpoint = adminConfigured ? '/api/auth/admin-login' : '/api/auth/claim-admin';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passcode: adminPasscode,
          name: adminDisplayName,
        }),
      });
      const data = (await res.json()) as {
        user?: PublicUserProfile;
        token?: string;
        adminConfigured?: boolean;
        error?: string;
      };
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Admin verification failed.');
      }
      onAuthSuccess(data.user, data.token, data.adminConfigured ?? true);
      setAdminPasscode('');
      setConsoleFeedback(
        adminConfigured
          ? 'Signed in to SAVER Admin Moderation.'
          : 'Admin passcode claimed and saved on server.'
      );
    } catch (err: unknown) {
      setConsoleError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleClearListingReports = async (listingId: string) => {
    if (!authToken) return;
    setBusyId(listingId);
    setConsoleError(null);
    try {
      const res = await fetch(`/api/admin/listings/${listingId}/clear-reports`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as { listing?: MaterialListing; error?: string };
      if (!res.ok || !data.listing) {
        throw new Error(data.error || 'Could not clear flags.');
      }
      onListingUpdated(data.listing);
      setConsoleFeedback(`Cleared report flags on "${data.listing.title}".`);
    } catch (err: unknown) {
      setConsoleError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleModerateReview = async (reviewId: string, action: 'dismiss' | 'hide') => {
    if (!authToken) return;
    setBusyId(reviewId);
    setConsoleError(null);
    try {
      const res = await fetch(`/api/admin/reviews/${reviewId}/moderate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as {
        review?: SellerReview;
        listing?: MaterialListing;
        error?: string;
      };
      if (!res.ok || !data.review) {
        throw new Error(data.error || 'Could not moderate review.');
      }
      onReviewModerated(data.review, data.listing);
      setConsoleFeedback(
        action === 'hide' ? 'Hidden inappropriate review and recalculated rating.' : 'Dismissed review flag.'
      );
    } catch (err: unknown) {
      setConsoleError(err instanceof Error ? err.message : 'Moderation failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section
      id="my-listings"
      aria-label="Seller management and admin moderation console"
      className={
        embedded
          ? 'pt-2'
          : 'rounded-xl border border-slate-200 bg-white p-5 sm:p-7'
      }
    >
      {!embedded && (
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#15803d]">
              Listing Lifecycle &amp; Trust Moderation
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {activeTab === 'seller' ? 'Manage Your Surplus Listings' : 'Admin & Moderation Dashboard'}
            </h2>
          </div>

          <div role="tablist" aria-label="Management views" className="flex flex-wrap gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'seller'}
              onClick={() => onTabChange('seller')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'seller'
                  ? 'border-[#15803d] bg-[#eef7f1] text-[#15803d]'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>My Listings ({myListings.length})</span>
            </button>

            <button
              id="admin"
              type="button"
              role="tab"
              aria-selected={activeTab === 'admin'}
              onClick={() => onTabChange('admin')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'admin'
                  ? 'border-[#15803d] bg-[#eef7f1] text-[#15803d]'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Admin Dashboard
                {reportedListings.length + flaggedReviews.length > 0
                  ? ` (${reportedListings.length + flaggedReviews.length} flagged)`
                  : ''}
              </span>
            </button>
          </div>
        </div>
      )}

      {consoleFeedback && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-[#eef7f1] px-3.5 py-2.5 text-xs text-emerald-950"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803d]" aria-hidden="true" />
          <span>{consoleFeedback}</span>
        </div>
      )}
      {consoleError && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
        >
          {consoleError}
        </div>
      )}

      {/* TAB 1: SELLER LISTING MANAGEMENT */}
      {activeTab === 'seller' ? (
        !currentUser ? (
          <div className="mt-2 flex flex-col items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-bold text-slate-900">
                Sign in to edit prices, mark lots as sold, or remove listings
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Every seller profile can deploy surplus materials, respond to buyers, and manage availability status.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleQuickDemoSeller()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] whitespace-nowrap"
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In as Demo Seller</span>
              </button>
              <button
                type="button"
                onClick={onOpenAccountModal}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                Email Sign In / Register
              </button>
            </div>
          </div>
        ) : myListings.length === 0 ? (
          <div className="mt-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <p className="text-sm font-semibold text-slate-900">
              No surplus lots deployed under {currentUser.name} yet.
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Switch to Sell to scan and deploy your leftover site materials—they will appear here for live price editing and status updates.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {myListings.map((item) => {
              const compMeta = getCompartmentMeta(item.compartment);
              const isEditing = editingId === item.id;
              const status = item.status ?? 'available';
              const isBusy = busyId === item.id;

              return (
                <div key={item.id} className="py-4 first:pt-1 last:pb-1">
                  {isEditing ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-5">
                        <label className="block text-[11px] font-medium text-slate-700">Material Title</label>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-medium text-slate-700">Price (₹)</label>
                        <input
                          type="number"
                          step="1"
                          min={0}
                          value={editPrice}
                          onChange={(e) => setEditPrice(Math.max(0, Number(e.target.value) || 0))}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 tabular-nums focus:border-[#15803d] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-medium text-slate-700">Quantity</label>
                        <input
                          type="number"
                          min={0}
                          value={editQty}
                          onChange={(e) => setEditQty(Math.max(0, Number(e.target.value) || 0))}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 tabular-nums focus:border-[#15803d] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-medium text-slate-700">Condition</label>
                        <select
                          value={editCondition}
                          onChange={(e) => setEditCondition(e.target.value as ConditionGrade)}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                        >
                          <option value="Brand New">Brand New</option>
                          <option value="Unused Surplus">Unused Surplus</option>
                          <option value="Slightly Used">Slightly Used</option>
                          <option value="Reusable">Reusable</option>
                        </select>
                      </div>
                      <div className="flex justify-end gap-2 sm:col-span-12">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleSaveEdit(item.id)}
                          className="rounded-lg bg-[#15803d] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
                        >
                          {isBusy ? 'Saving...' : 'Save Changes'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3.5">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-14 w-20 shrink-0 rounded-lg border border-slate-200 object-cover"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-semibold text-[#15803d]">{compMeta.label}</span>
                            <span className="text-slate-500">· {item.conditionGrade}</span>
                            <span
                              className={`font-semibold uppercase ${
                                status === 'available'
                                  ? 'text-[#15803d]'
                                  : 'text-amber-700'
                              }`}
                            >
                              · {status}
                            </span>
                          </div>
                          <h3 className="mt-0.5 text-sm font-bold text-slate-900">{item.title}</h3>
                          <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                            {formatInr(item.sellingPricePerUnit)}/{item.unit} ·{' '}
                            {item.quantityAvailable} {item.unit} left · {item.siteName}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditing(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3 w-3" aria-hidden="true" />
                          <span>Edit</span>
                        </button>

                        {status === 'available' ? (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSetStatus(item, 'sold')}
                              className="rounded-lg border border-emerald-200 bg-[#eef7f1] px-3 py-1.5 text-xs font-semibold text-[#15803d] hover:bg-emerald-100 disabled:opacity-50"
                            >
                              Mark Sold
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSetStatus(item, 'unavailable')}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Pause
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleSetStatus(item, 'available')}
                            className="rounded-lg border border-emerald-200 bg-[#eef7f1] px-3 py-1.5 text-xs font-semibold text-[#15803d] hover:bg-emerald-100"
                          >
                            Relist Available
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteListing(item.id, item.title)}
                          aria-label={`Delete ${item.title}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : /* TAB 2: ADMIN & MODERATION DASHBOARD */
      currentUser?.role !== 'admin' ? (
        <form
          onSubmit={handleClaimOrLoginAdmin}
          className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-5"
        >
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#15803d]" aria-hidden="true" />
            <div className="flex-1">
              <h3 className="text-sm font-bold text-slate-900">
                {adminConfigured
                  ? 'Sign In to Admin Moderation Desk'
                  : 'First-Run Admin Setup: Claim Moderator Passcode'}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                {adminConfigured
                  ? 'Enter your platform admin passcode to review reported listings, moderate flagged reviews, and audit registered accounts.'
                  : 'No admin passcode is configured yet. Set the initial moderator passcode now to unlock the Admin Dashboard (or configure SAVER_ADMIN_PASSCODE in Settings > Secrets).'}
              </p>

              <div className="mt-4 flex flex-wrap items-end gap-3">
                {!adminConfigured && (
                  <div className="w-full sm:w-56">
                    <label htmlFor="admin-name" className="block text-xs font-medium text-slate-700">
                      Moderator Name
                    </label>
                    <input
                      id="admin-name"
                      type="text"
                      value={adminDisplayName}
                      onChange={(e) => setAdminDisplayName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803d] focus:outline-none"
                    />
                  </div>
                )}

                <div className="w-full sm:w-64">
                  <label htmlFor="admin-passcode" className="block text-xs font-medium text-slate-700">
                    {adminConfigured ? 'Admin Passcode' : 'Create Admin Passcode (min 6 chars)'}
                  </label>
                  <input
                    id="admin-passcode"
                    type="password"
                    required
                    minLength={6}
                    value={adminPasscode}
                    onChange={(e) => setAdminPasscode(e.target.value)}
                    placeholder="Enter moderator passcode"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803d] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={adminBusy}
                  className="rounded-lg bg-[#15803d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60 whitespace-nowrap"
                >
                  {adminBusy
                    ? 'Verifying...'
                    : adminConfigured
                      ? 'Unlock Admin Dashboard'
                      : 'Claim Admin Access'}
                </button>
              </div>
            </div>
          </div>
        </form>
      ) : (
        <div className="mt-2 space-y-6">
          {/* Platform Summary Strip */}
          <div className="grid grid-cols-2 gap-4 border-b border-slate-200 pb-5 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-slate-500">Registered Accounts</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">{users.length}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Total Listings</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">
                {listings.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Reported Lots</p>
              <p className="mt-1 text-xl font-extrabold text-amber-700 tabular-nums">
                {reportedListings.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Gate Passes Issued</p>
              <p className="mt-1 text-xl font-extrabold text-[#15803d] tabular-nums">
                {reservations.length}
              </p>
            </div>
          </div>

          {/* Reported & Suspicious Listings Queue */}
          <div className="border-b border-slate-200 pb-5">
            <h3 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span>Reported &amp; Suspicious Listings ({reportedListings.length})</span>
            </h3>
            {reportedListings.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No misleading listing reports open. Buyers can flag suspicious lots inside any listing modal.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {reportedListings.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {item.title}{' '}
                        <span className="text-amber-800">({item.reportCount} report{item.reportCount === 1 ? '' : 's'})</span>
                      </p>
                      <p className="mt-0.5 text-slate-600">
                        Seller: {item.ownerName} · {item.siteName}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleClearListingReports(item.id)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        Clear Flag
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDeleteListing(item.id, item.title)}
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-100"
                      >
                        Remove Listing
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Flagged Reviews Queue */}
          <div className="border-b border-slate-200 pb-5">
            <h3 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
              <EyeOff className="h-4 w-4 text-[#15803d]" aria-hidden="true" />
              <span>Flagged Reviews Queue ({flaggedReviews.length})</span>
            </h3>
            {flaggedReviews.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No inappropriate reviews flagged right now.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {flaggedReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {rev.reviewerName} → {rev.sellerName} ({rev.rating} ★)
                        {rev.status === 'hidden' ? ' · Hidden' : ` · ${rev.reportCount} report(s)`}
                      </p>
                      <p className="mt-0.5 text-slate-600">{rev.comment}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === rev.id}
                        onClick={() => void handleModerateReview(rev.id, 'dismiss')}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        Restore / Dismiss
                      </button>
                      {rev.status !== 'hidden' && (
                        <button
                          type="button"
                          disabled={busyId === rev.id}
                          onClick={() => void handleModerateReview(rev.id, 'hide')}
                          className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-100"
                        >
                          Hide Review
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Category Monitor & Registered Users Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Compartment Inventory Breakdown</h3>
              <div className="mt-3 space-y-2 text-xs">
                {categoryBreakdown.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between border-b border-slate-100 pb-1.5"
                  >
                    <span className="inline-flex items-center gap-2 text-slate-700">
                      <span
                        className="h-2 w-2 rounded-xs"
                        style={{ backgroundColor: cat.pinColor }}
                        aria-hidden="true"
                      />
                      <span>{cat.label}</span>
                    </span>
                    <span className="font-semibold text-[#15803d] tabular-nums">
                      {cat.count} {cat.count === 1 ? 'lot' : 'lots'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                <Users className="h-4 w-4 text-[#15803d]" aria-hidden="true" />
                <span>Registered Site Accounts ({users.length})</span>
              </h3>
              <div className="mt-3 max-h-56 space-y-2 overflow-y-auto text-xs">
                {users.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{user.name}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {user.siteName} · {user.email}
                      </p>
                    </div>
                    <span className="ml-2 shrink-0 text-[11px] font-semibold text-[#15803d] capitalize">
                      {user.role === 'both' ? 'Buyer & Seller' : user.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
