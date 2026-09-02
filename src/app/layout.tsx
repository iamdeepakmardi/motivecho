import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { CookieConsent } from "@/components/CookieConsent";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://competitorradar.io";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#090d16" },
  ],
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "Competitor Radar | Automated Competitive Intelligence & Visual Change Tracking",
    template: "%s | Competitor Radar",
  },
  description:
    "Autonomous 24/7 competitive intelligence engine that detects website copy changes, pricing shifts, and feature releases with pixel-level visual diffs and AI analysis.",
  keywords: [
    "competitor monitoring",
    "visual diffs",
    "pricing intelligence",
    "market intelligence",
    "competitor tracking",
    "SaaS intelligence",
    "website change detector",
  ],
  authors: [{ name: "Competitor Radar Intelligence" }],
  creator: "Competitor Radar",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: APP_URL,
    title: "Competitor Radar | Autonomous Competitive Intelligence Engine",
    description:
      "Track every competitor pricing shift, feature launch, and messaging pivot before they announce it. Powered by AI and pixel-accurate visual diffing.",
    siteName: "Competitor Radar",
  },
  twitter: {
    card: "summary_large_image",
    title: "Competitor Radar | Autonomous Competitive Intelligence Engine",
    description:
      "Track every competitor pricing shift, feature launch, and messaging pivot before they announce it.",
    creator: "@competitorradar",
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={cn("font-sans", geist.variable)}
      suppressHydrationWarning
    >
      <body
        className="min-h-screen bg-background font-sans antialiased"
        suppressHydrationWarning
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toaster />
          <CookieConsent />
        </ThemeProvider>
      </body>
    </html>
  );
}
