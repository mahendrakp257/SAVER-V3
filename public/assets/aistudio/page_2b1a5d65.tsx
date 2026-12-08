import Link from "next/link";
import { Recycle, ShieldCheck, MapPin, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-primary">
          <Recycle className="h-3.5 w-3.5" />
          About SAVER
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          Turning Construction Surplus into Community Value
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          Every home build and renovation leaves behind usable materials—unopened
          cement bags, leftover vitrified tiles, extra plywood sheets, plumbing
          pipes, paint buckets, and electrical fittings. SAVER connects sellers
          with nearby buyers so valuable building supplies are reused locally
          instead of discarded.
        </p>
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-5">
          <TrendingDown className="mb-3 h-6 w-6 text-primary" />
          <h3 className="font-semibold">Affordable Sourcing</h3>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Buyers save substantially compared to retail hardware rates while
            sellers recover sunk project costs.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <MapPin className="mb-3 h-6 w-6 text-primary" />
          <h3 className="font-semibold">Hyperlocal Discovery</h3>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Radius-based search within 1–20 km keeps heavy building materials
            close to where they are needed.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <ShieldCheck className="mb-3 h-6 w-6 text-primary" />
          <h3 className="font-semibold">Transparent Condition</h3>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Clear condition tiers, real photographs, seller ratings, and
            moderation workflows protect marketplace quality.
          </p>
        </div>
      </div>

      <div className="mt-10 flex gap-3">
        <Button asChild>
          <Link href="/marketplace">Explore Materials</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/sell">List Surplus Materials</Link>
        </Button>
      </div>
    </div>
  );
}
