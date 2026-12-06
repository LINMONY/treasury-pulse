import type { Metadata } from "next";
import { Fraunces, DM_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TreasuryPulse — Public Crypto Treasury Risk Tracker & Live Solana Supply Monitor",
  description:
    "Live balance-sheet tracker for public companies holding SOL, BTC, and ETH: entry cost basis vs market value, mNAV multiples, drawdown stress tests, SEC filing history, and embeddable charts powered by CoinGecko API.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${dmSans.variable} ${ibmPlexMono.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
