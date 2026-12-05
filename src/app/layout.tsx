import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Exo_2, Share_Tech_Mono } from "next/font/google";
import "./globals.css";

const exo = Exo_2({
  subsets: ["latin", "latin-ext"],
  variable: "--font-exo",
  weight: ["400", "500", "600", "700"],
});

const share = Share_Tech_Mono({
  subsets: ["latin"],
  variable: "--font-share",
  weight: "400",
});

export const metadata: Metadata = {
  title: {
    default: "Système — Kyllian",
    template: "%s — Système",
  },
  description: "Le Système personnel de Kyllian. Quêtes, sport, podcast, argent et Vinted.",
  applicationName: "Système",
  manifest: "/systeme-leveling/manifest.webmanifest",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Système",
  },
  icons: {
    icon: [
      { url: "/systeme-leveling/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/systeme-leveling/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/systeme-leveling/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#07060d",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${exo.variable} ${share.variable} dark h-full antialiased`}>
      <body className="min-h-dvh">
        <div id="app-root">{children}</div>
      </body>
    </html>
  );
}
