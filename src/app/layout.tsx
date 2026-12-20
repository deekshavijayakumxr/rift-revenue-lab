import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "rift-revenue-lab · Paywall & growth lab for Rift",
  description:
    "Consumer travel growth and paywall lab for Rift: unit economics, ranked experiments and a live onboarding prototype.",
};

export const viewport: Viewport = {
  themeColor: "#09090B",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#09090B] text-zinc-200 antialiased">{children}</body>
    </html>
  );
}
