import { Suspense } from "react";
import { SellFormClient } from "@/components/sell/sell-form-client";

export default function SellPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12 text-sm text-muted-foreground">
          Loading listing form...
        </div>
      }
    >
      <SellFormClient />
    </Suspense>
  );
}
