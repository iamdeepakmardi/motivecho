import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import { PostHogProvider } from "@/components/providers/posthog-provider";
import PostHogPageView from "@/components/providers/posthog-pageview";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans-family",
  display: "swap",
  weight: ["300", "400", "500", "600", "700", "800"],
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono-family",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Motivecho — Autonomous Competitor Intelligence & Radar Vault",
  description:
    "Motivecho turns silent competitor website changes into decoded strategic motives, pricing intelligence, and sales counter-scripts.",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com",
  ),
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: "Motivecho — Autonomous Competitor Intelligence & Radar Vault",
    description:
      "Motivecho turns silent competitor website changes into decoded strategic motives, pricing intelligence, and sales counter-scripts.",
    url: "https://motivecho.com",
    siteName: "Motivecho",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Motivecho — Continuous Competitor Intelligence",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Motivecho — Autonomous Competitor Intelligence & Radar Vault",
    description:
      "Motivecho turns silent competitor website changes into decoded strategic motives, pricing intelligence, and sales counter-scripts.",
    images: ["/og-image.png"],
    creator: "@motivecho",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-white text-neutral-900 antialiased selection:bg-neutral-900 selection:text-white">
        <PostHogProvider>
          <PostHogPageView />
          {children}
          <Toaster richColors position="top-right" />
        </PostHogProvider>
      </body>
    </html>
  );
}
