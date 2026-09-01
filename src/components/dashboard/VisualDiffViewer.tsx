"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Columns, 
  SplitSquareHorizontal, 
  Maximize2, 
  Smartphone, 
  Monitor, 
  Image as ImageIcon,
  Sparkles,
  ExternalLink
} from "lucide-react";

interface VisualDiffViewerProps {
  beforeUrl?: string;
  afterUrl?: string;
  title?: string;
  sourceUrl?: string;
  detectedAt?: string;
}

export function VisualDiffViewer({
  beforeUrl,
  afterUrl,
  title = "Page Visual Diff",
  sourceUrl,
  detectedAt,
}: VisualDiffViewerProps) {
  const [mode, setMode] = useState<"slider" | "side-by-side">("slider");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [sliderPos, setSliderPos] = useState(50); // percentage 0 - 100
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handlePointerDown = () => setIsDragging(true);
  const handlePointerUp = () => setIsDragging(false);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement> | PointerEvent) => {
    if (!isDragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPos(percentage);
  }, [isDragging]);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener("pointerup", handlePointerUp);
      window.addEventListener("pointermove", handlePointerMove);
    }
    return () => {
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointermove", handlePointerMove);
    };
  }, [isDragging, handlePointerMove]);

  // Fallback placeholder images if none provided
  const fallbackBefore = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900" fill="%23090d16"><rect width="1440" height="900" fill="%230b1120"/><rect width="1440" height="50" fill="%231e293b"/><text x="50" y="32" fill="%2394a3b8" font-family="sans-serif" font-size="14">Baseline State (Before)</text><rect x="60" y="100" width="1320" height="200" rx="12" fill="%231e293b"/><text x="100" y="180" fill="%23f8fafc" font-family="sans-serif" font-size="28" font-weight="bold">${title} - Previous Baseline</text></svg>`;
  const fallbackAfter = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900" fill="%23090d16"><rect width="1440" height="900" fill="%23022c22"/><rect width="1440" height="50" fill="%23064e3b"/><text x="50" y="32" fill="%2334d399" font-family="sans-serif" font-size="14">Detected Change State (After)</text><rect x="60" y="100" width="1320" height="200" rx="12" fill="%23064e3b"/><text x="100" y="180" fill="%23ecfdf5" font-family="sans-serif" font-size="28" font-weight="bold">${title} - Live Update</text></svg>`;

  const activeBefore = beforeUrl || fallbackBefore;
  const activeAfter = afterUrl || fallbackAfter;

  return (
    <div className={`space-y-3 rounded-xl border bg-card p-4 shadow-sm transition-all ${isFullscreen ? "fixed inset-4 z-50 overflow-auto bg-background/95 backdrop-blur-md" : ""}`}>
      {/* Header controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ImageIcon className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold leading-none">Visual Change Inspector</h4>
            <p className="text-xs text-muted-foreground mt-1">Supabase Edge Snapshots • Cloudflare Chromium</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode switch */}
          <div className="flex rounded-lg border bg-muted/50 p-0.5">
            <Button
              variant={mode === "slider" ? "default" : "ghost"}
              size="sm"
              className="h-7 text-xs px-2.5"
              onClick={() => setMode("slider")}
            >
              <SplitSquareHorizontal className="mr-1.5 h-3.5 w-3.5" />
              Slider
            </Button>
            <Button
              variant={mode === "side-by-side" ? "default" : "ghost"}
              size="sm"
              className="h-7 text-xs px-2.5"
              onClick={() => setMode("side-by-side")}
            >
              <Columns className="mr-1.5 h-3.5 w-3.5" />
              Side by Side
            </Button>
          </div>

          {/* Device switch */}
          <div className="flex rounded-lg border bg-muted/50 p-0.5">
            <Button
              variant={device === "desktop" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 w-7 p-0"
              onClick={() => setDevice("desktop")}
              title="Desktop (1440px)"
            >
              <Monitor className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant={device === "mobile" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 w-7 p-0"
              onClick={() => setDevice("mobile")}
              title="Mobile (390px)"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Fullscreen toggle */}
          <Button
            variant="outline"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setIsFullscreen(!isFullscreen)}
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen View"}
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </Button>

          {sourceUrl && (
            <Button variant="ghost" size="sm" className="h-7 text-xs px-2 text-muted-foreground" asChild>
              <a href={sourceUrl} target="_blank" rel="noreferrer">
                Live <ExternalLink className="ml-1 h-3 w-3" />
              </a>
            </Button>
          )}
        </div>
      </div>

      {/* Viewport container */}
      <div className={`mx-auto transition-all ${device === "mobile" ? "max-w-sm" : "w-full"}`}>
        {mode === "slider" ? (
          /* Slider Comparison Mode */
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            className="relative select-none overflow-hidden rounded-lg border border-border/80 bg-neutral-950 shadow-inner cursor-ew-resize group"
            style={{ aspectRatio: device === "mobile" ? "9/16" : "16/10" }}
          >
            {/* After Image (Background layer) */}
            <div className="absolute inset-0 h-full w-full pointer-events-none">
              <Image
                src={activeAfter}
                alt="After state"
                fill
                unoptimized
                priority
                className="object-cover object-top"
              />
            </div>
            <div className="absolute top-3 right-3 z-10">
              <Badge className="bg-emerald-600/90 text-white font-mono text-[11px] shadow-sm backdrop-blur">
                AFTER (NEW)
              </Badge>
            </div>

            {/* Before Image (GPU Accelerated CSS clip-path layer) */}
            <div
              className="absolute inset-0 h-full w-full pointer-events-none"
              style={{
                clipPath: `inset(0 ${100 - sliderPos}% 0 0)`,
              }}
            >
              <Image
                src={activeBefore}
                alt="Before state"
                fill
                unoptimized
                priority
                className="object-cover object-top"
              />
              <div className="absolute top-3 left-3 z-10">
                <Badge variant="secondary" className="bg-neutral-900/90 text-neutral-200 font-mono text-[11px] shadow-sm backdrop-blur">
                  BEFORE (PREVIOUS)
                </Badge>
              </div>
            </div>

            {/* Draggable Divider Line & Handle */}
            <div
              className="absolute inset-y-0 flex items-center justify-center -ml-3 z-20 pointer-events-none"
              style={{ left: `${sliderPos}%` }}
            >
              <div className="absolute inset-y-0 left-3 w-0.5 bg-primary shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
              <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-primary text-primary-foreground shadow-lg group-hover:scale-110 transition-transform">
                <SplitSquareHorizontal className="h-4 w-4" />
              </div>
            </div>

            {/* Helper drag instruction */}
            <div className="absolute bottom-3 inset-x-0 flex justify-center pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="rounded-full bg-black/75 px-3 py-1 text-[11px] text-white/90 backdrop-blur shadow">
                Drag slider to compare visual difference
              </span>
            </div>
          </div>
        ) : (
          /* Side by Side Mode */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Before */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Before Baseline</span>
                <Badge variant="outline" className="text-[10px]">Previous Snapshot</Badge>
              </div>
              <div className="relative overflow-hidden rounded-lg border bg-neutral-950 shadow-inner" style={{ aspectRatio: device === "mobile" ? "9/16" : "16/10" }}>
                <Image
                  src={activeBefore}
                  alt="Before baseline screenshot"
                  fill
                  unoptimized
                  className="object-cover object-top"
                />
              </div>
            </div>

            {/* After */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-emerald-500 uppercase tracking-wider">After Live Update</span>
                <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[10px]">Detected Change</Badge>
              </div>
              <div className="relative overflow-hidden rounded-lg border border-emerald-500/30 bg-neutral-950 shadow-inner ring-1 ring-emerald-500/20" style={{ aspectRatio: device === "mobile" ? "9/16" : "16/10" }}>
                <Image
                  src={activeAfter}
                  alt="After live screenshot"
                  fill
                  unoptimized
                  className="object-cover object-top"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between pt-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <Sparkles className="h-3 w-3 text-primary" /> Visual telemetry powered by Supabase Storage & Puppeteer
        </span>
        {detectedAt && <span>Timestamp: {detectedAt}</span>}
      </div>
    </div>
  );
}
