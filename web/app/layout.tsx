import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { UserProvider } from "@/components/user-context";
import { Header } from "@/components/header";

export const metadata: Metadata = {
  title: "Vested",
  description: "Legacy giving follow-up for parishes",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full bg-gray-50 text-gray-900">
        <UserProvider>
          <Header />
          <main className="mx-auto max-w-6xl px-4 py-6">
            <Suspense fallback={<p>Loading...</p>}>{children}</Suspense>
          </main>
        </UserProvider>
      </body>
    </html>
  );
}
