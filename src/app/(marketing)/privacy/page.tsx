import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Motivecho",
  description:
    "Learn how Motivecho collects, uses, and safeguards your information.",
};

const sections = [
  {
    number: "01",
    title: "Overview",
    content: (
      <p>
        Motivecho (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) is
        committed to protecting your privacy. This Privacy Policy explains how we
        collect, use, disclose, and safeguard your personal information when you
        use our web application, intelligence APIs, and automated competitor
        monitoring services (collectively, the &ldquo;Service&rdquo;).
      </p>
    ),
  },
  {
    number: "02",
    title: "Information We Collect",
    content: (
      <>
        <p>
          We collect information directly from you when you register an account,
          configure monitoring jobs, or contact our team:
        </p>
        <ul>
          <li>
            <strong>Account Information:</strong> Name, work email address,
            password hash, organization name, and billing contact details.
          </li>
          <li>
            <strong>Workspace &amp; Configuration Data:</strong> URLs of
            competitor domains, target web pages, custom CSS selectors,
            notification webhook endpoints, and crawl frequencies.
          </li>
          <li>
            <strong>Usage &amp; Telemetry:</strong> Log data, IP addresses,
            browser types, session cookies, and interaction timestamps.
          </li>
        </ul>
      </>
    ),
  },
  {
    number: "03",
    title: "Public Web Content Crawling",
    content: (
      <p>
        Our automated crawlers retrieve and process only publicly accessible
        website content (HTML, public stylesheets, and browser snapshots) from
        domains explicitly specified by our users. We do not attempt to bypass
        paywalls, authentication walls, or CAPTCHA barriers.
      </p>
    ),
  },
  {
    number: "04",
    title: "How We Use Your Information",
    content: (
      <ul>
        <li>
          To provide, operate, and maintain your workspace and competitor
          monitoring pipelines.
        </li>
        <li>
          To generate AI-powered diff analysis, strategic battlecards, and
          executive email alerts.
        </li>
        <li>
          To authenticate your session, enforce multi-tenant organization
          boundaries, and prevent abuse.
        </li>
        <li>
          To communicate critical product updates, security advisories, and
          weekly intelligence digests.
        </li>
      </ul>
    ),
  },
  {
    number: "05",
    title: "Data Retention & Security",
    content: (
      <p>
        We store data using industry-standard encrypted storage and isolated
        tenant schemas. Snapshots, visual diffs, and change histories are
        retained for as long as your workspace remains active, or until you
        choose to delete monitored assets.
      </p>
    ),
  },
  {
    number: "06",
    title: "Your Rights (GDPR / CCPA)",
    content: (
      <p>
        Depending on your jurisdiction, you possess rights to access, rectify,
        port, or request deletion of your personal data. You may exercise these
        rights at any time by contacting us at{" "}
        <a href="mailto:privacy@motivecho.com">privacy@motivecho.com</a>.
      </p>
    ),
  },
  {
    number: "07",
    title: "Contact Information",
    content: (
      <p>
        If you have questions or concerns regarding this Privacy Policy, please
        email us at{" "}
        <a href="mailto:legal@motivecho.com">legal@motivecho.com</a>.
      </p>
    ),
  },
];

export default function PrivacyPolicy() {
  return (
    <div className="bg-white text-neutral-900 min-h-screen">
      {/* Faint dot grid matching hero */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] opacity-60 [mask-image:radial-gradient(ellipse_80%_60%_at_50%_0%,#000_60%,transparent_100%)]" />

      <div className="relative mx-auto max-w-3xl px-4 sm:px-6 py-20 sm:py-28">
        {/* Header */}
        <div className="mb-14 border-b border-neutral-200 pb-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-xs font-mono font-semibold text-neutral-600 mb-5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>LEGAL</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-tight text-neutral-900">
            Privacy Policy
          </h1>
          <p className="mt-3 text-sm text-neutral-500">
            Last updated: September 2, 2026
          </p>
        </div>

        {/* Sections */}
        <div className="space-y-10">
          {sections.map((s) => (
            <section
              key={s.number}
              className="grid grid-cols-[3rem_1fr] gap-6 sm:gap-8"
            >
              <div className="pt-0.5">
                <span className="font-mono text-xs font-bold text-neutral-300 select-none">
                  {s.number}
                </span>
              </div>
              <div>
                <h2 className="text-base font-semibold text-neutral-900 mb-3">
                  {s.title}
                </h2>
                <div className="text-sm text-neutral-600 leading-relaxed space-y-3 [&_ul]:space-y-2 [&_ul]:list-disc [&_ul]:pl-5 [&_a]:font-medium [&_a]:text-neutral-900 [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:text-neutral-600 [&_strong]:font-semibold [&_strong]:text-neutral-800">
                  {s.content}
                </div>
              </div>
            </section>
          ))}
        </div>

        {/* Footer nav */}
        <div className="mt-16 pt-8 border-t border-neutral-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-neutral-500">
          <Link
            href="/"
            className="font-medium text-neutral-900 hover:text-neutral-600 transition-colors"
          >
            ← Back to Motivecho
          </Link>
          <Link
            href="/terms"
            className="hover:text-neutral-900 transition-colors"
          >
            Terms of Service →
          </Link>
        </div>
      </div>
    </div>
  );
}
