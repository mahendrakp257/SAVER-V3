"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Edit,
  Heart,
  Leaf,
  Loader2,
  MessageSquare,
  Package,
  PlusCircle,
  Recycle,
  Trash2,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ListingCard } from "@/components/marketplace/listing-card";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import { DISTANCE_RADIUS_OPTIONS } from "@/lib/utils/geo";
import type { ListingStatus } from "@/types";

function DashboardContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") || "listings";
  const urlError = searchParams.get("error");

  const {
    isSupabaseMode,
    user,
    categories,
    listings,
    wishlistIds,
    conversations,
    transactions,
    preferences,
    updateListing,
    deleteListing,
    updateProfile,
    updatePreferences,
    recordCompletedExchange,
  } = useApp();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(
    urlError === "admin_required"
      ? {
          type: "error",
          text: "Administrator access required. Redirected to your dashboard.",
        }
      : null
  );

  // Profile form state
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [location, setLocation] = useState(user?.location ?? "");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Preferences state
  const [prefCategories, setPrefCategories] = useState<string[]>(
    preferences.preferred_categories
  );
  const [prefRadius, setPrefRadius] = useState<number>(
    preferences.preferred_radius_km
  );
  const [nearbyEnabled, setNearbyEnabled] = useState<boolean>(
    preferences.nearby_alerts_enabled
  );
  const [wishlistEnabled, setWishlistEnabled] = useState<boolean>(
    preferences.wishlist_alerts_enabled
  );
  const [savingPrefs, setSavingPrefs] = useState(false);

  const myListings = useMemo(
    () => (user ? listings.filter((l) => l.seller_id === user.id) : []),
    [listings, user]
  );
  const activeListings = myListings.filter((l) => l.status === "active");
  const soldListings = myListings.filter((l) => l.status === "sold");
  const wishlistListings = useMemo(
    () => listings.filter((l) => wishlistIds.includes(l.id)),
    [listings, wishlistIds]
  );

  const myConversations = useMemo(
    () =>
      user
        ? conversations.filter(
            (c) => c.buyer_id === user.id || c.seller_id === user.id
          )
        : [],
    [conversations, user]
  );

  const myCompletedTxs = useMemo(
    () =>
      user
        ? transactions.filter(
            (t) =>
              t.status === "completed" &&
              (t.buyer_id === user.id || t.seller_id === user.id)
          )
        : [],
    [transactions, user]
  );

  const userImpact = useMemo(() => {
    let units = 0;
    let wasteKg = 0;
    let moneySaved = 0;

    for (const tx of myCompletedTxs) {
      units += Number(tx.quantity) || 0;
      const related = listings.find((l) => l.id === tx.listing_id);
      if (related?.estimated_weight_kg) {
        wasteKg += Number(related.estimated_weight_kg);
      }
      if (
        related?.original_price &&
        Number(related.original_price) > Number(tx.agreed_price)
      ) {
        moneySaved += Number(related.original_price) - Number(tx.agreed_price);
      }
    }
    return { units, wasteKg, moneySaved };
  }, [myCompletedTxs, listings]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Sign in to view your Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Manage your surplus listings, saved wishlist, messages, and profile.
        </p>
        <div className="flex justify-center gap-3">
          <Button asChild>
            <Link href="/auth/login?next=/dashboard">Sign In</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/auth/register">Create Account</Link>
          </Button>
        </div>
      </div>
    );
  }

  const handleStatusChange = async (
    listingId: string,
    status: ListingStatus
  ) => {
    const res = await updateListing(listingId, { status });
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error || "Update failed." });
      return;
    }

    if (status === "sold") {
      const target = listings.find((l) => l.id === listingId);
      const relatedConv = myConversations.find(
        (c) => c.listing_id === listingId && c.buyer_id !== user.id
      );
      if (target && relatedConv) {
        await recordCompletedExchange(
          listingId,
          relatedConv.buyer_id,
          target.price,
          target.quantity
        );
      }
    }

    setFeedback({
      type: "success",
      text: `Listing availability updated to ${status}.`,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    const res = await deleteListing(deleteTargetId);
    setDeleteTargetId(null);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error || "Delete failed." });
      return;
    }
    setFeedback({ type: "success", text: "Listing deleted permanently." });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setFeedback(null);
    const res = await updateProfile({
      fullName,
      phone,
      location,
      avatarFile,
    });
    setSavingProfile(false);
    setFeedback(
      res.ok
        ? { type: "success", text: "Profile details updated." }
        : { type: "error", text: res.error || "Could not update profile." }
    );
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    setFeedback(null);
    const res = await updatePreferences({
      preferred_categories: prefCategories,
      preferred_radius_km: prefRadius,
      nearby_alerts_enabled: nearbyEnabled,
      wishlist_alerts_enabled: wishlistEnabled,
    });
    setSavingPrefs(false);
    setFeedback(
      res.ok
        ? { type: "success", text: "Notification & alert preferences saved." }
        : { type: "error", text: res.error || "Could not save preferences." }
    );
  };

  const togglePrefCategory = (catId: string) => {
    setPrefCategories((prev) =>
      prev.includes(catId)
        ? prev.filter((id) => id !== catId)
        : [...prev, catId]
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Welcome, {user.full_name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage your listings, saved materials, messages, and sustainability
            impact.
          </p>
        </div>
        <Button asChild>
          <Link href="/sell">
            <PlusCircle className="h-4 w-4" />
            New Material Listing
          </Link>
        </Button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3.5 text-sm ${
            feedback.type === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {feedback.type === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Overview Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            Active Listings
            <Package className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold">{activeListings.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            Sold Materials
            <CheckCircle2 className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold">{soldListings.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            Conversations
            <MessageSquare className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold">{myConversations.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            Wishlist Items
            <Heart className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold">{wishlistListings.length}</p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="listings">My Listings</TabsTrigger>
          <TabsTrigger value="wishlist">
            Wishlist ({wishlistListings.length})
          </TabsTrigger>
          <TabsTrigger value="messages">
            Messages ({myConversations.length})
          </TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="alerts">Nearby Alerts</TabsTrigger>
          <TabsTrigger value="impact">Environmental Impact</TabsTrigger>
        </TabsList>

        {/* My Listings */}
        <TabsContent value="listings" className="space-y-4">
          {myListings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-white p-12 text-center">
              <p className="font-semibold">You haven&apos;t listed any surplus materials yet.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Post leftover tiles, cement, wood, or tools in under 2 minutes.
              </p>
              <Button asChild className="mt-4">
                <Link href="/sell">Post First Listing</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {myListings.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        item.images?.[0]?.image_url ??
                        "/images/materials/floor-tiles.jpg"
                      }
                      alt={item.title}
                      className="h-16 w-20 rounded-lg object-cover bg-muted"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/product/${item.id}`}
                          className="font-semibold hover:text-primary"
                        >
                          {item.title}
                        </Link>
                        <Badge
                          variant={
                            item.status === "active"
                              ? "success"
                              : item.status === "sold"
                              ? "secondary"
                              : "muted"
                          }
                          className="capitalize"
                        >
                          {item.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatCurrency(item.price)} · {item.quantity}{" "}
                        {item.unit} · Listed {formatDate(item.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={item.status}
                      onValueChange={(v) =>
                        handleStatusChange(item.id, v as ListingStatus)
                      }
                    >
                      <SelectTrigger className="h-9 w-[130px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="reserved">Reserved</SelectItem>
                        <SelectItem value="sold">Sold</SelectItem>
                      </SelectContent>
                    </Select>

                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/sell?edit=${item.id}`}>
                        <Edit className="h-3.5 w-3.5" />
                        Edit
                      </Link>
                    </Button>

                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setDeleteTargetId(item.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Wishlist */}
        <TabsContent value="wishlist">
          {wishlistListings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-white p-12 text-center">
              <p className="font-semibold">Your wishlist is empty</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Save interesting surplus materials while browsing to compare
                later.
              </p>
              <Button asChild className="mt-4" variant="outline">
                <Link href="/marketplace">Browse Materials</Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {wishlistListings.map((item) => (
                <ListingCard key={item.id} listing={item} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Messages preview */}
        <TabsContent value="messages" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Direct buyer &amp; seller conversations linked to material listings.
            </p>
            <Button asChild size="sm">
              <Link href="/messages">Open Full Chat Inbox</Link>
            </Button>
          </div>
          {myConversations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-white p-10 text-center text-sm text-muted-foreground">
              No messages yet. Message a seller from any product page to ask
              about condition or pickup.
            </div>
          ) : (
            <div className="space-y-2">
              {myConversations.map((conv) => {
                const otherParty =
                  conv.buyer_id === user.id ? conv.seller : conv.buyer;
                return (
                  <Link
                    key={conv.id}
                    href={`/messages?conversation=${conv.id}`}
                    className="flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted/50"
                  >
                    <div>
                      <p className="font-semibold text-sm">
                        {otherParty?.full_name ?? "Marketplace User"}{" "}
                        {conv.unread_count ? (
                          <Badge variant="success" className="ml-2">
                            {conv.unread_count} new
                          </Badge>
                        ) : null}
                      </p>
                      <p className="text-xs text-primary mt-0.5">
                        {conv.listing?.title ?? "Material inquiry"}
                      </p>
                      {conv.last_message && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                          {conv.last_message.content}
                        </p>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(conv.last_message_at)}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Profile */}
        <TabsContent value="profile">
          <form
            onSubmit={handleSaveProfile}
            className="max-w-xl rounded-2xl border border-border bg-card p-6 space-y-4"
          >
            <h2 className="text-lg font-semibold">Profile Settings</h2>
            <div className="space-y-1.5">
              <Label htmlFor="prof-name">Full Name</Label>
              <Input
                id="prof-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prof-email">Email</Label>
              <Input id="prof-email" value={user.email} disabled />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prof-phone">Phone Number</Label>
              <Input
                id="prof-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98450 11223"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prof-loc">Neighborhood / Area</Label>
              <Input
                id="prof-loc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Indiranagar, Bengaluru"
              />
            </div>
            {isSupabaseMode && (
              <div className="space-y-1.5">
                <Label htmlFor="prof-avatar">Profile Picture</Label>
                <Input
                  id="prof-avatar"
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setAvatarFile(e.target.files?.[0] ?? null)
                  }
                />
              </div>
            )}
            <Button type="submit" disabled={savingProfile}>
              {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Profile
            </Button>
          </form>
        </TabsContent>

        {/* Alerts & Preferences */}
        <TabsContent value="alerts">
          <form
            onSubmit={handleSavePreferences}
            className="max-w-xl rounded-2xl border border-border bg-card p-6 space-y-5"
          >
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">
                Nearby Material Alert Preferences
              </h2>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border p-4">
              <div>
                <p className="text-sm font-medium">Nearby Material Alerts</p>
                <p className="text-xs text-muted-foreground">
                  Get notified when matching categories are posted within your
                  preferred distance.
                </p>
              </div>
              <Switch
                checked={nearbyEnabled}
                onCheckedChange={setNearbyEnabled}
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border p-4">
              <div>
                <p className="text-sm font-medium">Wishlist Updates</p>
                <p className="text-xs text-muted-foreground">
                  Receive notifications when saved items change status or price.
                </p>
              </div>
              <Switch
                checked={wishlistEnabled}
                onCheckedChange={setWishlistEnabled}
              />
            </div>

            <div className="space-y-2">
              <Label>Preferred Alert Distance</Label>
              <Select
                value={String(prefRadius)}
                onValueChange={(v) => setPrefRadius(Number(v))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DISTANCE_RADIUS_OPTIONS.map((km) => (
                    <SelectItem key={km} value={String(km)}>
                      Within {km} KM
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Preferred Material Categories</Label>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                {categories.map((cat) => (
                  <label
                    key={cat.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-border p-2.5 text-sm hover:bg-muted/50"
                  >
                    <Checkbox
                      checked={prefCategories.includes(cat.id)}
                      onCheckedChange={() => togglePrefCategory(cat.id)}
                    />
                    <span>{cat.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <Button type="submit" disabled={savingPrefs}>
              {savingPrefs && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Alert Preferences
            </Button>
          </form>
        </TabsContent>

        {/* Environmental Impact */}
        <TabsContent value="impact" className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Leaf className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold text-emerald-950">
                  Your Completed Material Reuse Impact
                </h2>
              </div>
              <Badge variant={isSupabaseMode ? "success" : "warning"}>
                {isSupabaseMode
                  ? "Live Transaction Data"
                  : "Demo Mode Transactions"}
              </Badge>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-emerald-200 bg-white p-4">
                <p className="text-xs text-muted-foreground">
                  Completed Exchanges
                </p>
                <p className="mt-1 text-2xl font-bold text-foreground">
                  {myCompletedTxs.length}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-white p-4">
                <p className="text-xs text-muted-foreground">
                  Est. Waste Diverted
                </p>
                <p className="mt-1 text-2xl font-bold text-primary">
                  {userImpact.wasteKg} kg
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-white p-4">
                <p className="text-xs text-muted-foreground">
                  Est. Retail Savings
                </p>
                <p className="mt-1 text-2xl font-bold text-foreground">
                  {formatCurrency(userImpact.moneySaved)}
                </p>
              </div>
            </div>

            <p className="flex items-center gap-1.5 text-xs text-emerald-900/80">
              <Recycle className="h-4 w-4 shrink-0" />
              Calculated strictly from completed transactions where you acted as
              buyer or seller.
            </p>
          </div>
        </TabsContent>
      </Tabs>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTargetId)}
        onOpenChange={(open) => !open && setDeleteTargetId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Material Listing?</DialogTitle>
            <DialogDescription>
              This action permanently removes the listing and its associated
              wishlist entries. It cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTargetId(null)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmDelete}>
              Confirm Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-muted-foreground">
          Loading dashboard...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
