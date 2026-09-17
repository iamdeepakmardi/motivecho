/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  SplitSquareHorizontal,
  Columns2,
  Smartphone,
  Monitor,
  Maximize2,
  ExternalLink,
  Sparkles,
  Eye,
  Camera,
  Clock,
  Zap,
  Loader2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { format } from "date-fns";
import {
  generateVisualDiffHeatmap,
  type VisualDiffResult,
} from "@/lib/utils/visual-diff";

export interface ChangeTimelineEvent {
  id: string;
  detectedAt: string;
  title: string;
  type?: string;
  impact?: "high" | "medium" | "low" | string;
  beforeScreenshotUrl?: string;
  afterScreenshotUrl?: string;
  aiExplanation?: string;
  pagePath?: string;
  sourceUrl?: string;
  isLocked?: boolean;
}

export interface VisualDiffViewerProps {
  beforeUrl?: string;
  afterUrl?: string;
  pagePath?: string;
  competitorName?: string;
  changeTitle?: string;
  title?: string;
  sourceUrl?: string;
  detectedAt?: string;
  // Optional date / change events for interactive date navigation
  changeEvents?: ChangeTimelineEvent[];
  selectedChangeId?: string;
  onSelectChangeId?: (id: string) => void;
  beforeDate?: string;
  afterDate?: string;
}

export function VisualDiffViewer({
  beforeUrl,
  afterUrl,
  pagePath = "/",
  competitorName = "Competitor",
  changeTitle = "Visual Change Detected",
  title,
  sourceUrl,
  detectedAt,
  changeEvents = [],
  selectedChangeId,
  onSelectChangeId,
  beforeDate,
  afterDate,
}: VisualDiffViewerProps) {
  // Local active change selection if controlled or uncontrolled
  const [uncontrolledSelectedId, setUncontrolledSelectedId] = useState<string>(
    () => (changeEvents.length > 0 ? changeEvents[0].id : "")
  );

  const activeSelectedId = selectedChangeId ?? uncontrolledSelectedId;
  const activeEvent = changeEvents.find((e) => e.id === activeSelectedId);

  // Active URLs derived from selected change event or direct props
  const effectiveBeforeUrl = activeEvent?.beforeScreenshotUrl ?? beforeUrl;
  const effectiveAfterUrl = activeEvent?.afterScreenshotUrl ?? afterUrl;
  const effectiveTitle = activeEvent?.title ?? title ?? changeTitle;
  const effectiveDetectedAt = activeEvent?.detectedAt ?? detectedAt;
  const effectiveExplanation = activeEvent?.aiExplanation;

  const [sliderPos, setSliderPos] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [mode, setMode] = useState<"slider" | "side-by-side" | "heatmap">("slider");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHighlightOverlay, setShowHighlightOverlay] = useState(true);
  const [heatmapResult, setHeatmapResult] = useState<VisualDiffResult | null>(null);
  const [generatingHeatmap, setGeneratingHeatmap] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const [failedBeforeUrl, setFailedBeforeUrl] = useState<string | null>(null);
  const [failedAfterUrl, setFailedAfterUrl] = useState<string | null>(null);

  const activeBefore =
    effectiveBeforeUrl && failedBeforeUrl !== effectiveBeforeUrl
      ? effectiveBeforeUrl
      : "";
  const activeAfter =
    effectiveAfterUrl && failedAfterUrl !== effectiveAfterUrl
      ? effectiveAfterUrl
      : "";

  // Track previous snapshot URLs to adjust heatmap state during render without effect cascading
  const [prevUrls, setPrevUrls] = useState({ before: activeBefore, after: activeAfter });
  if (prevUrls.before !== activeBefore || prevUrls.after !== activeAfter) {
    setPrevUrls({ before: activeBefore, after: activeAfter });
    setHeatmapResult(null);
  }

  // Explicit, on-demand heatmap generator callback (avoids set-state-in-effect warnings)
  const handleGenerateHeatmap = useCallback(async () => {
    if (!activeBefore || !activeAfter || generatingHeatmap) return;
    setGeneratingHeatmap(true);
    try {
      const res = await generateVisualDiffHeatmap(activeBefore, activeAfter);
      setHeatmapResult(res);
    } catch (err) {
      console.warn("[VisualDiffViewer] Heatmap notice:", err);
    } finally {
      setGeneratingHeatmap(false);
    }
  }, [activeBefore, activeAfter, generatingHeatmap]);

  const handleBeforeError = () => {
    if (effectiveBeforeUrl) setFailedBeforeUrl(effectiveBeforeUrl);
  };
  const handleAfterError = () => {
    if (effectiveAfterUrl) setFailedAfterUrl(effectiveAfterUrl);
  };

  // Drag calculation
  const updatePosFromEvent = useCallback((clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
    const percentage = (x / rect.width) * 100;
    setSliderPos(Math.round(percentage));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updatePosFromEvent(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updatePosFromEvent(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignored if capture already lost
    }
  };

  // Change Event / Date selection handling
  const handleSelectEvent = (id: string) => {
    setUncontrolledSelectedId(id);
    if (onSelectChangeId) {
      onSelectChangeId(id);
    }
  };

  const currentEventIndex = changeEvents.findIndex((e) => e.id === activeSelectedId);
  const hasPrevious = currentEventIndex < changeEvents.length - 1;
  const hasNext = currentEventIndex > 0;

  const handlePrevChange = () => {
    if (hasPrevious) {
      handleSelectEvent(changeEvents[currentEventIndex + 1].id);
    }
  };

  const handleNextChange = () => {
    if (hasNext) {
      handleSelectEvent(changeEvents[currentEventIndex - 1].id);
    }
  };

  return (
    <div className="space-y-3">
      {/* Compact Date Timeline Selector (Only if multiple change events exist) */}
      {changeEvents.length > 1 && (
        <div className="flex items-center gap-2 p-2 rounded-lg border bg-muted/30 text-xs overflow-x-auto">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider shrink-0 flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-primary" />
            Dates:
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {changeEvents.map((evt) => {
              const isSelected = evt.id === activeSelectedId;
              const formattedDate = format(new Date(evt.detectedAt), "MMM d, h:mm a");
              return (
                <button
                  key={evt.id}
                  onClick={() => handleSelectEvent(evt.id)}
                  type="button"
                  className={`shrink-0 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                    isSelected
                      ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                      : "bg-background/80 hover:bg-muted text-muted-foreground border"
                  }`}
                >
                  {formattedDate}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-muted/40 border rounded-lg text-xs">
        {/* Mode Switcher */}
        <div className="flex items-center gap-1 bg-background/80 p-1 rounded-md border shadow-xs">
          <Button
            variant={mode === "slider" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2.5 text-xs font-medium"
            onClick={() => setMode("slider")}
          >
            <SplitSquareHorizontal className="mr-1.5 h-3.5 w-3.5" />
            Split Slider
          </Button>
          <Button
            variant={mode === "side-by-side" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2.5 text-xs font-medium"
            onClick={() => setMode("side-by-side")}
          >
            <Columns2 className="mr-1.5 h-3.5 w-3.5" />
            Side by Side
          </Button>
          <Button
            variant={mode === "heatmap" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2.5 text-xs font-medium"
            onClick={() => {
              setMode("heatmap");
              if (!heatmapResult && !generatingHeatmap) {
                handleGenerateHeatmap();
              }
            }}
          >
            <Sparkles className="mr-1.5 h-3.5 w-3.5 text-red-500" />
            Diff Heatmap
          </Button>
        </div>

        {/* Live Visual Delta Percentage Badge */}
        {heatmapResult && (
          <Badge
            variant="outline"
            className="font-mono text-[11px] border-red-500/30 text-red-400 bg-red-500/10 shrink-0 flex items-center gap-1"
          >
            🔥 {heatmapResult.diffPercentage}% Visual Delta
          </Badge>
        )}

        {/* Viewport Switcher, Highlights, & Fullscreen */}
        <div className="flex items-center gap-1.5">
          <Button
            variant={showHighlightOverlay ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2.5 text-xs gap-1"
            onClick={() => {
              setShowHighlightOverlay((prev) => !prev);
              if (!heatmapResult && !generatingHeatmap) {
                handleGenerateHeatmap();
              }
            }}
            title="Toggle Difference Highlights"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Diff Mode</span>
          </Button>

          <div className="flex items-center gap-1 bg-background/80 p-1 rounded-md border shadow-xs">
            <Button
              variant={device === "desktop" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setDevice("desktop")}
              title="Desktop 1440px"
            >
              <Monitor className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={device === "mobile" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setDevice("mobile")}
              title="Mobile 390px"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </Button>
          </div>

          <Dialog open={isFullscreen} onOpenChange={setIsFullscreen}>
            <DialogTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  title="Fullscreen View"
                />
              }
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </DialogTrigger>
            <DialogContent className="max-w-6xl w-[95vw] h-[90vh] p-0 flex flex-col bg-neutral-950 border-neutral-800">
              <DialogHeader className="p-3 border-b border-neutral-800 bg-neutral-900 text-neutral-200">
                <DialogTitle className="text-sm font-mono flex items-center justify-between">
                  <span>
                    Full-Page Visual Inspector: {pagePath || sourceUrl}
                  </span>
                  <Badge
                    variant="outline"
                    className="text-neutral-400 border-neutral-700"
                  >
                    1440px High-Res Visual Diff
                  </Badge>
                </DialogTitle>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto p-4 flex justify-center bg-neutral-950">
                <div className="w-full max-w-5xl space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Badge className="bg-neutral-800 text-neutral-300">
                          BEFORE (PREVIOUS BASELINE)
                        </Badge>
                        {beforeDate && (
                          <span className="text-xs text-neutral-400">
                            {beforeDate}
                          </span>
                        )}
                      </div>
                      {activeBefore ? (
                        <img
                          src={activeBefore}
                          alt="Before full page"
                          onError={handleBeforeError}
                          className="w-full h-auto rounded border border-neutral-800 block bg-neutral-900"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center p-12 text-center text-neutral-500 bg-neutral-900/50 rounded border border-neutral-800 min-h-[250px]">
                          <Camera className="h-6 w-6 mb-2 opacity-40" />
                          <p className="text-xs">No previous baseline snapshot</p>
                        </div>
                      )}
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Badge className="bg-emerald-600 text-white">
                          AFTER (LIVE DETECTED UPDATE)
                        </Badge>
                        {effectiveDetectedAt && (
                          <span className="text-xs text-neutral-400">
                            {format(new Date(effectiveDetectedAt), "MMM d, yyyy")}
                          </span>
                        )}
                      </div>
                      {activeAfter ? (
                        <img
                          src={activeAfter}
                          alt="After full page"
                          onError={handleAfterError}
                          className="w-full h-auto rounded border border-neutral-800 block bg-neutral-900"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center p-12 text-center text-neutral-500 bg-neutral-900/50 rounded border border-neutral-800 min-h-[250px]">
                          <Camera className="h-6 w-6 mb-2 opacity-40" />
                          <p className="text-xs">No live update snapshot recorded</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Interactive Range Scrub Bar (Always displayed when comparison slider mode is active) */}
      {mode === "slider" && activeBefore && activeAfter && (
        <div className="flex items-center gap-2 p-2 bg-background/95 border rounded-lg shadow-xs text-xs">
          <Button
            variant={sliderPos <= 10 ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2 text-[11px]"
            onClick={() => setSliderPos(0)}
            title="View 100% Before Snapshot"
          >
            ◀ 100% Before
          </Button>

          <div className="flex-1 flex items-center gap-2">
            <input
              type="range"
              min="0"
              max="100"
              value={sliderPos}
              onChange={(e) => setSliderPos(Number(e.target.value))}
              className="w-full h-2 bg-muted rounded-lg appearance-none cursor-ew-resize accent-primary"
              aria-label="Image Comparison Slider Position"
            />
            <Badge
              variant="outline"
              className="font-mono text-[10px] w-14 text-center shrink-0 justify-center"
            >
              {sliderPos}%
            </Badge>
          </div>

          <Button
            variant={sliderPos >= 45 && sliderPos <= 55 ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2 text-[11px]"
            onClick={() => setSliderPos(50)}
            title="Reset to 50/50 Split"
          >
            50/50 Split
          </Button>

          <Button
            variant={sliderPos >= 90 ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2 text-[11px]"
            onClick={() => setSliderPos(100)}
            title="View 100% After Snapshot"
          >
            100% After ▶
          </Button>
        </div>
      )}

      {/* Main Diff Display Area with Full Page Vertical Scrolling */}
      <div
        className={`mx-auto transition-all ${
          device === "mobile" ? "max-w-sm" : "w-full"
        }`}
      >
        {!activeBefore && !activeAfter ? (
          <div className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground bg-neutral-950 rounded-lg border border-border/80 min-h-[300px]">
            <Camera className="h-8 w-8 mb-2 opacity-40 text-neutral-400" />
            <p className="text-sm font-medium text-neutral-200">
              No Visual Snapshots Available
            </p>
            <p className="text-xs text-neutral-400 max-w-sm mt-1">
              Visual comparisons will appear automatically when crawler scans record changes.
            </p>
          </div>
        ) : mode === "slider" && activeBefore && activeAfter ? (
          /* Slider Comparison Mode */
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="relative select-none max-h-[640px] overflow-y-auto rounded-lg border border-border/80 bg-neutral-950 shadow-inner cursor-ew-resize group scrollbar-thin touch-none"
          >
            {/* Top Badge overlay */}
            <div className="sticky top-3 z-30 flex justify-between px-3 pointer-events-none">
              <Badge
                variant="secondary"
                className="bg-neutral-900/90 text-neutral-200 font-mono text-[11px] shadow-sm backdrop-blur border border-neutral-700"
              >
                ◀ BEFORE {beforeDate ? `(${beforeDate})` : "(BASELINE)"}
              </Badge>
              <Badge className="bg-emerald-600/95 text-white font-mono text-[11px] shadow-sm backdrop-blur border border-emerald-500">
                AFTER {effectiveDetectedAt ? `(${format(new Date(effectiveDetectedAt), "MMM d")})` : "(LIVE UPDATE)"} ▶
              </Badge>
            </div>

            {/* Container for aligned full page images */}
            <div className="relative w-full">
              {/* After Image (Base layer) */}
              <img
                src={activeAfter}
                alt="After state"
                onError={handleAfterError}
                className="w-full h-auto block select-none pointer-events-none bg-neutral-900"
              />

              {/* Before Image (GPU Accelerated CSS clip-path layer) */}
              <div
                className="absolute inset-0 w-full h-full pointer-events-none"
                style={{
                  clipPath: `inset(0 ${100 - sliderPos}% 0 0)`,
                }}
              >
                <img
                  src={activeBefore}
                  alt="Before state"
                  onError={handleBeforeError}
                  className="w-full h-auto block select-none pointer-events-none bg-neutral-900"
                />
              </div>

              {/* Draggable Divider Line & Handle */}
              <div
                className="absolute inset-y-0 flex items-center justify-center -ml-3 z-20 pointer-events-none"
                style={{ left: `${sliderPos}%` }}
              >
                <div className="absolute inset-y-0 left-3 w-0.5 bg-primary shadow-[0_0_12px_rgba(99,102,241,0.9)]" />
                <div className="sticky top-1/2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-primary text-primary-foreground shadow-xl group-hover:scale-110 transition-transform">
                  <SplitSquareHorizontal className="h-4 w-4" />
                </div>
              </div>
            </div>
          </div>
        ) : mode === "slider" ? (
          /* Single snapshot display if only one side is available */
          <div className="space-y-2">
            <div className="p-2.5 rounded-lg border border-amber-500/20 bg-amber-500/5 text-amber-600 dark:text-amber-400 text-xs flex items-center gap-2">
              <Zap className="h-4 w-4 shrink-0" />
              <span>
                {activeBefore
                  ? "Baseline snapshot active. Awaiting subsequent scan to unlock before/after split slider."
                  : "Single snapshot detected. A prior baseline is being prepared to enable the dual-mode slider."}
              </span>
            </div>

            <div className="relative select-none max-h-[640px] overflow-y-auto rounded-lg border border-border/80 bg-neutral-950 shadow-inner scrollbar-thin">
              <div className="sticky top-3 z-30 flex justify-end px-3 pointer-events-none">
                <Badge className="bg-emerald-600/95 text-white font-mono text-[11px] shadow-sm backdrop-blur border border-emerald-500">
                  {activeAfter ? "CURRENT LIVE SNAPSHOT" : "BASELINE SNAPSHOT"}
                </Badge>
              </div>
              <img
                src={activeAfter || activeBefore}
                alt="Website Snapshot"
                onError={activeAfter ? handleAfterError : handleBeforeError}
                className="w-full h-auto block select-none bg-neutral-900"
              />
            </div>
          </div>
        ) : mode === "heatmap" ? (
          /* Pixelmatch Heatmap Mode */
          <div className="space-y-2">
            <div className="flex items-center justify-between p-2.5 rounded-lg border border-red-500/20 bg-red-500/5 text-xs text-red-400">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-red-500" />
                <span>
                  <strong>Pixelmatch Heatmap Engine:</strong> Altered regions are highlighted in vivid red with anti-aliasing filtering.
                </span>
              </div>
              {heatmapResult && (
                <Badge className="bg-red-600/90 text-white font-mono text-[11px] border-none shrink-0">
                  {heatmapResult.diffPercentage}% Change
                </Badge>
              )}
            </div>

            <div className="relative select-none max-h-[640px] overflow-y-auto rounded-lg border border-border/80 bg-neutral-950 shadow-inner scrollbar-thin">
              {generatingHeatmap ? (
                <div className="flex flex-col items-center justify-center p-16 text-center text-muted-foreground min-h-[350px]">
                  <Loader2 className="h-8 w-8 mb-3 animate-spin text-red-500" />
                  <p className="text-sm font-medium text-neutral-200">
                    Computing Visual Pixel Difference...
                  </p>
                  <p className="text-xs text-neutral-400 mt-1">
                    Analyzing pixel buffers and filtering subpixel antialiasing.
                  </p>
                </div>
              ) : heatmapResult?.diffDataUrl ? (
                <div className="relative">
                  <div className="sticky top-3 z-30 flex justify-between px-3 pointer-events-none">
                    <Badge className="bg-neutral-900/90 text-neutral-200 font-mono text-[11px] shadow-sm backdrop-blur border border-neutral-700">
                      DIFF HEATMAP OVERLAY
                    </Badge>
                    <Badge className="bg-red-600/95 text-white font-mono text-[11px] shadow-sm backdrop-blur border border-red-500">
                      {heatmapResult.diffPercentage}% ALTERED
                    </Badge>
                  </div>
                  <img
                    src={heatmapResult.diffDataUrl}
                    alt="Visual difference heatmap"
                    className="w-full h-auto block select-none bg-neutral-900"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-12 text-center text-muted-foreground min-h-[300px]">
                  <Camera className="h-8 w-8 mb-2 opacity-40 text-neutral-400" />
                  <p className="text-sm font-medium text-neutral-200">
                    {activeBefore && activeAfter
                      ? "Visual Heatmap Ready to Compute"
                      : "Both Snapshots Required"}
                  </p>
                  <p className="text-xs text-neutral-400 max-w-sm mt-1 mb-4">
                    {activeBefore && activeAfter
                      ? "Run in-browser pixel difference comparison with anti-aliasing detection."
                      : "Heatmap comparison requires both a baseline and a subsequent crawl snapshot."}
                  </p>
                  {activeBefore && activeAfter && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="gap-2 text-xs"
                      onClick={handleGenerateHeatmap}
                      disabled={generatingHeatmap}
                    >
                      <Sparkles className="h-3.5 w-3.5 text-red-500" />
                      Compute Pixel Delta
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Side by Side Mode with Synced Full Page Scrolling */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Before */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                <span className="font-semibold text-neutral-300">
                  Previous Baseline
                </span>
                <Badge variant="outline" className="text-[10px]">
                  {beforeDate || "Snapshot #1"}
                </Badge>
              </div>
              <div className="max-h-[640px] overflow-y-auto rounded-lg border border-border/80 bg-neutral-950 scrollbar-thin">
                {activeBefore ? (
                  <img
                    src={activeBefore}
                    alt="Before full page"
                    onError={handleBeforeError}
                    className="w-full h-auto block select-none bg-neutral-900"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-12 text-center text-neutral-500 bg-neutral-900/50 min-h-[250px]">
                    <Camera className="h-6 w-6 mb-2 opacity-40" />
                    <p className="text-xs">No previous baseline snapshot</p>
                  </div>
                )}
              </div>
            </div>

            {/* After */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                <span className="font-semibold text-emerald-400">
                  Current Live Update
                </span>
                <Badge className="bg-emerald-600 text-white text-[10px]">
                  {effectiveDetectedAt ? format(new Date(effectiveDetectedAt), "MMM d, yyyy") : "Snapshot #2"}
                </Badge>
              </div>
              <div className="max-h-[640px] overflow-y-auto rounded-lg border border-border/80 bg-neutral-950 scrollbar-thin">
                {activeAfter ? (
                  <img
                    src={activeAfter}
                    alt="After full page"
                    onError={handleAfterError}
                    className="w-full h-auto block select-none bg-neutral-900"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-12 text-center text-neutral-500 bg-neutral-900/50 min-h-[250px]">
                    <Camera className="h-6 w-6 mb-2 opacity-40" />
                    <p className="text-xs">No live update snapshot recorded</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer telemetry */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <span>
            {effectiveTitle ? (
              <strong className="text-foreground">{effectiveTitle} • </strong>
            ) : null}
            Drag slider horizontally or use the scrub bar to reveal before & after changes
          </span>
        </div>
        <div className="flex items-center gap-2">
          {sourceUrl && (
            <a
              href={sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline flex items-center gap-1"
            >
              Inspect Source <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
