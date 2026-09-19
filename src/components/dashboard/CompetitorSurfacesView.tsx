"use client";

import { useState } from "react";
import {
  Globe,
  ExternalLink,
  Maximize2,
  X,
  Camera,
  Clock,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/utils";
import { ImageDiffSlider } from "@/components/dashboard/ImageDiffSlider";

export interface SnapshotData {
  id: string;
  createdAt: Date | string;
  screenshotUrl: string | null;
  httpStatus: number;
  sha256Hash?: string;
}

export interface PageSurfaceData {
  id: string;
  url: string;
  pageType: string;
  crawlFrequency: number;
  lastCrawlStatus: string;
  lastCrawledAt: Date | string | null;
  snapshots: SnapshotData[];
}

interface CompetitorSurfacesViewProps {
  pages: PageSurfaceData[];
  domainName: string;
}

export function CompetitorSurfacesView({
  pages,
  domainName,
}: CompetitorSurfacesViewProps) {
  const [selectedPage, setSelectedPage] = useState<PageSurfaceData | null>(
    null,
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-bold text-base text-neutral-900 flex items-center gap-2">
          <Globe className="h-4 w-4 text-neutral-600" />
          <span>Monitored Surfaces & Live Snapshots ({pages.length})</span>
        </h3>
        <span className="text-xs text-neutral-500">
          Click any surface to compare Before & After snapshots
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {pages.map((page) => {
          // Find all valid snapshots with screenshots, sorted most recent first
          const validSnapshots = page.snapshots.filter(
            (s) => s.screenshotUrl && s.screenshotUrl.trim().length > 0,
          );
          const latestWithScreenshot = validSnapshots[0];
          const hasMultipleSnapshots = validSnapshots.length >= 2;
          const hasScreenshot = Boolean(latestWithScreenshot);

          return (
            <div
              key={page.id}
              className="rounded-2xl border border-neutral-200/80 bg-white overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
            >
              {/* Header Bar */}
              <div className="p-3.5 bg-neutral-50/70 border-b border-neutral-100 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                  </div>
                  <span className="text-[11px] font-mono text-neutral-600 truncate bg-white px-2 py-0.5 rounded border border-neutral-200/70">
                    {page.url}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-semibold text-[10px] text-neutral-800 uppercase tracking-wider bg-neutral-200/70 px-2 py-0.5 rounded">
                    {page.pageType}
                  </span>
                  <a
                    href={page.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-neutral-400 hover:text-neutral-700 p-1"
                    title="Open live URL"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* Screenshot Visual Preview */}
              <div
                onClick={() => {
                  if (hasScreenshot) {
                    setSelectedPage(page);
                  }
                }}
                className={`relative bg-neutral-900 aspect-[16/10] overflow-hidden group/thumb ${
                  hasScreenshot ? "cursor-pointer" : ""
                }`}
              >
                {hasScreenshot && latestWithScreenshot?.screenshotUrl ? (
                  <div className="relative w-full h-full">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={latestWithScreenshot.screenshotUrl}
                      alt={`${domainName} ${page.pageType} snapshot`}
                      className="w-full h-full object-cover object-top transition-transform duration-300 group-hover/thumb:scale-[1.02]"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-end justify-between p-4 text-white">
                      <span className="text-xs font-semibold flex items-center gap-1.5">
                        <Maximize2 className="h-3.5 w-3.5" />
                        {hasMultipleSnapshots
                          ? "Click to open Before/After comparison slider"
                          : "Click to inspect capture"}
                      </span>
                      <span className="text-[11px] font-mono opacity-80">
                        {formatRelativeTime(latestWithScreenshot.createdAt)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-neutral-50 border-b border-neutral-100">
                    <div className="h-10 w-10 rounded-xl bg-neutral-100 flex items-center justify-center text-neutral-400 mb-2">
                      <Camera className="h-5 w-5 animate-pulse" />
                    </div>
                    <span className="text-xs font-semibold text-neutral-700">
                      Processing Visual Snapshot
                    </span>
                    <p className="text-[11px] text-neutral-500 mt-1 max-w-xs">
                      Cloudflare headless browser is generating the baseline
                      capture.
                    </p>
                  </div>
                )}
              </div>

              {/* Footer Meta & Actions */}
              <div className="p-4 bg-white flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  {hasScreenshot ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                      Live Screenshot
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                      <Clock className="h-3 w-3 text-amber-600 animate-spin" />
                      Crawling
                    </span>
                  )}
                  <span className="text-neutral-400 text-[11px]">
                    {validSnapshots.length}{" "}
                    {validSnapshots.length === 1 ? "snapshot" : "snapshots"}
                  </span>
                </div>

                {hasScreenshot && (
                  <button
                    type="button"
                    onClick={() => setSelectedPage(page)}
                    className={`inline-flex items-center gap-1 font-semibold text-xs px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                      hasMultipleSnapshots
                        ? "bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200"
                        : "text-neutral-900 hover:text-purple-600"
                    }`}
                  >
                    {hasMultipleSnapshots ? (
                      <>
                        <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                        <span>Compare Slider</span>
                      </>
                    ) : (
                      <>
                        <span>Inspect</span>
                        <Maximize2 className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Before & After Visual Comparison Modal */}
      {selectedPage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6"
          onClick={() => setSelectedPage(null)}
        >
          <div
            className="relative bg-white rounded-2xl border border-neutral-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header Bar */}
            <div className="p-4 bg-neutral-900 text-white flex items-center justify-between border-b border-neutral-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xs font-mono uppercase bg-purple-500/20 text-purple-300 border border-purple-500/30 px-2 py-0.5 rounded font-bold shrink-0">
                  {selectedPage.pageType}
                </span>
                <span className="text-sm font-mono text-neutral-300 truncate">
                  {selectedPage.url}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={selectedPage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
                >
                  <span>Open Live Page</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedPage(null)}
                  className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors cursor-pointer"
                  title="Close (Esc)"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Modal Body: ImageDiffSlider */}
            <div className="overflow-y-auto flex-1 p-4 sm:p-6 bg-neutral-50">
              {(() => {
                const valid = selectedPage.snapshots.filter(
                  (s) => s.screenshotUrl && s.screenshotUrl.trim().length > 0,
                );
                const after = valid[0];
                const before = valid[1] || null;

                if (!after) {
                  return (
                    <div className="p-12 text-center text-neutral-500">
                      No screenshot captured yet.
                    </div>
                  );
                }

                return (
                  <ImageDiffSlider
                    beforeSnapshot={
                      before
                        ? {
                            screenshotUrl: before.screenshotUrl,
                            createdAt: before.createdAt,
                          }
                        : null
                    }
                    afterSnapshot={{
                      screenshotUrl: after.screenshotUrl,
                      createdAt: after.createdAt,
                    }}
                    title={`${domainName} — ${selectedPage.pageType}`}
                  />
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
