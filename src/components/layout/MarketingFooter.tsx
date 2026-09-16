import Link from "next/link";
import { Radar } from "lucide-react";

export function MarketingFooter() {
  return (
    <footer className="border-t border-neutral-200 bg-neutral-50/70 py-12 md:py-16 text-neutral-600">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8">
        <div className="col-span-2 lg:col-span-2 space-y-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 bg-black text-white">
              <Radar className="h-3.5 w-3.5" />
            </div>
            <span className="font-semibold tracking-tight text-neutral-900 text-base">
              Motivecho
            </span>
          </Link>
          <p className="text-xs text-neutral-500 max-w-xs leading-relaxed">
            Autonomous competitor motive intelligence. Tracking pricing shifts, positioning pivots, and hidden feature rollouts with turnkey sales battlecards.
          </p>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white border border-neutral-200 text-[11px] font-mono text-neutral-600 shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>ALL RADAR NODES ONLINE</span>
          </div>
        </div>

        <div>
          <h4 className="font-semibold mb-3 text-xs uppercase tracking-wider text-neutral-900">
            Product
          </h4>
          <ul className="space-y-2 text-xs text-neutral-500">
            <li>
              <Link href="#features" className="hover:text-neutral-900 transition-colors">
                Features
              </Link>
            </li>
            <li>
              <Link href="#workflow" className="hover:text-neutral-900 transition-colors">
                How It Works
              </Link>
            </li>
            <li>
              <Link href="#pricing" className="hover:text-neutral-900 transition-colors">
                Pricing
              </Link>
            </li>
            <li>
              <Link href="/changelog" className="hover:text-neutral-900 transition-colors">
                Changelog
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-semibold mb-3 text-xs uppercase tracking-wider text-neutral-900">
            Company
          </h4>
          <ul className="space-y-2 text-xs text-neutral-500">
            <li>
              <Link href="/about" className="hover:text-neutral-900 transition-colors">
                About
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-neutral-900 transition-colors">
                Contact
              </Link>
            </li>
            <li>
              <Link href="/careers" className="hover:text-neutral-900 transition-colors">
                Careers
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-semibold mb-3 text-xs uppercase tracking-wider text-neutral-900">
            Legal
          </h4>
          <ul className="space-y-2 text-xs text-neutral-500">
            <li>
              <Link href="/privacy" className="hover:text-neutral-900 transition-colors">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-neutral-900 transition-colors">
                Terms of Service
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 mt-10 pt-6 border-t border-neutral-200/80 flex flex-col md:flex-row justify-between items-center text-xs text-neutral-500 gap-4">
        <p>
          © {new Date().getFullYear()} Motivecho Technologies, Inc. All rights reserved.
        </p>
        <div className="flex space-x-6">
          <Link href="https://twitter.com/motivecho" className="hover:text-neutral-900 transition-colors">
            Twitter / X
          </Link>
          <Link href="https://github.com" className="hover:text-neutral-900 transition-colors">
            GitHub
          </Link>
          <Link href="https://linkedin.com" className="hover:text-neutral-900 transition-colors">
            LinkedIn
          </Link>
        </div>
      </div>
    </footer>
  );
}
