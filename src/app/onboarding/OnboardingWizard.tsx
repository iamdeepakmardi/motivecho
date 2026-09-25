"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Radar,
  Globe,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Sparkles,
  Search,
  CheckCircle2,
  FileCode,
  Plus,
  Trash2,
  ShieldCheck,
  Maximize2,
  X,
  Camera,
  Layers,
  Clock,
  Compass,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import { MAX_SURFACES_PER_COMPETITOR } from "@/lib/constants/quotas";

interface DiscoveredPage {
  url: string;
  path: string;
  pageType: string;
  label: string;
  priority: number;
  isRecommended: boolean;
  latestScreenshotUrl?: string | null;
  lastCrawledAt?: Date | string | null;
}

interface DomainDiscovery {
  rawInput: string;
  canonicalDomain: string;
  domainName: string;
  sitemapUrl: string | null;
  isInDb: boolean;
  hasScreenshots: boolean;
  pages: DiscoveredPage[];
  allDiscoveredPages: DiscoveredPage[];
  selectedUrls: Set<string>;
  customPath: string;
  showAddCustom: boolean;
}

interface OnboardingWizardProps {
  userEmail?: string | null;
  userName?: string | null;
  plan: string;
  subscriptionStatus?: string;
  activeCount: number;
  maxAllowed: number;
  remainingSlots: number;
  existingTrackedDomains: Array<{
    id: string;
    name: string;
    canonicalDomain: string;
  }>;
}

const SAMPLE_DOMAINS = [
  { name: "Stripe", domain: "stripe.com" },
  { name: "Linear", domain: "linear.app" },
  { name: "Resend", domain: "resend.com" },
  { name: "Notion", domain: "notion.so" },
  { name: "PostHog", domain: "posthog.com" },
];

export function OnboardingWizard({
  userEmail,
  userName,
  plan,
  subscriptionStatus = "none",
  activeCount,
  maxAllowed,
  remainingSlots,
  existingTrackedDomains,
}: OnboardingWizardProps) {
  const router = useRouter();

  // Wizard Steps: 'domains' | 'surfaces' | 'launching'
  const [step, setStep] = useState<"domains" | "surfaces" | "launching">(
    "domains",
  );
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [isLaunchingCheckout, setIsLaunchingCheckout] = useState(false);
  const [cachedPayload, setCachedPayload] = useState<any[] | null>(null);

  // Step 1 State: Up to 2 domains
  const [domain1, setDomain1] = useState("");
  const [domain2, setDomain2] = useState("");
  const [showDomain2, setShowDomain2] = useState(false);
  const [isScanning, setIsScanning] = useState(false);

  // Step 2 State: Discovered data for both domains
  const [discoveries, setDiscoveries] = useState<DomainDiscovery[]>([]);
  const [activeTabIndex, setActiveTabIndex] = useState(0);

  // Lightbox modal for previewing screenshots
  const [previewScreenshot, setPreviewScreenshot] = useState<{
    url: string;
    title: string;
    path: string;
  } | null>(null);

  // Launching progress status
  const [launchProgressText, setLaunchProgressText] = useState(
    "Registering domains...",
  );

  // Quick suggestion helper
  const handlePickSample = (sample: string) => {
    if (!domain1) {
      setDomain1(sample);
    } else if (!domain2 && showDomain2) {
      setDomain2(sample);
    } else if (!showDomain2 && remainingSlots >= 2) {
      setShowDomain2(true);
      setDomain2(sample);
    } else {
      setDomain1(sample);
    }
  };

  // Step 1 -> Step 2: Scan Sitemaps & Query DB
  const handleScanDomains = async (e: React.FormEvent) => {
    e.preventDefault();

    const d1 = domain1.trim();
    const d2 = showDomain2 ? domain2.trim() : "";

    if (!d1) {
      toast.error("Please enter at least one competitor website domain");
      return;
    }

    if (
      d1 &&
      d2 &&
      d1
        .toLowerCase()
        .replace(/https?:\/\//, "")
        .replace(/\/$/, "") ===
        d2
          .toLowerCase()
          .replace(/https?:\/\//, "")
          .replace(/\/$/, "")
    ) {
      toast.error("Please enter two different competitor domains");
      return;
    }

    // Check against already tracked domains
    const existingSet = new Set(
      existingTrackedDomains.map((d) => d.canonicalDomain.toLowerCase()),
    );
    if (
      existingSet.has(
        d1
          .toLowerCase()
          .replace(/https?:\/\//, "")
          .replace(/\/$/, ""),
      )
    ) {
      toast.error(`${d1} is already in your tracked competitors list`);
      return;
    }
    if (
      d2 &&
      existingSet.has(
        d2
          .toLowerCase()
          .replace(/https?:\/\//, "")
          .replace(/\/$/, ""),
      )
    ) {
      toast.error(`${d2} is already in your tracked competitors list`);
      return;
    }

    const targetUrls = [d1];
    if (d2) targetUrls.push(d2);

    if (targetUrls.length > remainingSlots) {
      toast.error(
        `You have ${remainingSlots} competitor slot${remainingSlots === 1 ? "" : "s"} remaining on your plan.`,
      );
      return;
    }

    setIsScanning(true);
    try {
      const res = await fetch("/api/domains/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: targetUrls }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to discover sitemaps");
      }

      const discoveryItems: DomainDiscovery[] = (data.discoveries || []).map(
        (disc: any, index: number) => {
          const rawInput = targetUrls[index];
          const allPages: DiscoveredPage[] =
            disc.allDiscoveredPages || disc.pages || [];
          const pages: DiscoveredPage[] = disc.pages || [];

          // Pre-select recommended pages by default, capped at MAX_SURFACES_PER_COMPETITOR (5)
          const sorted = [...pages].sort((a, b) => {
            if (a.isRecommended && !b.isRecommended) return -1;
            if (!a.isRecommended && b.isRecommended) return 1;
            return (b.priority || 0) - (a.priority || 0);
          });

          const defaultSelected = new Set<string>();
          for (const p of sorted) {
            if (defaultSelected.size >= MAX_SURFACES_PER_COMPETITOR) break;
            if (p.isRecommended) {
              defaultSelected.add(p.url);
            }
          }

          // If none was recommended, select first up to 5
          if (defaultSelected.size === 0 && sorted.length > 0) {
            sorted
              .slice(0, MAX_SURFACES_PER_COMPETITOR)
              .forEach((p) => defaultSelected.add(p.url));
          }

          return {
            rawInput,
            canonicalDomain: disc.canonicalDomain,
            domainName: disc.domainName,
            sitemapUrl: disc.sitemapUrl,
            isInDb: Boolean(disc.isInDb),
            hasScreenshots: Boolean(disc.hasScreenshots),
            pages,
            allDiscoveredPages: allPages,
            selectedUrls: defaultSelected,
            customPath: "",
            showAddCustom: false,
          };
        },
      );

      if (discoveryItems.length === 0) {
        throw new Error("No pages could be discovered for the entered domains");
      }

      setDiscoveries(discoveryItems);
      setActiveTabIndex(0);
      setStep("surfaces");

      const inDbCount = discoveryItems.filter((d) => d.isInDb).length;
      if (inDbCount > 0) {
        toast.success(
          `Radar Vault found ${inDbCount} domain${inDbCount === 1 ? "" : "s"} already indexed with screenshots!`,
        );
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to discover competitor sitemaps");
    } finally {
      setIsScanning(false);
    }
  };

  // Toggle page selection for current discovery with 5 surfaces cap
  const togglePageSelection = (domainIdx: number, url: string) => {
    setDiscoveries((prev) => {
      const next = [...prev];
      const target = next[domainIdx];
      const selected = new Set(target.selectedUrls);
      if (selected.has(url)) {
        selected.delete(url);
      } else {
        if (selected.size >= MAX_SURFACES_PER_COMPETITOR) {
          toast.error(
            `Free tier includes up to ${MAX_SURFACES_PER_COMPETITOR} surfaces per competitor`,
          );
          return prev;
        }
        selected.add(url);
      }
      next[domainIdx] = { ...target, selectedUrls: selected };
      return next;
    });
  };

  const handleSelectTop5 = (domainIdx: number) => {
    setDiscoveries((prev) => {
      const next = [...prev];
      const target = next[domainIdx];
      const sorted = [...target.pages].sort((a, b) => {
        if (a.isRecommended && !b.isRecommended) return -1;
        if (!a.isRecommended && b.isRecommended) return 1;
        return (b.priority || 0) - (a.priority || 0);
      });
      const rec = new Set<string>();
      for (const p of sorted) {
        if (rec.size >= MAX_SURFACES_PER_COMPETITOR) break;
        if (p.isRecommended) rec.add(p.url);
      }
      if (rec.size === 0) {
        sorted
          .slice(0, MAX_SURFACES_PER_COMPETITOR)
          .forEach((p) => rec.add(p.url));
      }
      next[domainIdx] = { ...target, selectedUrls: rec };
      return next;
    });
  };

  const handleClearSelection = (domainIdx: number) => {
    setDiscoveries((prev) => {
      const next = [...prev];
      const target = next[domainIdx];
      next[domainIdx] = { ...target, selectedUrls: new Set() };
      return next;
    });
  };

  // Add custom unlisted path
  const handleAddCustomPath = (domainIdx: number, e: React.FormEvent) => {
    e.preventDefault();
    const disc = discoveries[domainIdx];
    if (!disc.customPath.trim()) return;

    let path = disc.customPath.trim();
    if (!path.startsWith("/")) path = `/${path}`;

    const newUrl = `https://${disc.canonicalDomain}${path}`;

    if (!disc.pages.some((p) => p.url === newUrl)) {
      const newPage: DiscoveredPage = {
        url: newUrl,
        path,
        pageType: "custom",
        label: "Custom Monitored Surface",
        priority: 70,
        isRecommended: true,
        latestScreenshotUrl: null,
        lastCrawledAt: null,
      };

      setDiscoveries((prev) => {
        const next = [...prev];
        const target = next[domainIdx];
        const updatedPages = [newPage, ...target.pages];
        const updatedSelected = new Set(target.selectedUrls).add(newUrl);
        next[domainIdx] = {
          ...target,
          pages: updatedPages,
          allDiscoveredPages: [newPage, ...target.allDiscoveredPages],
          selectedUrls: updatedSelected,
          customPath: "",
          showAddCustom: false,
        };
        return next;
      });

      toast.success(`Added ${path} to monitor list`);
    } else {
      toast.info(`Page ${path} is already in the list`);
    }
  };

  // Step 2 -> Step 3: Finish Onboarding & Batch Enroll
  const handleStartCheckout = async (payloadToSave?: any[]) => {
    setIsLaunchingCheckout(true);
    try {
      const payload = payloadToSave || cachedPayload;
      if (payload && typeof window !== "undefined") {
        try {
          localStorage.setItem(
            "pending_radar_enrollment",
            JSON.stringify(payload),
          );
        } catch {}
      }

      const returnUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/app/overview?billing_success=true`
          : undefined;

      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returnUrl }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to create checkout session");
      }

      const data = await res.json();
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        throw new Error("No checkout URL returned by billing provider");
      }
    } catch (err: any) {
      toast.error(
        err.message || "Failed to launch checkout. Please try again.",
      );
      setIsLaunchingCheckout(false);
    }
  };

  const handleLaunchRadar = async () => {
    if (discoveries.length === 0) {
      toast.error("Please add at least one competitor domain");
      return;
    }

    for (let i = 0; i < discoveries.length; i++) {
      if (discoveries[i].selectedUrls.size === 0) {
        toast.error(
          `Please select at least 1 page for ${discoveries[i].domainName}`,
        );
        setActiveTabIndex(i);
        return;
      }
    }

    const enrollmentPayload = discoveries.map((d) => {
      const selectedList = d.pages
        .filter((p) => d.selectedUrls.has(p.url))
        .map((p) => ({
          url: p.url,
          pageType: p.pageType,
        }));

      const allDiscoveredList = d.allDiscoveredPages.map((p) => ({
        url: p.url,
        pageType: p.pageType,
      }));

      return {
        domain: d.canonicalDomain,
        selectedPages: selectedList,
        allDiscoveredPages: allDiscoveredList,
        pages: selectedList,
        sitemapUrl: d.sitemapUrl,
      };
    });

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(
          "pending_radar_enrollment",
          JSON.stringify(enrollmentPayload),
        );
      } catch {}
    }

    setStep("launching");
    setLaunchProgressText("Registering domains in Radar Vault...");

    try {
      setTimeout(() => {
        setLaunchProgressText(
          "Indexing full sitemap catalog & background schedules...",
        );
      }, 1200);

      setTimeout(() => {
        setLaunchProgressText(
          "Arming autonomous continuous change detection...",
        );
      }, 2400);

      const res = await fetch("/api/domains/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domains: enrollmentPayload }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 403 || data.code === "SUBSCRIPTION_REQUIRED") {
          setStep("surfaces");
          setCachedPayload(enrollmentPayload);
          setShowCheckoutModal(true);
          return;
        }
        throw new Error(data.error || "Failed to initialize radar");
      }

      if (typeof window !== "undefined") {
        try {
          localStorage.removeItem("pending_radar_enrollment");
        } catch {}
      }

      if (data.totalBackfilledPages > 0) {
        toast.success(data.message, {
          icon: <Sparkles className="h-4 w-4 text-purple-600" />,
          duration: 6000,
        });
      } else {
        toast.success("Competitor radar activated successfully!");
      }

      router.push("/app/overview");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to complete onboarding");
      setStep("surfaces");
    }
  };

  // Badge style helper
  const getBadgeStyle = (pageType: string) => {
    switch (pageType) {
      case "pricing":
        return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
      case "changelog":
        return "bg-purple-50 text-purple-700 border-purple-200/80";
      case "homepage":
        return "bg-blue-50 text-blue-700 border-blue-200/80";
      case "features":
        return "bg-indigo-50 text-indigo-700 border-indigo-200/80";
      case "security":
        return "bg-amber-50 text-amber-700 border-amber-200/80";
      case "compare":
        return "bg-rose-50 text-rose-700 border-rose-200/80";
      default:
        return "bg-neutral-100 text-neutral-700 border-neutral-200";
    }
  };

  const currentDisc = discoveries[activeTabIndex] || discoveries[0];

  // If user is already tracking maxAllowed competitors
  if (remainingSlots <= 0 && step === "domains") {
    return (
      <div className="min-h-screen bg-neutral-50/50 flex flex-col justify-center items-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-neutral-200/80 p-8 shadow-sm text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-black text-white shadow-sm border border-black/10">
            <Radar className="h-6 w-6 text-white" />
          </div>
          <h2 className="font-display font-bold text-xl text-neutral-900">
            Competitor Quota Reached
          </h2>
          <p className="text-xs text-neutral-600 leading-relaxed">
            You are currently tracking{" "}
            <strong className="text-neutral-900">
              {activeCount} / {maxAllowed}
            </strong>{" "}
            competitors on your account.
          </p>
          <div className="pt-2 flex flex-col gap-2">
            <Link
              href="/app/overview"
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-black text-white px-4 py-2.5 text-xs font-semibold hover:bg-neutral-800 transition-all cursor-pointer"
            >
              <span>Go to Intelligence Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50/60 flex flex-col justify-between">
      {/* Top Navigation Bar */}
      <header className="border-b border-neutral-200/70 bg-white/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-black text-white shadow-xs border border-black/10 group-hover:scale-105 transition-transform">
              <Radar className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-display font-bold text-base text-neutral-900 tracking-tight block">
                Motivecho
              </span>
              <span className="text-[10px] text-neutral-400 font-mono">
                Radar Setup Wizard
              </span>
            </div>
          </Link>

          {/* Step Badges */}
          <div className="hidden sm:flex items-center gap-2">
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
                step === "domains"
                  ? "bg-neutral-900 text-white font-semibold"
                  : "bg-neutral-100 text-neutral-600"
              }`}
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-[10px]">
                1
              </span>
              <span>Competitors</span>
            </div>
            <div className="h-px w-4 bg-neutral-200" />
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
                step === "surfaces"
                  ? "bg-neutral-900 text-white font-semibold"
                  : "bg-neutral-100 text-neutral-600"
              }`}
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-[10px]">
                2
              </span>
              <span>Sitemap & Snapshots</span>
            </div>
            <div className="h-px w-4 bg-neutral-200" />
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
                step === "launching"
                  ? "bg-purple-600 text-white font-semibold"
                  : "bg-neutral-100 text-neutral-600"
              }`}
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-[10px]">
                3
              </span>
              <span>Activate</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-mono text-neutral-600 bg-neutral-100 px-2.5 py-1 rounded-lg border border-neutral-200/60">
              <Compass className="h-3.5 w-3.5 text-purple-600" />
              <span>
                {remainingSlots} Slot{remainingSlots === 1 ? "" : "s"} Available
              </span>
            </span>
            <Link
              href="/app/overview"
              className="text-xs font-semibold text-neutral-500 hover:text-neutral-900 transition-colors"
            >
              Skip &rarr;
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-8 flex flex-col justify-center">
        {/* STEP 1: Domain Entry (Up to 2 domains) */}
        {step === "domains" && (
          <div className="space-y-6 animate-slide-up-fade">
            <div className="text-center space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200/80">
                <Sparkles className="h-3 w-3" />
                <span>Autonomous XML Sitemap Discovery</span>
              </span>
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-neutral-900 tracking-tight">
                Which competitors are you monitoring?
              </h1>
              <p className="text-xs sm:text-sm text-neutral-600 max-w-lg mx-auto">
                Add up to 2 competitor domains. We&apos;ll automatically scan
                their sitemaps, index all surfaces into the Radar Vault, and
                extract live screenshots.
              </p>
            </div>

            <form
              onSubmit={handleScanDomains}
              className="bg-white rounded-3xl border border-neutral-200/80 p-6 sm:p-8 shadow-sm space-y-6"
            >
              {/* Domain 1 Input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-neutral-800 uppercase tracking-wider">
                    Competitor 1 Website URL{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] text-neutral-400 font-mono">
                    Primary Target
                  </span>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                    <Globe className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={domain1}
                    onChange={(e) => setDomain1(e.target.value)}
                    placeholder="e.g. stripe.com or https://resend.com"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-neutral-200 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-4 focus:ring-neutral-100 transition-all font-mono"
                  />
                </div>
              </div>

              {/* Domain 2 Input (Toggleable) */}
              {showDomain2 ? (
                <div className="space-y-2 pt-2 border-t border-neutral-100 animate-slide-up-fade">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-neutral-800 uppercase tracking-wider">
                      Competitor 2 Website URL{" "}
                      <span className="text-neutral-400 lowercase font-normal">
                        (optional)
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowDomain2(false);
                        setDomain2("");
                      }}
                      className="text-[11px] text-red-600 hover:text-red-700 flex items-center gap-1 font-medium cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
                      <Globe className="h-4 w-4" />
                    </div>
                    <input
                      type="text"
                      value={domain2}
                      onChange={(e) => setDomain2(e.target.value)}
                      placeholder="e.g. paddle.com or https://linear.app"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-neutral-200 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none focus:ring-4 focus:ring-neutral-100 transition-all font-mono"
                    />
                  </div>
                </div>
              ) : (
                remainingSlots >= 2 && (
                  <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setShowDomain2(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 hover:text-neutral-900 px-3 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50/50 hover:bg-neutral-100 transition-colors cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add 2nd Competitor</span>
                    </button>
                    <span className="text-[11px] text-neutral-400 font-mono">
                      {remainingSlots} slots remaining
                    </span>
                  </div>
                )
              )}

              {/* Sample Domain Inspiration Chips */}
              <div className="pt-2">
                <span className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider block mb-2">
                  Quick-fill popular targets:
                </span>
                <div className="flex flex-wrap gap-2">
                  {SAMPLE_DOMAINS.map((sample) => (
                    <button
                      key={sample.domain}
                      type="button"
                      onClick={() => handlePickSample(sample.domain)}
                      className="text-xs font-mono px-3 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100 hover:border-neutral-300 transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-neutral-400" />
                      <span>{sample.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Submit */}
              <div className="pt-4 border-t border-neutral-100 flex items-center justify-between">
                <p className="text-[11px] text-neutral-500 max-w-sm leading-relaxed">
                  We check existing Radar Vault history first. Domains already
                  in the DB display instant screenshot previews!
                </p>

                <button
                  type="submit"
                  disabled={isScanning || !domain1.trim()}
                  className="inline-flex items-center gap-2 rounded-xl border border-black bg-black px-6 py-3 text-sm font-semibold text-white shadow-xs hover:bg-neutral-800 disabled:opacity-50 transition-all cursor-pointer"
                >
                  {isScanning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Scanning Sitemaps & Vault...</span>
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4" />
                      <span>Discover Sitemaps & Pages</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* STEP 2: Configure Surfaces & Inspect Screenshots */}
        {step === "surfaces" && currentDisc && (
          <div className="space-y-6 animate-slide-up-fade">
            {/* Header with Switcher if multiple domains */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display font-bold text-2xl text-neutral-900">
                  Select Surfaces to Monitor
                </h2>
                <p className="text-xs text-neutral-600 mt-1">
                  Choose which pages trigger alerts. All other discovered
                  sitemap pages are stored in the database and crawled daily in
                  the background.
                </p>
              </div>

              {/* Domain Switcher Tabs */}
              {discoveries.length > 1 && (
                <div className="flex items-center bg-neutral-200/70 p-1 rounded-xl gap-1">
                  {discoveries.map((d, idx) => (
                    <button
                      key={d.canonicalDomain}
                      type="button"
                      onClick={() => setActiveTabIndex(idx)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                        activeTabIndex === idx
                          ? "bg-white text-neutral-900 shadow-xs"
                          : "text-neutral-600 hover:text-neutral-900"
                      }`}
                    >
                      <span>{d.domainName}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-neutral-100 border border-neutral-200">
                        {d.selectedUrls.size}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Competitor Overview Card */}
            <div className="bg-white rounded-2xl border border-neutral-200/80 p-5 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-neutral-900 text-white font-bold text-sm flex items-center justify-center uppercase">
                    {currentDisc.domainName.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base text-neutral-900">
                      {currentDisc.domainName}
                    </h3>
                    <p className="text-xs font-mono text-neutral-500">
                      {currentDisc.canonicalDomain}
                    </p>
                  </div>
                </div>

                {/* Status Badges */}
                <div className="flex items-center gap-2">
                  {currentDisc.isInDb ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/80">
                      <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                      <span>
                        Radar Vault Verified — Instant Snapshots Available
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/80">
                      <Compass className="h-3.5 w-3.5 text-blue-600" />
                      <span>Fresh Discovery — Sitemap Indexed</span>
                    </span>
                  )}

                  {currentDisc.sitemapUrl && (
                    <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-mono font-medium text-neutral-600 bg-neutral-100 border border-neutral-200 px-2 py-0.5 rounded-full">
                      <FileCode className="h-3 w-3 text-neutral-500" />
                      <span>{currentDisc.sitemapUrl.split("/").pop()}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Live Screenshot Showcase for DB-Cached Domains */}
              {currentDisc.hasScreenshots && (
                <div className="pt-3 border-t border-neutral-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-neutral-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Camera className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Live Screenshots Cached in Database</span>
                    </span>
                    <span className="text-[11px] text-neutral-500">
                      Click any thumbnail to inspect
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {currentDisc.pages
                      .filter((p) => p.latestScreenshotUrl)
                      .slice(0, 4)
                      .map((p) => {
                        const isSelected = currentDisc.selectedUrls.has(p.url);
                        return (
                          <div
                            key={p.url}
                            className={`group relative rounded-xl border overflow-hidden transition-all bg-neutral-900 ${
                              isSelected
                                ? "border-neutral-900 ring-2 ring-neutral-900/20"
                                : "border-neutral-200 opacity-80"
                            }`}
                          >
                            <div
                              onClick={() =>
                                setPreviewScreenshot({
                                  url: p.latestScreenshotUrl!,
                                  title: `${currentDisc.domainName} ${p.label}`,
                                  path: p.path,
                                })
                              }
                              className="aspect-[16/10] overflow-hidden cursor-pointer"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={p.latestScreenshotUrl!}
                                alt={p.label}
                                className="w-full h-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
                                loading="lazy"
                              />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                                <Maximize2 className="h-4 w-4" />
                              </div>
                            </div>

                            <div className="p-2 bg-white flex items-center justify-between text-xs">
                              <label className="flex items-center gap-1.5 min-w-0 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() =>
                                    togglePageSelection(activeTabIndex, p.url)
                                  }
                                  className="h-3.5 w-3.5 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900 cursor-pointer"
                                />
                                <span className="text-[11px] font-mono text-neutral-900 truncate">
                                  {p.path}
                                </span>
                              </label>
                              <span
                                className={`text-[9px] font-mono uppercase font-bold px-1.5 py-0.2 rounded border ${getBadgeStyle(
                                  p.pageType,
                                )}`}
                              >
                                {p.pageType}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            {/* Discovered Pages Checklist */}
            <div className="bg-white rounded-2xl border border-neutral-200/80 p-5 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-neutral-800 uppercase tracking-wider">
                    Discovered Sitemap Routes
                  </span>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                    {currentDisc.selectedUrls.size} /{" "}
                    {MAX_SURFACES_PER_COMPETITOR} selected
                  </span>
                </div>

                {/* Quick Filters */}
                <div className="flex items-center gap-2 text-xs font-medium text-neutral-500">
                  <button
                    type="button"
                    onClick={() => handleSelectTop5(activeTabIndex)}
                    className="hover:text-neutral-900 transition-colors font-semibold cursor-pointer"
                  >
                    Select Top 5 Recommended
                  </button>
                  <span>&bull;</span>
                  <button
                    type="button"
                    onClick={() => handleClearSelection(activeTabIndex)}
                    className="hover:text-neutral-900 transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {/* Scrollable list */}
              <div className="rounded-xl border border-neutral-200 divide-y divide-neutral-100 max-h-72 overflow-y-auto">
                {currentDisc.pages.map((page) => {
                  const isSelected = currentDisc.selectedUrls.has(page.url);
                  const isCapped =
                    !isSelected &&
                    currentDisc.selectedUrls.size >=
                      MAX_SURFACES_PER_COMPETITOR;

                  return (
                    <label
                      key={page.url}
                      title={
                        isCapped
                          ? "Free tier includes up to 5 surfaces per competitor"
                          : undefined
                      }
                      className={`flex items-center justify-between p-3 transition-colors ${
                        isCapped
                          ? "opacity-50 cursor-not-allowed bg-neutral-50/20"
                          : "cursor-pointer"
                      } ${
                        isSelected
                          ? "bg-neutral-50/80"
                          : "hover:bg-neutral-50/40"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={isCapped}
                          onChange={() =>
                            togglePageSelection(activeTabIndex, page.url)
                          }
                          className={`h-4 w-4 rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900 ${
                            isCapped ? "cursor-not-allowed" : "cursor-pointer"
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-medium text-neutral-900 truncate">
                              {page.path}
                            </span>
                            {page.isRecommended && (
                              <span className="text-[10px] font-semibold text-purple-700 bg-purple-50 border border-purple-200/60 px-1.5 py-0.2 rounded">
                                Recommended
                              </span>
                            )}
                            {page.latestScreenshotUrl && (
                              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-1.5 py-0.2 rounded flex items-center gap-1">
                                <Camera className="h-2.5 w-2.5" />
                                <span>Live Screenshot</span>
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-neutral-500 block truncate">
                            {page.label}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded border shrink-0 ${getBadgeStyle(
                          page.pageType,
                        )}`}
                      >
                        {page.pageType}
                      </span>
                    </label>
                  );
                })}
              </div>

              {/* Add Custom Page Input */}
              {!currentDisc.showAddCustom ? (
                <button
                  type="button"
                  onClick={() =>
                    setDiscoveries((prev) => {
                      const next = [...prev];
                      next[activeTabIndex] = {
                        ...next[activeTabIndex],
                        showAddCustom: true,
                      };
                      return next;
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-600 hover:text-neutral-900 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add unlisted custom URL path</span>
                </button>
              ) : (
                <form
                  onSubmit={(e) => handleAddCustomPath(activeTabIndex, e)}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={currentDisc.customPath}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDiscoveries((prev) => {
                        const next = [...prev];
                        next[activeTabIndex] = {
                          ...next[activeTabIndex],
                          customPath: val,
                        };
                        return next;
                      });
                    }}
                    placeholder="/features/pricing-calculator or /enterprise"
                    className="flex-1 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs text-neutral-900 font-mono focus:border-neutral-900 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-neutral-900 text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDiscoveries((prev) => {
                        const next = [...prev];
                        next[activeTabIndex] = {
                          ...next[activeTabIndex],
                          showAddCustom: false,
                          customPath: "",
                        };
                        return next;
                      })
                    }
                    className="px-2 py-1.5 text-xs text-neutral-400 hover:text-neutral-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                </form>
              )}

              {/* Backend Storage Guarantee Notice */}
              <div className="rounded-xl border border-neutral-200/80 bg-neutral-50/60 p-3.5 flex items-start gap-3 text-xs text-neutral-600">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-neutral-900 block mb-0.5">
                    Radar Vault Catalog Guarantee
                  </span>
                  Even if you don&apos;t select every page for active alert
                  monitoring, Motivecho stores all{" "}
                  <span className="font-bold text-neutral-900">
                    {currentDisc.allDiscoveredPages.length} pages
                  </span>{" "}
                  discovered in their XML sitemap and daily synchronizes them in
                  the background.
                </div>
              </div>
            </div>

            {/* Bottom Action Controls */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep("domains")}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 rounded-lg hover:bg-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Change Domains</span>
              </button>

              <button
                type="button"
                onClick={handleLaunchRadar}
                className="inline-flex items-center gap-2 rounded-xl border border-black bg-black px-7 py-3 text-sm font-semibold text-white shadow-sm hover:bg-neutral-800 transition-all cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-purple-400" />
                <span>
                  Activate Radar (
                  {discoveries.reduce((acc, d) => acc + d.selectedUrls.size, 0)}{" "}
                  Monitored Pages)
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Launching Screen */}
        {step === "launching" && (
          <div className="bg-white rounded-3xl border border-neutral-200 p-12 text-center space-y-6 shadow-sm max-w-lg mx-auto animate-slide-up-fade">
            <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-black text-white shadow-xl border border-black/10">
              <Radar className="h-10 w-10 text-white animate-spin" />
              <div className="absolute inset-0 rounded-3xl border-2 border-white/20 animate-ping" />
            </div>

            <div className="space-y-2">
              <h2 className="font-display font-bold text-xl text-neutral-900">
                Initializing Competitor Radar
              </h2>
              <p className="text-xs sm:text-sm font-mono text-purple-700 animate-pulse">
                {launchProgressText}
              </p>
            </div>

            <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-4 text-xs text-neutral-500 text-left space-y-2">
              <div className="flex items-center gap-2 text-neutral-800 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Sitemap XML parsed & cataloged</span>
              </div>
              <div className="flex items-center gap-2 text-neutral-800 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Radar Vault baseline storage verified</span>
              </div>
              <div className="flex items-center gap-2 text-neutral-800 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Autonomous Cloudflare crawler armed</span>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Screenshot Preview Modal Lightbox */}
      {previewScreenshot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-fade-in"
          onClick={() => setPreviewScreenshot(null)}
        >
          <div
            className="bg-white rounded-2xl border border-neutral-200 max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3.5 bg-neutral-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-emerald-400" />
                <span className="font-semibold text-xs truncate">
                  {previewScreenshot.title}
                </span>
                <span className="font-mono text-[11px] text-neutral-400">
                  ({previewScreenshot.path})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewScreenshot(null)}
                className="p-1 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 bg-neutral-950 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewScreenshot.url}
                alt={previewScreenshot.title}
                className="w-full h-auto rounded-lg shadow-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Pro Subscription Checkout Modal for Unsubscribed Signups */}
      {showCheckoutModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in"
          onClick={() => setShowCheckoutModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-neutral-200 max-w-lg w-full p-6 md:p-8 shadow-2xl relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Ambient decorative gradient */}
            <div className="absolute -top-20 -right-20 w-56 h-56 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-900 text-white shadow-xs">
                  <Lock className="h-5 w-5 text-purple-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-900">
                    Activate Pro Intelligence
                  </h3>
                  <p className="text-xs text-neutral-500">
                    One simple plan. From $49/month. Cancel anytime.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Selected domains recap */}
            <div className="p-3.5 rounded-xl bg-purple-50/60 border border-purple-100 mb-5">
              <p className="text-xs font-semibold text-purple-900">
                Ready to track{" "}
                {discoveries.map((d) => d.domainName).join(" & ")}
              </p>
              <p className="text-[11px] text-purple-700 mt-0.5">
                {discoveries.reduce((acc, d) => acc + d.selectedUrls.size, 0)}{" "}
                commercial surfaces selected for continuous monitoring.
              </p>
            </div>

            {/* Inclusions */}
            <div className="space-y-2.5 mb-6 text-xs text-neutral-600">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Track up to 20 competitors</strong> with 5 surfaces
                  each (100 surfaces total)
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Hourly automated crawls</strong> with headless browser
                  rendering & screenshots
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Google Gemini AI motive decoding</strong> & sales
                  battlecard counter-scripts
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Instant high-impact alerts</strong> via Slack,
                  Discord, and Email
                </span>
              </div>
            </div>

            {/* Pricing & CTA */}
            <div className="pt-4 border-t border-neutral-100 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => handleStartCheckout()}
                disabled={isLaunchingCheckout}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-900 px-5 py-3.5 text-sm font-semibold text-white shadow-md hover:bg-neutral-800 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
              >
                {isLaunchingCheckout ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-purple-400" />
                    <span>Connecting to Secure Checkout...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-purple-400" />
                    <span>Start Pro Subscription &bull; $49/mo</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="text-center text-xs text-neutral-500 hover:text-neutral-800 transition-colors"
              >
                Return to surface selection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-neutral-200/60 py-4 bg-white text-center text-xs text-neutral-400">
        Motivecho Autonomous Competitor Intelligence &bull; Radar Vault &bull;
        24/7 Sitemap Sync
      </footer>
    </div>
  );
}
