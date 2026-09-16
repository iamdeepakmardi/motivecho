"use client";
import React, { useState, useEffect, useRef, useCallback } from "react";
import { cn } from "@/lib/utils";
import { ChevronsLeftRight } from "lucide-react";

interface CompareProps {
  firstContent?: React.ReactNode;
  secondContent?: React.ReactNode;
  firstImage?: string;
  secondImage?: string;
  className?: string;
  firstContentClassName?: string;
  secondContentClassname?: string;
  initialSliderPercentage?: number;
  sliderPosition?: number;
  slideMode?: "hover" | "drag";
  showHandlebar?: boolean;
  autoplay?: boolean;
  autoplayDuration?: number;
  onSliderChange?: (percentage: number) => void;
}

export const Compare = ({
  firstContent,
  secondContent,
  firstImage = "",
  secondImage = "",
  className,
  firstContentClassName,
  secondContentClassname,
  initialSliderPercentage = 50,
  sliderPosition: controlledPosition,
  slideMode = "drag",
  showHandlebar = true,
  autoplay = false,
  autoplayDuration = 5000,
  onSliderChange,
}: CompareProps) => {
  const [internalPosition, setInternalPosition] = useState(initialSliderPercentage);
  const position = controlledPosition !== undefined ? controlledPosition : internalPosition;
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = useCallback(
    (clientX: number) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const x = clientX - rect.left;
      const percent = Math.max(0, Math.min(100, (x / rect.width) * 100));
      setInternalPosition(percent);
      onSliderChange?.(percent);
    },
    [onSliderChange]
  );

  // Sync internal position when initialSliderPercentage or controlledPosition changes
  useEffect(() => {
    if (controlledPosition !== undefined) {
      setInternalPosition(controlledPosition);
    }
  }, [controlledPosition]);

  // Global pointer tracking when dragging is active
  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      handleMove(e.clientX);
    };

    const handlePointerUp = () => {
      setIsDragging(false);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [isDragging, handleMove]);

  // Hover slide mode support
  const handleContainerMouseMove = (e: React.MouseEvent) => {
    if (slideMode === "hover") {
      handleMove(e.clientX);
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    handleMove(e.clientX);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      const next = Math.max(0, position - (e.shiftKey ? 10 : 2));
      setInternalPosition(next);
      onSliderChange?.(next);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = Math.min(100, position + (e.shiftKey ? 10 : 2));
      setInternalPosition(next);
      onSliderChange?.(next);
    }
  };

  return (
    <div
      ref={containerRef}
      role="slider"
      aria-label="Before and after comparison slider"
      aria-valuenow={Math.round(position)}
      aria-valuemin={0}
      aria-valuemax={100}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onMouseMove={handleContainerMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        "w-full relative overflow-hidden select-none rounded-2xl border border-neutral-200 bg-neutral-950 cursor-ew-resize touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
        isDragging && "cursor-ew-resize",
        className
      )}
    >
      {/* Second Item (Background / After state) */}
      <div className={cn("w-full h-full", secondContentClassname)}>
        {secondContent ? (
          secondContent
        ) : (
          <img
            src={secondImage}
            alt="After change"
            draggable={false}
            className="w-full h-full object-cover object-top select-none pointer-events-none"
          />
        )}
      </div>

      {/* First Item (Foreground / Before state with clip path) */}
      <div
        className={cn(
          "absolute inset-0 w-full h-full overflow-hidden select-none pointer-events-none",
          firstContentClassName
        )}
        style={{
          clipPath: `polygon(0 0, ${position}% 0, ${position}% 100%, 0 100%)`,
        }}
      >
        {firstContent ? (
          firstContent
        ) : (
          <img
            src={firstImage}
            alt="Before change"
            draggable={false}
            className="w-full h-full object-cover object-top select-none pointer-events-none"
          />
        )}
      </div>

      {/* High-Contrast Luminous Handlebar - Perfectly Centered */}
      {showHandlebar && (
        <div
          className="absolute inset-y-0 w-0 z-30 pointer-events-none"
          style={{ left: `${position}%` }}
        >
          {/* Luminous Dividing Line with Glowing Core - Anchored at left-0 and centered horizontally */}
          <div className="absolute inset-y-0 left-0 w-[3px] -translate-x-1/2 bg-gradient-to-b from-emerald-400 via-white to-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.95),0_0_4px_rgba(0,0,0,0.9)]">
            {/* Top Split Arrow Cap */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,1)]" />
            {/* Bottom Split Arrow Cap */}
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,1)]" />
          </div>

          {/* Tactile Floating Knob / Handle - Exactly centered on left-0 and top-1/2 */}
          <div
            className={cn(
              "pointer-events-auto absolute top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white border-2 border-emerald-500 shadow-[0_4px_24px_rgba(0,0,0,0.5),0_0_18px_rgba(16,185,129,0.5)] flex items-center justify-center text-neutral-900 transition-transform duration-150 cursor-ew-resize select-none group",
              (isDragging || isHovered) && "scale-110 ring-4 ring-emerald-500/30 border-emerald-400"
            )}
          >
            <ChevronsLeftRight className="h-5 w-5 text-emerald-700 group-hover:text-emerald-600 transition-colors" />

            {/* "DRAG" Label Tooltip Above Knob */}
            <div
              className={cn(
                "absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-neutral-900/95 border border-emerald-500/40 text-emerald-300 text-[9px] font-mono font-bold tracking-wider uppercase shadow-xl pointer-events-none flex items-center gap-1 transition-opacity duration-200 whitespace-nowrap",
                isDragging || isHovered ? "opacity-100" : "opacity-90"
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>DRAG</span>
            </div>

            {/* Percentage Badge Below Knob */}
            <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-black/85 backdrop-blur-sm border border-white/10 text-white/90 text-[10px] font-mono font-medium shadow-md pointer-events-none whitespace-nowrap">
              {Math.round(position)}%
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

