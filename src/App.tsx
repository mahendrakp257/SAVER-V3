import { useCallback, useEffect, useState } from 'react';
import { AppOptionsView } from './components/AppOptionsView';
import { IntroStage } from './components/intro/IntroStage';
import { getIntroStateAtTime, INTRO_TIMELINE, IntroFrameState } from './intro/timeline';
import {
  ListingMessage,
  MaterialListing,
  NearbyAlert,
  PublicUserProfile,
  ReservationRecord,
  SellerReview,
} from './marketplace/types';

const SAVED_STORAGE_KEY = 'saver_saved_listing_ids';

function shouldAutostartOptions(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

function loadSavedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

export function App() {
  const autostart = shouldAutostartOptions();
  const [showIntro, setShowIntro] = useState<boolean>(() => !autostart);
  const [replayTrigger, setReplayTrigger] = useState<number>(0);
  const [introFrame, setIntroFrame] = useState<IntroFrameState>(() =>
    getIntroStateAtTime(autostart ? INTRO_TIMELINE.openEndMs : 0)
  );

  // Tier 1 / Tier 2 Google Maps Platform Demo Key quota state
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(false);

  // Marketplace live store state
  const [listings, setListings] = useState<MaterialListing[]>([]);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [messages, setMessages] = useState<ListingMessage[]>([]);
  const [alerts, setAlerts] = useState<NearbyAlert[]>([]);
  const [reviews, setReviews] = useState<SellerReview[]>([]);
  const [users, setUsers] = useState<PublicUserProfile[]>([]);
  const [adminConfigured, setAdminConfigured] = useState<boolean>(false);
  const [savedIds, setSavedIds] = useState<string[]>(loadSavedIds);
  const [loadingMarketplace, setLoadingMarketplace] = useState<boolean>(true);
  const [marketplaceError, setMarketplaceError] = useState<string | null>(null);

  // Auth session state (Bearer token stored strictly in React memory)
  const [currentUser, setCurrentUser] = useState<PublicUserProfile | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);

  useEffect(() => {
    const handleQuota = () => {
      setQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuota);
    };
  }, []);

  const fetchMarketplace = useCallback(async () => {
    setLoadingMarketplace(true);
    setMarketplaceError(null);
    try {
      const response = await fetch('/api/listings');
      if (!response.ok) {
        throw new Error('Could not load surplus material listings.');
      }
      const data = (await response.json()) as {
        listings?: MaterialListing[];
        reservations?: ReservationRecord[];
        messages?: ListingMessage[];
        alerts?: NearbyAlert[];
        reviews?: SellerReview[];
        users?: PublicUserProfile[];
        adminConfigured?: boolean;
      };
      setListings(Array.isArray(data.listings) ? data.listings : []);
      setReservations(Array.isArray(data.reservations) ? data.reservations : []);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      setAlerts(Array.isArray(data.alerts) ? data.alerts : []);
      setReviews(Array.isArray(data.reviews) ? data.reviews : []);
      setUsers(Array.isArray(data.users) ? data.users : []);
      setAdminConfigured(Boolean(data.adminConfigured));
    } catch (err: unknown) {
      setMarketplaceError(
        err instanceof Error ? err.message : 'Unable to reach marketplace server.'
      );
    } finally {
      setLoadingMarketplace(false);
    }
  }, []);

  useEffect(() => {
    void fetchMarketplace();
  }, [fetchMarketplace]);

  const handleAuthSuccess = useCallback(
    (user: PublicUserProfile, token: string, adminNowConfigured?: boolean) => {
      setCurrentUser(user);
      setAuthToken(token);
      if (adminNowConfigured !== undefined) {
        setAdminConfigured(adminNowConfigured);
      }
      if (user.role !== 'admin') {
        setUsers((prev) =>
          prev.some((u) => u.id === user.id) ? prev : [user, ...prev]
        );
      }
    },
    []
  );

  const handleProfileUpdated = useCallback((user: PublicUserProfile, token: string) => {
    setCurrentUser(user);
    setAuthToken(token);
    setUsers((prev) => prev.map((u) => (u.id === user.id ? user : u)));
  }, []);

  const handleSignOut = useCallback(() => {
    setCurrentUser(null);
    setAuthToken(null);
  }, []);

  const handleListingDeployed = useCallback((listing: MaterialListing) => {
    setListings((prev) => [listing, ...prev]);
  }, []);

  const handleListingUpdated = useCallback((updatedListing: MaterialListing) => {
    setListings((prev) =>
      prev.map((item) => (item.id === updatedListing.id ? updatedListing : item))
    );
  }, []);

  const handleListingDeleted = useCallback((listingId: string) => {
    setListings((prev) => prev.filter((item) => item.id !== listingId));
  }, []);

  const handleReservationCreated = useCallback(
    (updatedListing: MaterialListing, reservation: ReservationRecord) => {
      setListings((prev) =>
        prev.map((item) => (item.id === updatedListing.id ? updatedListing : item))
      );
      setReservations((prev) => [reservation, ...prev]);
    },
    []
  );

  const handleMessageSent = useCallback((message: ListingMessage) => {
    setMessages((prev) => [...prev, message]);
  }, []);

  const handleAlertCreated = useCallback((alert: NearbyAlert) => {
    setAlerts((prev) => [alert, ...prev]);
  }, []);

  const handleListingReported = useCallback((updatedListing: MaterialListing) => {
    setListings((prev) =>
      prev.map((item) => (item.id === updatedListing.id ? updatedListing : item))
    );
  }, []);

  const handleReviewSubmitted = useCallback(
    (review: SellerReview, updatedListing: MaterialListing) => {
      setReviews((prev) => [review, ...prev]);
      setListings((prev) =>
        prev.map((item) => (item.id === updatedListing.id ? updatedListing : item))
      );
    },
    []
  );

  const handleReviewReported = useCallback((updatedReview: SellerReview) => {
    setReviews((prev) =>
      prev.map((rev) => (rev.id === updatedReview.id ? updatedReview : rev))
    );
  }, []);

  const handleReviewModerated = useCallback(
    (updatedReview: SellerReview, updatedListing?: MaterialListing) => {
      setReviews((prev) =>
        prev.map((rev) => (rev.id === updatedReview.id ? updatedReview : rev))
      );
      if (updatedListing) {
        setListings((prev) =>
          prev.map((item) => (item.id === updatedListing.id ? updatedListing : item))
        );
      }
    },
    []
  );

  const handleToggleSaved = useCallback((listingId: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(listingId)
        ? prev.filter((id) => id !== listingId)
        : [listingId, ...prev];
      try {
        window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues cleanly
      }
      return next;
    });
  }, []);

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
  }, []);

  const handleSkipIntro = useCallback(() => {
    setIntroFrame(getIntroStateAtTime(INTRO_TIMELINE.openEndMs));
    setShowIntro(false);
  }, []);

  const handleReplayIntro = useCallback(() => {
    setIntroFrame(getIntroStateAtTime(0));
    setReplayTrigger((count) => count + 1);
    setShowIntro(true);
  }, []);

  const interfaceRiseProgress = showIntro ? introFrame.interfaceRiseProgress : 1;
  const boxesFallProgress = showIntro ? introFrame.boxesFallProgress : 1;
  const boxesOpenProgress = showIntro ? introFrame.boxesOpenProgress : 1;
  const chromeRevealProgress = showIntro ? introFrame.chromeRevealProgress : 1;

  return (
    <div
      data-state={showIntro ? introFrame.phase : 'options'}
      className={`relative min-h-screen ${
        showIntro ? 'bg-[#06070B] text-white' : 'bg-[#f4f6f8] text-[#172536]'
      }`}
    >
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Deep midnight navy backdrop shown behind buildings during IntroStage */}
      {showIntro && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_52%_42%,rgba(16,32,92,0.72)_0%,rgba(9,15,42,0.92)_48%,rgba(6,7,11,1)_100%)]"
        />
      )}

      {/* Rising Interface: catches falling boxes, then opens into full SAVER Marketplace */}
      <AppOptionsView
        onReplayIntro={handleReplayIntro}
        visible={!showIntro}
        interfaceRiseProgress={interfaceRiseProgress}
        boxesFallProgress={boxesFallProgress}
        boxesOpenProgress={boxesOpenProgress}
        chromeRevealProgress={chromeRevealProgress}
        listings={listings}
        reservations={reservations}
        messages={messages}
        alerts={alerts}
        reviews={reviews}
        users={users}
        adminConfigured={adminConfigured}
        currentUser={currentUser}
        authToken={authToken}
        savedIds={savedIds}
        loadingMarketplace={loadingMarketplace}
        marketplaceError={marketplaceError}
        onRetryLoad={fetchMarketplace}
        onAuthSuccess={handleAuthSuccess}
        onProfileUpdated={handleProfileUpdated}
        onSignOut={handleSignOut}
        onListingDeployed={handleListingDeployed}
        onListingUpdated={handleListingUpdated}
        onListingDeleted={handleListingDeleted}
        onReservationCreated={handleReservationCreated}
        onMessageSent={handleMessageSent}
        onAlertCreated={handleAlertCreated}
        onListingReported={handleListingReported}
        onReviewSubmitted={handleReviewSubmitted}
        onReviewReported={handleReviewReported}
        onReviewModerated={handleReviewModerated}
        onToggleSaved={handleToggleSaved}
      />

      {/* Panoramic 2-Building Egyptian Blue Intro World */}
      {showIntro && (
        <IntroStage
          frame={introFrame}
          onFrame={setIntroFrame}
          isActive={showIntro}
          replayTrigger={replayTrigger}
          onComplete={handleIntroComplete}
          onSkip={handleSkipIntro}
        />
      )}
    </div>
  );
}

export default App;
