export function DubLogoCloud() {
  const logos = [
    {
      name: "Vercel",
      svg: (
        <svg className="h-4 sm:h-5 w-auto" viewBox="0 0 1155 1000" fill="currentColor">
          <path d="m577.3 0 577.4 1000H0z" />
        </svg>
      ),
    },
    {
      name: "Supabase",
      svg: (
        <svg className="h-5 sm:h-6 w-auto" viewBox="0 0 24 24" fill="currentColor">
          <path d="M21.362 9.354H12V.396a.396.396 0 0 0-.716-.233L.32 14.242a.396.396 0 0 0 .307.638H10v9.117a.396.396 0 0 0 .716.233l10.963-14.08a.396.396 0 0 0-.317-.796z" />
        </svg>
      ),
    },
    {
      name: "Raycast",
      svg: (
        <svg className="h-5 sm:h-6 w-auto" viewBox="0 0 24 24" fill="currentColor">
          <path d="M16.5 2.5a4 4 0 0 0-4 4v1h-1a4 4 0 0 0-4 4v1h-1a4 4 0 0 0-4 4v1h1a4 4 0 0 0 4-4v-1h1a4 4 0 0 0 4-4v-1h1a4 4 0 0 0 4-4v-1z" />
          <path d="M12.5 16.5a4 4 0 0 0 4-4v-1h1a4 4 0 0 0 4-4v-1h1a4 4 0 0 0-4-4h-1a4 4 0 0 0-4 4v1h-1a4 4 0 0 0-4 4v1h-1a4 4 0 0 0 4 4z" opacity="0.5" />
        </svg>
      ),
    },
    {
      name: "Clerk",
      svg: (
        <svg className="h-5 sm:h-6 w-auto" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 14.93V15a3 3 0 0 0-2-2.82V9h2v1.18A3 3 0 0 0 15 13v3.93a8 8 0 1 1-2-14.93z" />
        </svg>
      ),
    },
    {
      name: "Cal.com",
      svg: (
        <svg className="h-4 sm:h-5 w-auto" viewBox="0 0 24 24" fill="currentColor">
          <path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2z" />
        </svg>
      ),
    },
  ];

  return (
    <section className="border-y border-neutral-200/80 bg-neutral-50/50 py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <p className="text-center text-xs font-mono font-medium uppercase tracking-wider text-neutral-500">
          Monitoring the fastest-moving SaaS ecosystems — so you never get blindsided
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-8 md:gap-14 text-neutral-400">
          {logos.map((logo) => (
            <div
              key={logo.name}
              className="flex items-center gap-2 transition-all hover:text-neutral-900 hover:scale-105"
              title={logo.name}
            >
              <div className="h-5 w-auto flex items-center justify-center">
                {logo.svg}
              </div>
              <span className="text-sm font-semibold tracking-tight">
                {logo.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
