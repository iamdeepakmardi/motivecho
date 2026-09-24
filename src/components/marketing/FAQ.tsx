export function FAQ() {
  const faqs = [
    {
      q: "How is Motivecho different from tools like Visualping?",
      a: "Generic page watchers alert you on pixel shifts, rotating testimonials, and cookie banners. Motivecho uses edge HTML normalization and Jaccard token filtering to suppress 97% of noise, and uses Google Gemini 2.0 Flash to decode the competitor's strategic motive and write counter-scripts for your sales team.",
    },
    {
      q: "What is Instant Vault Backfill?",
      a: "When you add a competitor that another user has already been tracking, you don't wait for your first crawl. You immediately unlock months of historical screenshots, normalized HTML snapshots, and detected price changes from our shared Radar Vault.",
    },
    {
      q: "How does Motivecho bypass bot protection on competitor sites?",
      a: "Our crawler runs in isolated Cloudflare Workers with Puppeteer and headless browser rendering. It emulates realistic user agents, viewport settling, and stealth webdriver scripts to reliably render complex single-page apps (SPAs) and React sites.",
    },
    {
      q: "Can I receive alerts in Slack or Discord?",
      a: "Yes. In your settings, simply paste your incoming Slack or Discord webhook URL. High-impact alerts and sales battlecards will be posted directly to your team channel with threat score badges.",
    },
    {
      q: "Can I cancel or change my plan anytime?",
      a: "Yes. All subscriptions are processed through Dodo Payments. You can cancel with one click directly in your billing portal. You will retain Pro access until the end of your billing cycle.",
    },
  ];

  return (
    <section
      id="faq"
      className="border-t border-neutral-200/80 bg-neutral-50/50 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-neutral-200 text-xs font-mono font-semibold text-neutral-700 mb-3 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>FREQUENTLY ASKED QUESTIONS</span>
          </div>
          <h2 className="font-display text-3xl font-medium tracking-tight text-neutral-900 sm:text-5xl">
            Everything you need to know.
          </h2>
        </div>

        <div className="space-y-6">
          {faqs.map((faq) => (
            <div
              key={faq.q}
              className="rounded-xl border border-neutral-200/80 bg-white p-6 shadow-2xs"
            >
              <h3 className="text-base font-semibold text-neutral-900 mb-2">
                {faq.q}
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                {faq.a}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
