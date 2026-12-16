import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  variable: "--font-manrope",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: {
    default: "Mes Finances",
    template: "%s — Mes Finances",
  },
  description: "Le tableau de bord financier de Kyllian : reste à vivre, budget, projets, versements et Vinted.",
  applicationName: "Mes Finances",
  manifest: "/systeme-leveling/manifest.webmanifest",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Mes Finances",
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
  themeColor: "#0b1026",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${manrope.variable} dark h-full antialiased`}>
      <body className="min-h-dvh">
        <div id="app-root">{children}</div>
      </body>
    </html>
  );
}
