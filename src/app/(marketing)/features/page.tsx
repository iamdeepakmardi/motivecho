export default function Features() {
  return (
    <div className="container max-w-4xl mx-auto py-24 px-4">
      <h1 className="text-4xl font-bold tracking-tight mb-8">Features</h1>
      <div className="space-y-12">
        <div>
          <h2 className="text-2xl font-semibold mb-4">Real-time monitoring</h2>
          <p className="text-muted-foreground text-lg">
            We track pricing pages, feature lists, and homepage positioning
            hourly. If a competitor changes a single word that matters,
            you&apos;ll know.
          </p>
        </div>
        <div>
          <h2 className="text-2xl font-semibold mb-4">AI Interpretation</h2>
          <p className="text-muted-foreground text-lg">
            Don&apos;t just look at a raw HTML diff. Our AI explains exactly
            what the change means strategically and how your sales team should
            counter it.
          </p>
        </div>
        <div>
          <h2 className="text-2xl font-semibold mb-4">Executive Reporting</h2>
          <p className="text-muted-foreground text-lg">
            Automatically generate beautiful, exportable PDF reports that
            summarize the week or month&apos;s competitive movements for your
            leadership team.
          </p>
        </div>
      </div>
    </div>
  );
}
