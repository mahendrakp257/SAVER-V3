import React from 'react';
import { MapPin, Recycle, ShieldCheck, TrendingDown } from 'lucide-react';

interface AboutViewProps {
  onExploreMaterials: () => void;
  onListSurplus: () => void;
}

export const AboutView: React.FC<AboutViewProps> = ({
  onExploreMaterials,
  onListSurplus,
}) => {
  return (
    <section
      id="about"
      aria-label="About SAVER"
      className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8"
    >
      <div className="space-y-3">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803d]">
          <Recycle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>About SAVER</span>
        </p>
        <h2
          className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl"
          style={{ textWrap: 'balance' }}
        >
          Turning Construction Surplus into Community Value
        </h2>
        <p className="text-base leading-relaxed text-slate-600">
          Every home build and renovation leaves behind usable materials—unopened
          cement bags, leftover vitrified tiles, extra plywood sheets, plumbing
          pipes, paint buckets, and electrical fittings. SAVER connects sellers
          with nearby buyers so valuable building supplies are reused locally
          instead of discarded.
        </p>
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <TrendingDown className="mb-3 h-6 w-6 text-[#15803d]" aria-hidden="true" />
          <h3 className="font-semibold text-slate-900">Affordable Sourcing</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Buyers save substantially compared to retail hardware rates while
            sellers recover sunk project costs.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <MapPin className="mb-3 h-6 w-6 text-[#15803d]" aria-hidden="true" />
          <h3 className="font-semibold text-slate-900">Hyperlocal Discovery</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Radius-based search within 1–20 km keeps heavy building materials
            close to where they are needed.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <ShieldCheck className="mb-3 h-6 w-6 text-[#15803d]" aria-hidden="true" />
          <h3 className="font-semibold text-slate-900">Transparent Condition</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Clear condition tiers, real photographs, seller ratings, and
            moderation workflows protect marketplace quality.
          </p>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onExploreMaterials}
          className="rounded-lg bg-[#15803d] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803d]"
        >
          Explore Materials
        </button>
        <button
          type="button"
          onClick={onListSurplus}
          className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50"
        >
          List Surplus Materials
        </button>
      </div>
    </section>
  );
};
