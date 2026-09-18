"use client";

import { Plus } from "lucide-react";

export function AppHeader({
  title,
  onOpenAddModal,
}: {
  title: string;
  onOpenAddModal?: () => void;
}) {
  return (
    <header className="h-16 border-b border-neutral-200/80 bg-white/90 backdrop-blur-sm sticky top-0 z-30 px-6 flex items-center justify-between">
      <h1 className="font-display text-lg font-bold text-neutral-900 tracking-tight">
        {title}
      </h1>

      {onOpenAddModal && (
        <button
          onClick={onOpenAddModal}
          className="inline-flex items-center gap-1.5 rounded-lg border border-black bg-black px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 transition-all cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Competitor</span>
        </button>
      )}
    </header>
  );
}
