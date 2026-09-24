"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import {
  ChevronsLeftRight,
  Columns,
  Split,
  Eye,
  Maximize2,
  Minimize2,
  Clock,
  Sparkles,
  Monitor,
  Smartphone,
  Loader2,
  AlertCircle,
  RotateCcw,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import {
  generateVisualDiffHeatmap,
  type VisualDiffResult,
} from "@/lib/utils/visual-diff";

interface SnapshotItem {
  screenshotUrl: string | null;
  createdAt: Date | string;
}

interface ImageDiffSliderProps {
  beforeSnapshot?: SnapshotItem | null;
  afterSnapshot: SnapshotItem;
  title?: string;
}

export function ImageDiffSlider({
  beforeSnapshot,
  afterSnapshot,
  title,
}: ImageDiffSliderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [sliderPos, setSliderPos] = useState<number>(50); // percentage 0-100
  const [isDragging, setIsDragging] = useState(false);
  const [viewMode, setViewMode] = useState<
    "slider" | "side-by-side" | "toggle" | "heatmap"
  >("slider");
  const [activeToggle, setActiveToggle] = useState<"before" | "after">("after");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Heatmap state
  const [heatmapResult, setHeatmapResult] = useState<VisualDiffResult | null>(
    null,
  );
  const [generatingHeatmap, setGeneratingHeatmap] = useState(false);
  const [heatmapError, setHeatmapError] = useState<string | null>(null);

  const beforeUrl = beforeSnapshot?.screenshotUrl || undefined;
  const afterUrl = afterSnapshot?.screenshotUrl || undefined;

  // Reset heatmap state when URLs change
  useEffect(() => {
    setHeatmapResult(null);
    setHeatmapError(null);
  }, [beforeUrl, afterUrl]);

  // Escape key to exit fullscreen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen]);

  // On-demand canvas pixel heatmap calculation
  const handleGenerateHeatmap = useCallback(async () => {
    if (!beforeUrl || !afterUrl || generatingHeatmap) return;
    setGeneratingHeatmap(true);
    setHeatmapError(null);
    try {
      const res = await generateVisualDiffHeatmap(beforeUrl, afterUrl);
      setHeatmapResult(res);
    } catch (err: any) {
      console.warn("[ImageDiffSlider] Heatmap error:", err);
      setHeatmapError(
        err?.message || "Failed to generate visual pixel diff heatmap",
      );
    } finally {
      setGeneratingHeatmap(false);
    }
  }, [beforeUrl, afterUrl, generatingHeatmap]);

  // Handle pointer / drag calculation
  const handleMove = useCallback((clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPos(percentage);
  }, []);

  const handleMouseDown = () => setIsDragging(true);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      handleMove(e.clientX);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!isDragging || !e.touches[0]) return;
      handleMove(e.touches[0].clientX);
    };

    const onEnd = () => setIsDragging(false);

    if (isDragging) {
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onEnd);
      window.addEventListener("touchmove", onTouchMove);
      window.addEventListener("touchend", onEnd);
    }

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onEnd);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onEnd);
    };
  }, [isDragging, handleMove]);

  // Click directly on container to jump slider
  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    handleMove(e.clientX);
  };

  // Keyboard accessibility
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      setSliderPos((prev) => Math.max(0, prev - 5));
    } else if (e.key === "ArrowRight") {
      setSliderPos((prev) => Math.min(100, prev + 5));
    }
  };

  const [beforeImageError, setBeforeImageError] = useState(false);
  const [afterImageError, setAfterImageError] = useState(false);

  // Case 1: Neither before nor after screenshots are available
  if (!afterUrl && !beforeUrl) {
    return (
      <div className="rounded-2xl border border-neutral-200/80 bg-white overflow-hidden shadow-2xs space-y-3 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display font-bold text-sm text-neutral-900">
              Visual Screenshot Evidence
            </h3>
            <p className="text-xs text-neutral-500">
              Recorded on {formatDate(new Date(afterSnapshot.createdAt))}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            <AlertCircle className="h-3 w-3 text-amber-600" />
            DOM Text Diff Evidence
          </span>
        </div>

        <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-8 text-center space-y-2">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-200/60 text-neutral-600">
            <Eye className="h-5 w-5" />
          </div>
          <p className="text-xs font-semibold text-neutral-800">
            Visual screenshot image unavailable for this snapshot
          </p>
          <p className="text-[11px] text-neutral-500 max-w-md mx-auto">
            This change was detected and verified via structural HTML/DOM extraction. The modified lines, additions, and strategic motive are detailed in the analysis sections below.
          </p>
        </div>
      </div>
    );
  }

  // Case 2: Only before snapshot is available (after screenshot missing or pending)
  if (!afterUrl && beforeUrl) {
    return (
      <div className="rounded-2xl border border-neutral-200/80 bg-white overflow-hidden shadow-2xs space-y-3 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display font-bold text-sm text-neutral-900">
              Visual Screenshot Evidence
            </h3>
            <p className="text-xs text-neutral-500">
              Previous capture: {formatDate(new Date(beforeSnapshot?.createdAt || afterSnapshot.createdAt))}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-neutral-100 text-neutral-700">
            <Clock className="h-3 w-3 text-neutral-500" />
            Previous Snapshot (Current Image Pending)
          </span>
        </div>

        <div className="rounded-xl border border-neutral-200 overflow-hidden max-h-[600px] overflow-y-auto bg-neutral-50">
          <img
            src={beforeUrl}
            alt="Previous Webpage Snapshot"
            className="w-full h-auto object-top"
            onError={() => setBeforeImageError(true)}
          />
        </div>
        <p className="text-[11px] text-neutral-400 italic text-center">
          Showing previous baseline snapshot. Content changes are detailed in the text diff below.
        </p>
      </div>
    );
  }

  // Case 3: Only after snapshot is available (e.g. first baseline crawl)
  if (!beforeUrl && afterUrl) {
    return (
      <div className="rounded-2xl border border-neutral-200/80 bg-white overflow-hidden shadow-2xs space-y-3 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display font-bold text-sm text-neutral-900">
              Visual Screenshot Evidence
            </h3>
            <p className="text-xs text-neutral-500">
              Captured on {formatDate(new Date(afterSnapshot.createdAt))}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-neutral-100 text-neutral-700">
            <Sparkles className="h-3 w-3 text-purple-600" />
            Live Snapshot (Baseline Diff Unavailable)
          </span>
        </div>

        <div className="rounded-xl border border-neutral-200 overflow-hidden max-h-[600px] overflow-y-auto bg-neutral-50">
          <img
            src={afterUrl}
            alt="Webpage Snapshot"
            className="w-full h-auto object-top"
            onError={() => setAfterImageError(true)}
          />
        </div>
        <p className="text-[11px] text-neutral-400 italic text-center">
          Interactive Before/After comparison slider activates when consecutive visual captures are available.
        </p>
      </div>
    );
  }

  const containerContent = (
    <div
      className={`rounded-2xl border border-neutral-200/80 bg-white overflow-hidden shadow-2xs space-y-4 p-6 transition-all ${
        isFullscreen
          ? "fixed inset-0 z-50 rounded-none border-none p-6 bg-neutral-950 overflow-y-auto flex flex-col justify-between"
          : ""
      }`}
    >
      {/* Header & Controls Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3
              className={`font-display font-bold text-sm ${
                isFullscreen ? "text-white" : "text-neutral-900"
              }`}
            >
              Visual Diff Evidence & Comparison
            </h3>
            <span className="text-[10px] font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-full uppercase tracking-wider">
              Before vs After
            </span>
            {heatmapResult && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-red-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full shadow-2xs">
                🔥 {heatmapResult.diffPercentage}% Visual Delta
              </span>
            )}
          </div>
          <p
            className={`text-xs ${
              isFullscreen ? "text-neutral-400" : "text-neutral-500"
            }`}
          >
            Drag the slider, view side-by-side, or run the pixel diff heatmap to
            spot altered elements.
          </p>
        </div>

        {/* View mode & Device buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Mode selector */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-neutral-100 border border-neutral-200 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("slider")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-all ${
                viewMode === "slider"
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              <Split className="h-3.5 w-3.5" />
              <span>Slider</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("side-by-side")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-all ${
                viewMode === "side-by-side"
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              <Columns className="h-3.5 w-3.5" />
              <span>Side by Side</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("toggle")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-all ${
                viewMode === "toggle"
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Flip</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode("heatmap");
                if (!heatmapResult && !generatingHeatmap) {
                  handleGenerateHeatmap();
                }
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-all ${
                viewMode === "heatmap"
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-red-500" />
              <span>Diff Heatmap</span>
            </button>
          </div>

          {/* Desktop vs Mobile Viewport Switcher */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-neutral-100 border border-neutral-200 text-xs">
            <button
              type="button"
              onClick={() => setDevice("desktop")}
              className={`p-1 rounded-md transition-all ${
                device === "desktop"
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-500 hover:text-neutral-900"
              }`}
              title="Desktop View (Full Width)"
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDevice("mobile")}
              className={`p-1 rounded-md transition-all ${
                device === "mobile"
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-500 hover:text-neutral-900"
              }`}
              title="Mobile View (390px Viewport)"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Fullscreen toggle button */}
          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className={`p-1.5 rounded-lg border transition-colors ${
              isFullscreen
                ? "bg-neutral-800 border-neutral-700 text-white hover:bg-neutral-700"
                : "bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100"
            }`}
            title={isFullscreen ? "Exit Fullscreen (Esc)" : "Fullscreen View"}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Main Diff Content Container (Supports Device Responsive Frame) */}
      <div
        className={`mx-auto transition-all ${
          device === "mobile"
            ? "max-w-[400px] border-4 border-neutral-800 rounded-3xl p-1 bg-neutral-900 shadow-xl"
            : "w-full"
        }`}
      >
        {/* 1. SLIDER MODE */}
        {viewMode === "slider" && (
          <div className="space-y-2">
            {/* Quick jump presets */}
            <div className="flex items-center justify-between text-[11px] text-neutral-400 font-mono px-1">
              <span>Drag slider or click presets:</span>
              <div className="flex items-center gap-1">
                {[0, 25, 50, 75, 100].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSliderPos(preset)}
                    className={`px-2 py-0.5 rounded border text-[10px] font-medium transition-colors ${
                      sliderPos === preset
                        ? "bg-neutral-900 text-white border-neutral-900"
                        : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
            </div>

            <div
              ref={containerRef}
              onClick={handleContainerClick}
              onKeyDown={handleKeyDown}
              tabIndex={0}
              className="relative select-none overflow-hidden rounded-xl border border-neutral-200 bg-neutral-950 cursor-ew-resize max-h-[640px] overflow-y-auto group focus:outline-none focus:ring-2 focus:ring-neutral-400"
            >
              {/* Bottom Layer: BEFORE Image */}
              <img
                src={beforeUrl}
                alt="Before change snapshot"
                className="w-full h-auto block select-none pointer-events-none"
              />

              {/* Top Layer: AFTER Image with Clip-Path */}
              <div
                className="absolute inset-0 w-full h-full pointer-events-none select-none overflow-hidden"
                style={{
                  clipPath: `polygon(${sliderPos}% 0, 100% 0, 100% 100%, ${sliderPos}% 100%)`,
                }}
              >
                <img
                  src={afterUrl}
                  alt="After change snapshot"
                  className="w-full h-auto block select-none pointer-events-none"
                />
              </div>

              {/* Draggable Divider Line */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_10px_rgba(0,0,0,0.5)] z-20 pointer-events-none"
                style={{ left: `${sliderPos}%` }}
              >
                {/* Circular Handle */}
                <div
                  onMouseDown={handleMouseDown}
                  onTouchStart={handleMouseDown}
                  className="pointer-events-auto absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-lg border border-neutral-200 cursor-grab active:cursor-grabbing hover:scale-110 transition-transform text-neutral-800"
                >
                  <ChevronsLeftRight className="h-4 w-4" />
                </div>
              </div>

              {/* Floating Date Badges */}
              <div className="absolute bottom-3 left-3 z-10 pointer-events-none">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-xs text-white text-[10px] font-mono font-semibold">
                  <Clock className="h-3 w-3 text-red-400" />
                  BEFORE:{" "}
                  {beforeSnapshot?.createdAt
                    ? formatDate(new Date(beforeSnapshot.createdAt))
                    : "BASELINE"}
                </span>
              </div>
              <div className="absolute bottom-3 right-3 z-10 pointer-events-none">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-xs text-white text-[10px] font-mono font-semibold">
                  <Clock className="h-3 w-3 text-emerald-400" />
                  AFTER: {formatDate(new Date(afterSnapshot.createdAt))}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* 2. SIDE-BY-SIDE MODE */}
        {viewMode === "side-by-side" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-neutral-600">
                <span className="text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded text-[11px]">
                  BEFORE (Baseline)
                </span>
                <span className="text-[11px] font-mono text-neutral-400">
                  {beforeSnapshot?.createdAt
                    ? formatDate(new Date(beforeSnapshot.createdAt))
                    : ""}
                </span>
              </div>
              <div className="rounded-xl border border-neutral-200 overflow-hidden max-h-[580px] overflow-y-auto bg-neutral-50">
                <img
                  src={beforeUrl}
                  alt="Before snapshot"
                  className="w-full h-auto object-top"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-neutral-600">
                <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[11px]">
                  AFTER (Current Live)
                </span>
                <span className="text-[11px] font-mono text-neutral-400">
                  {formatDate(new Date(afterSnapshot.createdAt))}
                </span>
              </div>
              <div className="rounded-xl border border-neutral-200 overflow-hidden max-h-[580px] overflow-y-auto bg-neutral-50">
                <img
                  src={afterUrl}
                  alt="After snapshot"
                  className="w-full h-auto object-top"
                />
              </div>
            </div>
          </div>
        )}

        {/* 3. FLIP TOGGLE MODE */}
        {viewMode === "toggle" && (
          <div className="space-y-3">
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setActiveToggle("before")}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeToggle === "before"
                    ? "bg-red-600 text-white shadow-xs"
                    : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                }`}
              >
                Show Before{" "}
                {beforeSnapshot?.createdAt
                  ? `(${formatDate(new Date(beforeSnapshot.createdAt))})`
                  : ""}
              </button>
              <button
                type="button"
                onClick={() => setActiveToggle("after")}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeToggle === "after"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                }`}
              >
                Show After ({formatDate(new Date(afterSnapshot.createdAt))})
              </button>
            </div>

            <div
              onClick={() =>
                setActiveToggle(activeToggle === "before" ? "after" : "before")
              }
              className="rounded-xl border border-neutral-200 overflow-hidden max-h-[620px] overflow-y-auto bg-neutral-900 cursor-pointer relative group"
            >
              <img
                src={activeToggle === "before" ? beforeUrl : afterUrl}
                alt="Snapshot toggle"
                className="w-full h-auto object-top"
              />
              <div className="absolute top-3 right-3 bg-black/75 backdrop-blur-xs text-white text-[11px] px-3 py-1 rounded-md font-mono">
                Viewing: {activeToggle.toUpperCase()} (Click anywhere to flip)
              </div>
            </div>
          </div>
        )}

        {/* 4. CANVAS PIXEL HEATMAP MODE */}
        {viewMode === "heatmap" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-2.5 rounded-lg border border-red-500/20 bg-red-50/50 text-xs text-red-700">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-red-500" />
                <span>
                  <strong>Pixelmatch Heatmap Engine:</strong> Client-side HTML5
                  canvas compares both screenshots pixel-by-pixel. Altered
                  regions are illuminated in vivid red.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {heatmapResult && (
                  <button
                    type="button"
                    onClick={handleGenerateHeatmap}
                    disabled={generatingHeatmap}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 hover:text-red-900 underline"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Recompute
                  </button>
                )}
              </div>
            </div>

            <div className="relative select-none max-h-[640px] overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-950 shadow-inner">
              {generatingHeatmap ? (
                <div className="flex flex-col items-center justify-center p-16 text-center text-muted-foreground min-h-[350px]">
                  <Loader2 className="h-8 w-8 mb-3 animate-spin text-red-500" />
                  <p className="text-sm font-semibold text-white">
                    Computing Visual Pixel Heatmap...
                  </p>
                  <p className="text-xs text-neutral-400 mt-1 max-w-sm">
                    Analyzing raw pixel buffers in offscreen HTML5 canvas and
                    filtering anti-aliasing artifacts.
                  </p>
                </div>
              ) : heatmapError ? (
                <div className="flex flex-col items-center justify-center p-12 text-center min-h-[300px] space-y-3">
                  <AlertCircle className="h-8 w-8 text-red-500" />
                  <p className="text-sm font-medium text-red-400">
                    {heatmapError}
                  </p>
                  <button
                    type="button"
                    onClick={handleGenerateHeatmap}
                    className="px-3 py-1.5 rounded-md bg-white text-neutral-900 text-xs font-semibold shadow-xs hover:bg-neutral-100"
                  >
                    Try Again
                  </button>
                </div>
              ) : heatmapResult?.diffDataUrl ? (
                <div className="relative">
                  <div className="sticky top-3 z-30 flex justify-between px-3 pointer-events-none">
                    <span className="bg-neutral-900/90 text-neutral-200 font-mono text-[10px] px-2.5 py-1 rounded-md shadow-sm backdrop-blur-xs border border-neutral-700">
                      PIXEL DIFF HEATMAP
                    </span>
                    <span className="bg-red-600/95 text-white font-mono text-[10px] font-bold px-2.5 py-1 rounded-md shadow-sm backdrop-blur-xs border border-red-500">
                      {heatmapResult.diffPercentage}% ALTERED
                    </span>
                  </div>
                  <img
                    src={heatmapResult.diffDataUrl}
                    alt="Visual difference heatmap"
                    className="w-full h-auto block select-none bg-neutral-900"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-12 text-center min-h-[300px] space-y-3">
                  <Sparkles className="h-8 w-8 text-neutral-500" />
                  <p className="text-sm font-medium text-neutral-200">
                    Visual Heatmap Ready to Compute
                  </p>
                  <p className="text-xs text-neutral-400 max-w-sm">
                    Compares before & after screenshots pixel-by-pixel with
                    color luminance delta calculation.
                  </p>
                  <button
                    type="button"
                    onClick={handleGenerateHeatmap}
                    className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold shadow-sm hover:bg-red-700 transition-colors inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Generate Pixel Diff Heatmap
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return containerContent;
}
