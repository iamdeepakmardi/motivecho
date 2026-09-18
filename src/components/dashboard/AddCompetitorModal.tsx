"use client";

import { useState } from "react";
import { X, Globe, ArrowRight, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

export function AddCompetitorModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [domainInput, setDomainInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedPages, setSelectedPages] = useState<string[]>([
    "pricing",
    "changelog",
    "homepage",
  ]);

  if (!isOpen) return null;

  const togglePage = (type: string) => {
    setSelectedPages((prev) =>
      prev.includes(type) ? prev.filter((p) => p !== type) : [...prev, type],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainInput.trim()) {
      toast.error("Please enter a competitor domain");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/domains/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain: domainInput,
          pageTypes: selectedPages,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to add domain");
      }

      if (data.backfilledPagesCount > 0) {
        toast.success(data.message, {
          icon: <Sparkles className="h-4 w-4 text-purple-600" />,
          duration: 5000,
        });
      } else {
        toast.success(data.message);
      }

      setDomainInput("");
      onClose();
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to add competitor");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in">
      <div className="bg-white w-full max-w-md rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden animate-slide-up-fade">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200/80 bg-neutral-50/50">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-900 text-white">
              <Globe className="h-3.5 w-3.5" />
            </div>
            <h3 className="font-display font-semibold text-neutral-900 text-sm">
              Add Competitor to Radar
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
              Competitor Domain or URL
            </label>
            <input
              type="text"
              required
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="e.g. stripe.com or notion.so"
              className="w-full rounded-lg border border-neutral-200 px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-4 focus:ring-neutral-100 transition-all"
            />
            <p className="mt-1.5 text-xs text-neutral-500">
              Domains already in the Radar Vault unlock instant historical snapshots.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-2">
              Surfaces to Monitor
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "pricing", label: "Pricing Table" },
                { id: "changelog", label: "Product Changelog" },
                { id: "homepage", label: "Homepage Messaging" },
                { id: "security", label: "Security & Trust" },
              ].map((surface) => {
                const checked = selectedPages.includes(surface.id);
                return (
                  <button
                    key={surface.id}
                    type="button"
                    onClick={() => togglePage(surface.id)}
                    className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium text-left transition-all ${
                      checked
                        ? "border-neutral-900 bg-neutral-900 text-white"
                        : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
                    }`}
                  >
                    <span>{surface.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-black bg-black px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 disabled:opacity-50 transition-all cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Enrolling...</span>
                </>
              ) : (
                <>
                  <span>Start Monitoring</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
