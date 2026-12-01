import type { Metadata } from "next";
import { Suspense } from "react";
// Self-hosted fonts (no Google request), so the app works offline for a demo
import "@fontsource/source-sans-3/400.css";
import "@fontsource/source-sans-3/600.css";
import "@fontsource/source-sans-3/700.css";
import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/500.css";
import "@fontsource/playfair-display/600.css";
import "@fontsource/lora/400.css";
import "@fontsource/lora/400-italic.css";
import "@fontsource/lora/500.css";
import "./globals.css";
import { UserProvider } from "@/components/user-context";
import { AppShell } from "@/components/app-shell";
import { ToastProvider } from "@/components/toast";
import { RetryWhileWaking, WakingNotice } from "@/components/waking-notice";

export const metadata: Metadata = {
  title: "Vested",
  description: "Helping people ensure their legacy and parishes grow their future",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">
        <WakingNotice />
        <RetryWhileWaking>
        <UserProvider>
          <ToastProvider>
            {/* The shell reads the URL, so it sits in its own boundary */}
            <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
              <AppShell>
                <Suspense fallback={<main className="px-6 py-8 text-ink-2">Loading...</main>}>{children}</Suspense>
              </AppShell>
            </Suspense>
          </ToastProvider>
        </UserProvider>
        </RetryWhileWaking>
      </body>
    </html>
  );
}
