import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RxGuard LK — Smart Pharmacy Management & Connectivity Platform",
  description:
    "Smart pharmacy billing, FEFO batch inventory, expiry returns, cold-chain monitoring, compliance drug register, and management analytics.",
  icons: {
    icon: [{ url: "/brand/rxguard-mark.png?v=2", type: "image/png" }],
    shortcut: "/brand/rxguard-mark.png?v=2",
    apple: "/brand/rxguard-mark.png?v=2",
  },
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
