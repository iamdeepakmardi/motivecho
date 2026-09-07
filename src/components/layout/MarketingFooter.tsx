import Link from "next/link";
import { Activity } from "lucide-react";

export function MarketingFooter() {
  return (
    <footer className="border-t border-white/10 bg-zinc-950 py-12 md:py-16">
      <div className="container max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8">
        <div className="col-span-2 lg:col-span-2 space-y-4">
          <Link href="/" className="flex items-center space-x-2.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Activity className="h-4 w-4" />
            </div>
            <span className="font-extrabold tracking-tight text-white text-base">
              Motivecho
            </span>
          </Link>
          <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
            Continuous autonomous competitor motive intelligence, sub-minute diff extraction, and turnkey sales battlecards.
          </p>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[11px] font-mono text-zinc-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>ALL SYSTEMS OPERATIONAL</span>
          </div>
        </div>

        <div>
          <h4 className="font-semibold mb-3 text-xs uppercase tracking-wider text-white">Product</h4>
          <ul className="space-y-2 text-xs text-zinc-400">
            <li>
              <Link href="/features" className="hover:text-white transition-colors">
                Features
              </Link>
            </li>
            <li>
              <Link href="/pricing" className="hover:text-white transition-colors">
                Pricing
              </Link>
            </li>
            <li>
              <Link href="/changelog" className="hover:text-white transition-colors">
                Changelog
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-semibold mb-3 text-xs uppercase tracking-wider text-white">Company</h4>
          <ul className="space-y-2 text-xs text-zinc-400">
            <li>
              <Link href="/about" className="hover:text-white transition-colors">
                About
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-white transition-colors">
                Contact
              </Link>
            </li>
            <li>
              <Link href="/careers" className="hover:text-white transition-colors">
                Careers
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-semibold mb-3 text-xs uppercase tracking-wider text-white">Legal</h4>
          <ul className="space-y-2 text-xs text-zinc-400">
            <li>
              <Link href="/privacy" className="hover:text-white transition-colors">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-white transition-colors">
                Terms of Service
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="container max-w-6xl mx-auto px-4 sm:px-6 mt-12 pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center text-xs text-zinc-500 gap-4">
        <p>
          © {new Date().getFullYear()} Motivecho Inc. All rights reserved.
        </p>
        <div className="flex space-x-6">
          <Link href="#" className="hover:text-zinc-300 transition-colors">
            Twitter / X
          </Link>
          <Link href="#" className="hover:text-zinc-300 transition-colors">
            GitHub
          </Link>
          <Link href="#" className="hover:text-zinc-300 transition-colors">
            LinkedIn
          </Link>
        </div>
      </div>
    </footer>
  );
}

