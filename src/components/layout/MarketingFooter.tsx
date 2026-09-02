import Link from "next/link";
import { Radar } from "lucide-react";

export function MarketingFooter() {
  return (
    <footer className="border-t py-12 md:py-16">
      <div className="container max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8">
        <div className="col-span-2 lg:col-span-2">
          <Link href="/" className="flex items-center space-x-2 mb-4">
            <Radar className="h-5 w-5 text-primary" />
            <span className="font-semibold tracking-tight">
              Competitor Radar
            </span>
          </Link>
          <p className="text-sm text-muted-foreground max-w-xs">
            Monitor competitor changes, pricing updates, and market movements in
            real-time without the noise.
          </p>
        </div>
        <div>
          <h4 className="font-medium mb-4 text-sm">Product</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/features" className="hover:text-foreground">
                Features
              </Link>
            </li>
            <li>
              <Link href="/pricing" className="hover:text-foreground">
                Pricing
              </Link>
            </li>
            <li>
              <Link href="/changelog" className="hover:text-foreground">
                Changelog
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="font-medium mb-4 text-sm">Company</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/about" className="hover:text-foreground">
                About
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-foreground">
                Contact
              </Link>
            </li>
            <li>
              <Link href="/careers" className="hover:text-foreground">
                Careers
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="font-medium mb-4 text-sm">Legal</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/privacy" className="hover:text-foreground">
                Privacy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-foreground">
                Terms
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="container max-w-7xl mx-auto px-4 sm:px-6 mt-12 pt-8 border-t flex flex-col md:flex-row justify-between items-center text-sm text-muted-foreground gap-4">
        <p>
          © {new Date().getFullYear()} Competitor Radar Inc. All rights
          reserved.
        </p>
        <div className="flex space-x-4">
          <Link href="#" className="hover:text-foreground">
            Twitter
          </Link>
          <Link href="#" className="hover:text-foreground">
            LinkedIn
          </Link>
        </div>
      </div>
    </footer>
  );
}
