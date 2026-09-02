import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy | Competitor Radar",
  description: "Learn how Competitor Radar collects, uses, and safeguards your information.",
};

export default function PrivacyPolicy() {
  return (
    <div className="container max-w-4xl mx-auto py-16 md:py-24 px-4">
      <div className="space-y-4 mb-10 pb-6 border-b">
        <h1 className="text-3xl md:text-5xl font-bold tracking-tight">
          Privacy Policy
        </h1>
        <p className="text-sm text-muted-foreground">
          Last updated: September 2, 2026
        </p>
      </div>

      <div className="prose prose-neutral dark:prose-invert max-w-none space-y-8 text-sm leading-relaxed">
        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-foreground">1. Overview</h2>
          <p className="text-muted-foreground">
            Competitor Radar (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your personal information when you use our web application, intelligence APIs, and automated competitor monitoring services (collectively, the &quot;Service&quot;).
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-foreground">2. Information We Collect</h2>
          <p className="text-muted-foreground">We collect information directly from you when you register an account, configure monitoring jobs, or contact our team:</p>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li><strong>Account Information:</strong> Name, work email address, password hash, organization name, and billing contact details.</li>
            <li><strong>Workspace & Configuration Data:</strong> URLs of competitor domains, target web pages, custom CSS selectors, notification webhook endpoints, and crawl frequencies.</li>
            <li><strong>Usage & Telemetry:</strong> Log data, IP addresses, browser types, session cookies, and interaction timestamps.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-foreground">3. Public Web Content Crawling Disclosures</h2>
          <p className="text-muted-foreground">
            Our automated crawlers retrieve and process only publicly accessible website content (HTML, public stylesheets, and browser snapshots) from domains explicitly specified by our users. We do not attempt to bypass paywalls, authentication walls, or CAPTCHA barriers.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-foreground">4. How We Use Your Information</h2>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li>To provide, operate, and maintain your workspace and competitor monitoring pipelines.</li>
            <li>To generate AI-powered diff analysis, strategic battlecards, and executive email alerts.</li>
            <li>To authenticate your session, enforce multi-tenant organization boundaries, and prevent abuse.</li>
            <li>To communicate critical product updates, security advisories, and weekly intelligence digests.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-foreground">5. Data Retention & Security</h2>
          <p className="text-muted-foreground">
            We store data using industry-standard encrypted storage and isolated tenant schemas. Snapshots, visual diffs, and change histories are retained for as long as your workspace remains active, or until you choose to delete monitored assets.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-foreground">6. Your Rights (GDPR / CCPA)</h2>
          <p className="text-muted-foreground">
            Depending on your jurisdiction, you possess rights to access, rectify, port, or request deletion of your personal data. You may exercise these rights at any time by contacting us at{" "}
            <a href="mailto:privacy@competitorradar.io" className="text-primary hover:underline font-medium">
              privacy@competitorradar.io
            </a>.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold text-foreground">7. Contact Information</h2>
          <p className="text-muted-foreground">
            If you have questions or concerns regarding this Privacy Policy, please email us at{" "}
            <a href="mailto:legal@competitorradar.io" className="text-primary hover:underline font-medium">
              legal@competitorradar.io
            </a>.
          </p>
        </section>
      </div>
    </div>
  );
}
