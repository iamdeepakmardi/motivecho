export default function AppLoading() {
  return (
    <div className="flex-1 flex flex-col min-w-0 animate-pulse">
      {/* Header Skeleton */}
      <div className="h-16 border-b border-neutral-200/80 bg-white px-6 sm:px-8 flex items-center justify-between">
        <div className="h-6 w-40 bg-neutral-200/80 rounded-md" />
        <div className="flex items-center gap-3">
          <div className="h-9 w-28 bg-neutral-200/70 rounded-lg" />
          <div className="h-9 w-9 bg-neutral-200/70 rounded-lg" />
        </div>
      </div>

      {/* Content Skeleton */}
      <main className="p-6 sm:p-8 space-y-6 max-w-7xl w-full">
        {/* Metric Cards Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-neutral-200/70 bg-white p-5 space-y-3 shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-24 bg-neutral-200/80 rounded" />
                <div className="h-7 w-7 bg-neutral-100 rounded-lg" />
              </div>
              <div className="h-7 w-16 bg-neutral-200 rounded-md" />
              <div className="h-3 w-28 bg-neutral-100 rounded" />
            </div>
          ))}
        </div>

        {/* Primary Content Card Skeleton */}
        <div className="rounded-2xl border border-neutral-200/70 bg-white p-6 shadow-2xs space-y-5">
          <div className="flex items-center justify-between">
            <div className="space-y-1.5">
              <div className="h-5 w-48 bg-neutral-200 rounded" />
              <div className="h-3 w-64 bg-neutral-100 rounded" />
            </div>
            <div className="h-8 w-24 bg-neutral-100 rounded-lg" />
          </div>

          <div className="space-y-3 pt-2">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="h-16 rounded-xl border border-neutral-100 bg-neutral-50/50 p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-neutral-200/80 shrink-0" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-40 bg-neutral-200 rounded" />
                    <div className="h-3 w-24 bg-neutral-100 rounded" />
                  </div>
                </div>
                <div className="h-6 w-20 bg-neutral-200/60 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
