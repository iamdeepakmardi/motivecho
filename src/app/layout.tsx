import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { CookieConsent } from "@/components/CookieConsent";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com";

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
    default: "Motivecho | Autonomous Competitor Motive Intelligence & AI Battlecards",
    template: "%s | Motivecho",
  },
  description:
    "Autonomous 24/7 competitive intelligence engine that detects competitor pricing shifts, positioning pivots, and feature releases with turnkey sales battlecards.",
  keywords: [
    "motive intelligence",
    "competitor monitoring",
    "pricing intelligence",
    "sales battlecards",
    "competitor tracking",
    "SaaS intelligence",
    "website change detector",
  ],
  authors: [{ name: "Motivecho Intelligence" }],
  creator: "Motivecho",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: APP_URL,
    title: "Motivecho | Autonomous Competitor Motive Intelligence",
    description:
      "Track every competitor pricing shift, feature launch, and messaging pivot before they announce it. Powered by Gemini AI motive decoders and turnkey battlecards.",
    siteName: "Motivecho",
  },
  twitter: {
    card: "summary_large_image",
    title: "Motivecho | Autonomous Competitor Motive Intelligence",
    description:
      "Track every competitor pricing shift, feature launch, and messaging pivot before they announce it.",
    creator: "@motivecho",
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
