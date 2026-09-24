import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/marketing/Navbar";
import { Footer } from "@/components/marketing/Footer";

export const metadata: Metadata = {
  title: "Privacy Policy — Motivecho",
  description:
    "Learn how Motivecho collects, protects, and manages your personal and competitive intelligence data.",
};

export default function PrivacyPolicyPage() {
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
              Privacy Policy
            </h1>
            <p className="mt-3 text-sm text-neutral-500">
              Last updated: {lastUpdated} &bull; Effective immediately upon
              account registration
            </p>
          </div>

          <div className="prose prose-neutral max-w-none space-y-8 text-neutral-700 text-sm leading-relaxed">
            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                1. Introduction & Scope
              </h2>
              <p>
                Motivecho (&quot;Motivecho&quot;, &quot;we&quot;,
                &quot;us&quot;, or &quot;our&quot;), operated by{" "}
                <strong className="text-neutral-900">
                  Motivecho Intelligence Inc.
                </strong>
                , provides continuous autonomous competitor website monitoring,
                strategic motive decoding, and competitive intelligence tooling
                accessible via{" "}
                <Link
                  href="https://motivecho.com"
                  className="underline text-neutral-900"
                >
                  motivecho.com
                </Link>
                .
              </p>
              <p>
                This Privacy Policy explains what personal data we collect, how
                we process and store it, the third-party subprocessors we
                utilize, and your statutory rights under the General Data
                Protection Regulation (GDPR), the California Consumer Privacy
                Act (CCPA), and applicable privacy laws.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                2. Data We Collect
              </h2>
              <p>We collect information in the following categories:</p>
              <ul className="list-disc pl-5 space-y-2 mt-2">
                <li>
                  <strong className="text-neutral-900">
                    Account Credentials:
                  </strong>{" "}
                  When you register via email or Google OAuth, we collect your
                  email address, full name, and authentication identifiers
                  managed securely via Supabase.
                </li>
                <li>
                  <strong className="text-neutral-900">
                    Competitive Monitoring Configuration:
                  </strong>{" "}
                  The public domains, target URL paths (e.g. pricing,
                  changelogs, terms), relevance criteria prompts, and alert
                  webhook endpoints (Slack, Discord) that you choose to track.
                </li>
                <li>
                  <strong className="text-neutral-900">
                    Billing & Payment Metadata:
                  </strong>{" "}
                  Payment processing is handled entirely by our Merchant of
                  Record, <strong>Dodo Payments Inc.</strong> We never receive,
                  process, or store complete credit card numbers on our servers.
                  We receive only transaction identifiers, subscription status,
                  and billing cycle timestamps.
                </li>
                <li>
                  <strong className="text-neutral-900">
                    Product Analytics & Telemetry:
                  </strong>{" "}
                  Anonymized event interaction metrics via PostHog and technical
                  exception traces via Sentry (browser user-agent, error stack
                  traces, and page load performance).
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                3. Nature of Monitored Data (Public Web Content)
              </h2>
              <p>
                Motivecho&apos;s crawler captures and analyzes{" "}
                <strong>publicly accessible website content only</strong> (such
                as public pricing pages, release notes, and terms of service).
                We do not bypass paywalls, authenticate into private competitor
                accounts, or monitor non-public communications. Detected page
                changes, screenshots, and AI-generated counter-scripts are
                stored in encrypted databases and object storage.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                4. Third-Party Subprocessors
              </h2>
              <p>
                We partner with established infrastructure and service providers
                to operate Motivecho securely:
              </p>
              <div className="overflow-x-auto my-4 border border-neutral-200 rounded-lg">
                <table className="min-w-full text-xs text-left">
                  <thead className="bg-neutral-50 text-neutral-900 font-semibold border-b border-neutral-200">
                    <tr>
                      <th className="p-3">Subprocessor</th>
                      <th className="p-3">Purpose</th>
                      <th className="p-3">Data Handled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    <tr>
                      <td className="p-3 font-semibold">Supabase Inc.</td>
                      <td className="p-3">
                        User Authentication & PostgreSQL Database
                      </td>
                      <td className="p-3">
                        User email, hashed IDs, application records
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold">Dodo Payments Inc.</td>
                      <td className="p-3">
                        Merchant of Record, Billing & Invoicing
                      </td>
                      <td className="p-3">
                        Billing email, customer ID, subscription status
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold">Cloudflare Inc.</td>
                      <td className="p-3">
                        Edge Workers, Browser Rendering & DNS
                      </td>
                      <td className="p-3">
                        Crawler requests, transient HTML rendering
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold">
                        Google LLC (Gemini AI)
                      </td>
                      <td className="p-3">
                        Strategic Motive Decoding & Analysis
                      </td>
                      <td className="p-3">
                        Public HTML text diffs (No model training on customer
                        data)
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold">Resend Inc.</td>
                      <td className="p-3">Transactional Email Dispatch</td>
                      <td className="p-3">
                        User email, threat notification contents
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold">PostHog & Sentry</td>
                      <td className="p-3">
                        Product Analytics & Crash Diagnostics
                      </td>
                      <td className="p-3">
                        Anonymized session interactions, error stack traces
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                5. Data Retention & Deletion
              </h2>
              <p>
                We retain your account data and monitored competitor
                configurations for as long as your account remains active. If
                you choose to delete your account or cancel your subscription,
                you may request permanent deletion of your personal account
                data, tracked competitors, and historical analyses by contacting{" "}
                <strong className="text-neutral-900">
                  privacy@motivecho.com
                </strong>
                .
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                6. Your Rights (GDPR & CCPA)
              </h2>
              <p>
                Depending on your jurisdiction, you possess the following
                statutory rights:
              </p>
              <ul className="list-disc pl-5 space-y-2 mt-2">
                <li>
                  <strong className="text-neutral-900">Right of Access:</strong>{" "}
                  Request a copy of the personal information we maintain about
                  you.
                </li>
                <li>
                  <strong className="text-neutral-900">
                    Right to Rectification:
                  </strong>{" "}
                  Update inaccurate or incomplete profile records in your
                  Settings.
                </li>
                <li>
                  <strong className="text-neutral-900">
                    Right to Erasure:
                  </strong>{" "}
                  Request the deletion of all personal data held by Motivecho.
                </li>
                <li>
                  <strong className="text-neutral-900">
                    Right to Opt-Out:
                  </strong>{" "}
                  Unsubscribe from notification alerts anytime via one-click
                  unsubscribe headers or account notification toggles.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-bold text-neutral-900 mb-3">
                7. Contact & Data Protection Officer
              </h2>
              <p>
                For questions regarding this policy or to exercise your
                statutory data protection rights, please contact our team at:
              </p>
              <div className="mt-3 p-4 bg-neutral-50 rounded-lg border border-neutral-200 text-xs font-mono">
                Email: privacy@motivecho.com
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
