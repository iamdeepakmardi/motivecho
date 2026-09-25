import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/marketing/Navbar";
import { Footer } from "@/components/marketing/Footer";

export const metadata: Metadata = {
  title: "Terms of Service — Motivecho",
  description:
    "Read the terms and conditions governing your use of Motivecho's competitor intelligence platform.",
};

export default function TermsOfServicePage() {
  const lastUpdated = "September 20, 2026";

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar />

      <main className="flex-1 py-16 sm:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="border-b border-neutral-200 pb-8 mb-10">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-neutral-500">
              Legal & Compliance
            </span>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-neutral-900 sm:text-5xl">
              Terms of Service
            </h1>
            <p className="mt-3 text-sm text-neutral-500">
              Last updated: {lastUpdated} &bull; Effective immediately upon
              account registration
            </p>
          </div>

          <div className="prose prose-neutral max-w-none space-y-8 text-neutral-700 text-sm leading-relaxed">
            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                1. Agreement to Terms
              </h2>
              <p>
                By registering for an account, accessing, or using Motivecho
                (&quot;Service&quot;), operated by{" "}
                <strong className="text-neutral-900">
                  Motivecho Intelligence Inc.
                </strong>
                , you agree to be bound by these Terms of Service
                (&quot;Terms&quot;). If you are using the Service on behalf of
                an organization, you represent and warrant that you have
                authority to bind that entity to these Terms.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                2. Description of Service & Subscription Plan
              </h2>
              <p>
                Motivecho provides automated competitive intelligence, public
                webpage change detection, noise-filtered diffing, and
                AI-assisted strategic motive decoding.
              </p>
              <p className="mt-2">
                The Service is offered under a single subscription plan (
                <strong>Pro Intelligence</strong>). Available billing options:
                <strong>$49 USD per month</strong> (monthly billing) or{" "}
                <strong>$490 USD per year</strong> (annual billing, 2 months
                free), which grants:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 mt-2">
                <li>
                  Monitoring for up to twenty (20) simultaneous competitors.
                </li>
                <li>
                  Up to five (5) active monitored surfaces per competitor.
                </li>
                <li>
                  Hourly automated crawls for high-priority commercial hubs
                  (pricing, changelogs, homepages).
                </li>
                <li>
                  Google Gemini AI motive decoding and sales counter-scripts.
                </li>
                <li>
                  Access to historical snapshots and visual diff archives.
                </li>
                <li>
                  Real-time Slack, Discord, and email notification alerts.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                3. Billing, Renewal & Cancellation
              </h2>
              <p>
                <strong className="text-neutral-900">
                  Merchant of Record:
                </strong>{" "}
                All subscription billing, invoicing, and payment processing are
                fulfilled by our authorized Merchant of Record,{" "}
                <strong>Dodo Payments Inc.</strong> Dodo Payments is the
                merchant on your credit card statement and handles tax
                compliance and invoicing.
              </p>
              <p className="mt-2">
                <strong className="text-neutral-900">Recurring Billing:</strong>{" "}
                Subscriptions automatically renew at the end of each billing
                cycle at the original price ($49 USD/month for monthly
                subscribers, $490 USD/year for annual subscribers) unless
                canceled prior to the end of the current billing cycle.
              </p>
              <p className="mt-2">
                <strong className="text-neutral-900">
                  Self-Service Cancellation:
                </strong>{" "}
                You may cancel your subscription at any time with one click via
                the Customer Billing Portal accessible in your Account Settings.
                Upon cancellation, your access remains active through the end of
                your prepaid period.
              </p>
              <p className="mt-2">
                <strong className="text-neutral-900">Refunds:</strong> Because
                Motivecho immediately provisions dedicated cloud browser
                rendering resources and continuous AI compute, payments are
                generally non-refundable except where required by applicable
                consumer protection laws or in cases of verified service
                disruption.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                4. Acceptable Use & Crawling Policy
              </h2>
              <p>
                You agree to use Motivecho strictly in compliance with all
                applicable laws. You agree NOT to:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 mt-2">
                <li>
                  Configure targets intended to overload, disrupt, or launch
                  denial-of-service attacks against third-party web
                  infrastructure.
                </li>
                <li>
                  Attempt to bypass paywalls, authentication forms, or
                  password-protected member areas using the Service.
                </li>
                <li>
                  Resell, sublicense, or redistribute Motivecho raw intelligence
                  feeds without written authorization.
                </li>
                <li>
                  Reverse-engineer the Service or scrape Motivecho internal
                  APIs.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                5. Intellectual Property & AI Analysis Disclaimer
              </h2>
              <p>
                <strong className="text-neutral-900">Ownership:</strong> You
                retain all rights to your account configurations and business
                data. Motivecho and its licensors retain all rights, title, and
                interest in the platform software, algorithms, and brand assets.
              </p>
              <p className="mt-2">
                <strong className="text-neutral-900">
                  Advisory Disclaimer:
                </strong>{" "}
                Motivecho uses machine learning models (including Google Gemini
                2.0 Flash) to synthesize competitor changes and suggest
                strategic counter-moves. AI outputs are provided for strategic
                informational purposes only. Motivecho does not provide legal,
                financial, or formal pricing advice. You are solely responsible
                for verifying competitive claims before using them in sales
                conversations or business decisions.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                6. Limitation of Liability
              </h2>
              <p>
                To the maximum extent permitted by law, Motivecho shall not be
                liable for any indirect, incidental, special, consequential, or
                punitive damages, or any loss of profits or revenues, whether
                incurred directly or indirectly. Motivecho&apos;s aggregate
                liability for all claims arising from or related to the Service
                shall not exceed the total amount paid by you to Motivecho
                during the three (3) months preceding the incident.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                7. Governing Law & Dispute Resolution
              </h2>
              <p>
                These Terms shall be governed by and construed in accordance
                with the laws of{" "}
                <strong className="text-neutral-900">
                  the State of Delaware, United States
                </strong>
                , without regard to conflict of law principles. Any dispute
                arising under these Terms shall be resolved in the competent
                courts of that jurisdiction.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                8. Changes to Terms
              </h2>
              <p>
                We reserve the right to modify these Terms. If changes are
                material, we will provide at least 14 days&apos; advance notice
                via email or via an in-app notice prior to the new terms taking
                effect. Continued use of the Service after changes constitute
                acceptance.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                9. Contact Information
              </h2>
              <div className="p-4 bg-neutral-50 rounded-lg border border-neutral-200 text-xs font-mono">
                Motivecho Intelligence Support
                <br />
                Email: support@motivecho.com &bull; legal@motivecho.com
                <br />
                Entity: Motivecho Intelligence Inc.
                <br />
                Address: 131 Continental Dr, Suite 305, Newark, DE 19713, United
                States
              </div>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
