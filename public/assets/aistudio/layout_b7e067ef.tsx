import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  getCategoriesServer,
  getCurrentUserProfileServer,
  getPublicListingsServer,
} from "@/lib/services/server-data";
import { AppProvider } from "@/components/providers/app-provider";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export const dynamic = "force-dynamic";

const fontSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SAVER – Construction Surplus Marketplace",
  description:
    "Give surplus construction materials a second life. Buy and sell leftover tiles, cement, plywood, pipes, paint, and electrical supplies locally.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabaseMode = isSupabaseConfigured();

  const [catRes, listRes, userRes] = await Promise.all([
    getCategoriesServer(),
    getPublicListingsServer(),
    getCurrentUserProfileServer(),
  ]);

  const initialError = catRes.error || listRes.error || userRes.error;

  return (
    <html lang="en" className={fontSans.variable}>
      <body className="min-h-screen flex flex-col font-sans bg-background text-foreground">
        <AppProvider
          isSupabaseMode={supabaseMode}
          initialCategories={catRes.data}
          initialListings={listRes.data}
          initialUser={userRes.data}
        >
          <Navbar />
          {initialError && (
            <div className="border-b border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-800">
              <strong>Backend Error:</strong> {initialError}
            </div>
          )}
          <main className="flex-1">{children}</main>
          <Footer />
        </AppProvider>
      </body>
    </html>
  );
}
