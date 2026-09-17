"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, Copy, Check, ArrowLeft, ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function ContactPage() {
  const [copied, setCopied] = useState(false);
  const email = "contact@pruninglabs.com";

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      toast.success("Email copied to clipboard!", {
        description: email,
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy email address.");
    }
  };

  return (
    <div className="min-h-[85vh] bg-white text-neutral-900 flex flex-col justify-center items-center px-4 py-20 relative overflow-hidden dark:bg-neutral-950 dark:text-neutral-100">
      {/* Subtle background radial dot grid */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] opacity-70 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] dark:bg-[radial-gradient(#262626_1px,transparent_1px)]" />

      <div className="relative z-10 max-w-xl w-full mx-auto text-center space-y-8">
        {/* Badge */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-xs font-mono font-medium text-neutral-700 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-300">
          <Sparkles className="h-3.5 w-3.5 text-neutral-500" />
          <span>Get in Touch</span>
        </div>

        {/* Heading */}
        <div className="space-y-3">
          <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
            Contact Motivecho
          </h1>
          <p className="text-neutral-600 dark:text-neutral-400 text-base sm:text-lg max-w-md mx-auto leading-relaxed">
            Have questions, custom enterprise needs, or want a personalized product walkthrough? Reach out to our team directly.
          </p>
        </div>

        {/* Contact Email Card */}
        <div className="rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-6 sm:p-8 space-y-6 shadow-xs dark:bg-neutral-900/50 dark:border-neutral-800">
          <div className="h-12 w-12 rounded-xl bg-black text-white dark:bg-white dark:text-neutral-950 flex items-center justify-center mx-auto shadow-xs">
            <Mail className="h-6 w-6" />
          </div>

          <div className="space-y-1">
            <div className="text-xs uppercase tracking-wider font-mono text-neutral-500 font-semibold">
              Direct Contact
            </div>
            <div className="text-xl sm:text-2xl font-mono font-semibold text-neutral-900 dark:text-neutral-100 select-all">
              {email}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              asChild
              className="w-full sm:w-auto h-10 px-6 rounded-lg border border-black bg-black text-white hover:bg-neutral-800 hover:ring-4 hover:ring-neutral-200 text-xs font-medium dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-100 shadow-sm"
            >
              <a href={`mailto:${email}`}>
                <Mail className="h-4 w-4 mr-2" />
                Send Email
              </a>
            </Button>

            <Button
              variant="outline"
              onClick={handleCopyEmail}
              className="w-full sm:w-auto h-10 px-6 rounded-lg border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-800 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-200"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 mr-2 text-emerald-600" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-2 text-neutral-500" />
                  Copy Address
                </>
              )}
            </Button>
          </div>

          <div className="pt-2 border-t border-neutral-200/60 dark:border-neutral-800/80 flex items-center justify-center gap-4 text-xs text-neutral-500">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Typical reply within 24 hours
            </span>
          </div>
        </div>

        {/* Back Link */}
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-900 font-medium dark:hover:text-neutral-100 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Motivecho Homepage
          </Link>
        </div>
      </div>
    </div>
  );
}
