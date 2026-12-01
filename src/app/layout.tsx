import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RxGuard LK — Smart Pharmacy POS & Connectivity",
  description:
    "Smart pharmacy billing, FEFO batch inventory, expiry returns, cold-chain monitoring, compliance drug register, and management analytics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
