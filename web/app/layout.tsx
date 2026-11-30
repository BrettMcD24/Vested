import type { Metadata } from "next";
import { Suspense } from "react";
// Self-hosted fonts (no Google request), so the app works offline for a demo
import "@fontsource/lora/400.css";
import "@fontsource/lora/400-italic.css";
import "@fontsource/lora/500.css";
import "@fontsource/lora/600.css";
import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/500.css";
import "@fontsource/playfair-display/600.css";
import "./globals.css";
import { UserProvider } from "@/components/user-context";
import { Header } from "@/components/header";
import { DemoBanner } from "@/components/demo-banner";

export const metadata: Metadata = {
  title: "Vested",
  description: "Helping people ensure their legacy and parishes grow their future",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">
        <UserProvider>
          {/* Header reads the URL (to hide itself on the public legacy page), so it sits in its own boundary */}
          <Suspense fallback={<div className="no-print h-14 bg-burgundy" />}>
            <Header />
          </Suspense>
          <DemoBanner />
          <Suspense fallback={<main className="mx-auto max-w-6xl px-4 py-8">Loading...</main>}>{children}</Suspense>
        </UserProvider>
      </body>
    </html>
  );
}
