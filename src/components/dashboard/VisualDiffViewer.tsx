/* eslint-disable @next/next/no-img-element */
"use client";

import { useState, useRef, useCallback } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  SplitSquareHorizontal,
  Columns2,
  Smartphone,
  Monitor,
  Maximize2,
  ExternalLink,
  Layers,
  Sparkles,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface VisualDiffViewerProps {
  beforeUrl?: string;
  afterUrl?: string;
  pagePath?: string;
  competitorName?: string;
  changeTitle?: string;
  title?: string;
  sourceUrl?: string;
  detectedAt?: string;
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
}: VisualDiffViewerProps) {
  const [sliderPos, setSliderPos] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [mode, setMode] = useState<"slider" | "side-by-side">("slider");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  // Fallback high-res demo snapshots if not yet captured
  const activeBefore =
    beforeUrl ||
    "https://image.thum.io/get/width/1440/noanim/https://stripe.com";
  const activeAfter =
    afterUrl ||
    "https://image.thum.io/get/width/1440/noanim/https://stripe.com";

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDragging || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
      const percentage = (x / rect.width) * 100;
      setSliderPos(Math.round(percentage));
    },
    [isDragging],
  );

  const handlePointerDown = () => setIsDragging(true);
  const handlePointerUp = () => setIsDragging(false);

  return (
    <div className="space-y-3">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-muted/40 border rounded-lg text-xs">
        {/* Mode Switcher */}
        <div className="flex items-center gap-1 bg-background/80 p-1 rounded-md border shadow-xs">
          <Button
            variant={mode === "slider" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => setMode("slider")}
          >
            <SplitSquareHorizontal className="mr-1.5 h-3.5 w-3.5" />
            Split Slider
          </Button>
          <Button
            variant={mode === "side-by-side" ? "secondary" : "ghost"}
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => setMode("side-by-side")}
          >
            <Columns2 className="mr-1.5 h-3.5 w-3.5" />
            Side by Side
          </Button>
        </div>

        {/* Viewport Switcher & Fullscreen */}
        <div className="flex items-center gap-1.5">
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
                />
              }
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </DialogTrigger>
            <DialogContent className="max-w-6xl w-[95vw] h-[90vh] p-0 flex flex-col bg-neutral-950 border-neutral-800">
              <DialogHeader className="p-3 border-b border-neutral-800 bg-neutral-900 text-neutral-200">
                <DialogTitle className="text-sm font-mono flex items-center justify-between">
                  <span>Full-Page Visual Inspector: {pagePath}</span>
                  <Badge
                    variant="outline"
                    className="text-neutral-400 border-neutral-700"
                  >
                    1440px Full Height
                  </Badge>
                </DialogTitle>
              </DialogHeader>
              <div className="flex-1 overflow-y-auto p-4 flex justify-center bg-neutral-950">
                <div className="w-full max-w-5xl space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Badge className="bg-neutral-800 text-neutral-300">
                        BEFORE (PREVIOUS)
                      </Badge>
                      <img
                        src={activeBefore}
                        alt="Before full page"
                        className="w-full h-auto rounded border border-neutral-800 block"
                      />
                    </div>
                    <div className="space-y-2">
                      <Badge className="bg-emerald-600 text-white">
                        AFTER (LIVE UPDATE)
                      </Badge>
                      <img
                        src={activeAfter}
                        alt="After full page"
                        className="w-full h-auto rounded border border-neutral-800 block"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Main Diff Display Area with Full Page Vertical Scrolling */}
      <div
        className={`mx-auto transition-all ${
          device === "mobile" ? "max-w-sm" : "w-full"
        }`}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        {mode === "slider" ? (
          /* Slider Comparison Mode */
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            className="relative select-none max-h-[620px] overflow-y-auto rounded-lg border border-border/80 bg-neutral-950 shadow-inner cursor-ew-resize group scrollbar-thin"
          >
            {/* Top Badge overlay */}
            <div className="sticky top-3 z-30 flex justify-between px-3 pointer-events-none">
              <Badge
                variant="secondary"
                className="bg-neutral-900/90 text-neutral-200 font-mono text-[11px] shadow-sm backdrop-blur"
              >
                BEFORE (BASELINE)
              </Badge>
              <Badge className="bg-emerald-600/90 text-white font-mono text-[11px] shadow-sm backdrop-blur">
                AFTER (NEW)
              </Badge>
            </div>

            {/* Container for aligned full page images */}
            <div className="relative w-full">
              {/* After Image (Base layer) */}
              <img
                src={activeAfter}
                alt="After state"
                className="w-full h-auto block select-none pointer-events-none"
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
                  className="w-full h-auto block select-none pointer-events-none"
                />
              </div>

              {/* Draggable Divider Line & Handle */}
              <div
                className="absolute inset-y-0 flex items-center justify-center -ml-3 z-20 pointer-events-none"
                style={{ left: `${sliderPos}%` }}
              >
                <div className="absolute inset-y-0 left-3 w-0.5 bg-primary shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
                <div className="sticky top-1/2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-primary text-primary-foreground shadow-lg group-hover:scale-110 transition-transform">
                  <SplitSquareHorizontal className="h-4 w-4" />
                </div>
              </div>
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
                  Snapshot #1
                </Badge>
              </div>
              <div className="max-h-[620px] overflow-y-auto rounded-lg border border-border/80 bg-neutral-950 scrollbar-thin">
                <img
                  src={activeBefore}
                  alt="Before full page"
                  className="w-full h-auto block select-none"
                />
              </div>
            </div>

            {/* After */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                <span className="font-semibold text-emerald-400">
                  Current Live Update
                </span>
                <Badge className="bg-emerald-600 text-white text-[10px]">
                  Snapshot #2
                </Badge>
              </div>
              <div className="max-h-[620px] overflow-y-auto rounded-lg border border-border/80 bg-neutral-950 scrollbar-thin">
                <img
                  src={activeAfter}
                  alt="After full page"
                  className="w-full h-auto block select-none"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer telemetry */}
      <div className="flex items-center justify-between px-1 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <span>
            Full-page capture comparison • Scroll vertically to inspect full
            site height
          </span>
        </div>
        <span>Storage: Supabase (competitor-snapshots)</span>
      </div>
    </div>
  );
}
