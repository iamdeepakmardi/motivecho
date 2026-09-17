import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  Competitor,
  CompetitorPage,
  Change,
  Insight,
  Alert,
  Report,
  MonitoringJob,
} from "./types";

interface AppState {
  // Session
  isLoggedIn: boolean;
  hasCompletedOnboarding: boolean;
  userName?: string;
  userEmail?: string;
  login: () => void;
  logout: () => void;
  completeOnboarding: () => void;
  setAuthState: (state: {
    isLoggedIn: boolean;
    hasCompletedOnboarding: boolean;
    userName?: string;
    userEmail?: string;
  }) => void;

  // Data
  competitors: Competitor[];
  competitorPages: Record<string, CompetitorPage[]>; // competitorId -> CompetitorPage[]
  changes: Change[];
  insights: Insight[];
  alerts: Alert[];
  reports: Report[];
  monitoringJobs: MonitoringJob[];

  // Actions
  addCompetitor: (competitor: Competitor) => void;
  deleteCompetitor: (id: string) => void;
  updateMonitoringFrequency: (
    id: string,
    frequency: "hourly" | "daily" | "weekly",
  ) => void;
  toggleMonitoringStatus: (id: string) => void;

  // Page Actions
  setCompetitorPages: (competitorId: string, pages: CompetitorPage[]) => void;
  addCompetitorPage: (competitorId: string, page: CompetitorPage) => void;
  removeCompetitorPage: (competitorId: string, pageId: string) => void;
  togglePageMonitoring: (competitorId: string, pageId: string) => void;
  updatePageScreenshot: (
    competitorId: string,
    pageId: string,
    screenshotUrl: string,
    hash?: string,
  ) => void;

  markAlertRead: (id: string) => void;
  dismissAlert: (id: string) => void;

  markChangeReviewed: (id: string) => void;
  addChange: (change: Change) => void;
  addReport: (report: Report) => void;

  // Backend Syncing
  setCompetitors: (competitors: Competitor[]) => void;
  setChanges: (changes: Change[]) => void;
  setAlerts: (alerts: Alert[]) => void;
  setReports: (reports: Report[]) => void;
  setInsights: (insights: Insight[]) => void;
  setMonitoringJobs: (jobs: MonitoringJob[]) => void;
  syncFromBackend: (options?: { force?: boolean }) => Promise<void>;
  clearAllData: () => void;
  resetEverything: () => Promise<boolean>;
}

let activeSyncPromise: Promise<void> | null = null;
let lastSyncTimestamp = 0;
const SYNC_THROTTLE_MS = 15000; // 15 seconds throttle

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      isLoggedIn: false,
      hasCompletedOnboarding: false,
      login: () => set({ isLoggedIn: true }),
      logout: () => {
        if (typeof window !== "undefined") {
          try {
            localStorage.removeItem("motivecho-live-storage");
          } catch {}
        }
        set({
          isLoggedIn: false,
          hasCompletedOnboarding: false,
          userName: undefined,
          userEmail: undefined,
          competitors: [],
          competitorPages: {},
          changes: [],
          insights: [],
          alerts: [],
          reports: [],
          monitoringJobs: [],
        });
      },
      completeOnboarding: () => set({ hasCompletedOnboarding: true }),
      setAuthState: (state) => set(state),

      competitors: [],
      competitorPages: {},
      changes: [],
      insights: [],
      alerts: [],
      reports: [],
      monitoringJobs: [],

      addCompetitor: (competitor) => {
        const rootPage: CompetitorPage = {
          id: `page-${competitor.id}-root`,
          competitorId: competitor.id,
          url: `https://${competitor.domain}`,
          path: "/",
          pageType: "homepage",
          status: "active",
          discoveredVia: "manual",
          lastCrawledAt: new Date().toISOString(),
        };

        set((state) => ({
          competitors: [
            {
              ...competitor,
              pages: [rootPage],
            },
            ...state.competitors,
          ],
          competitorPages: {
            ...state.competitorPages,
            [competitor.id]: [rootPage],
          },
          monitoringJobs: [
            {
              id: `job-${competitor.id}`,
              competitorId: competitor.id,
              pagesMonitored: 1,
              lastScanAt: new Date().toISOString(),
              nextScanAt: new Date(
                Date.now() + 24 * 60 * 60 * 1000,
              ).toISOString(),
              status: "active",
            },
            ...state.monitoringJobs,
          ],
        }));
      },

      deleteCompetitor: (id) =>
        set((state) => {
          const newPages = { ...state.competitorPages };
          delete newPages[id];
          return {
            competitors: state.competitors.filter((c) => c.id !== id),
            competitorPages: newPages,
            changes: state.changes.filter((c) => c.competitorId !== id),
            alerts: state.alerts.filter((a) => a.competitorId !== id),
            monitoringJobs: state.monitoringJobs.filter(
              (m) => m.competitorId !== id,
            ),
          };
        }),

      updateMonitoringFrequency: (id, frequency) =>
        set((state) => ({
          competitors: state.competitors.map((c) =>
            c.id === id ? { ...c, monitoringFrequency: frequency } : c,
          ),
        })),

      toggleMonitoringStatus: (id) =>
        set((state) => ({
          monitoringJobs: state.monitoringJobs.map((m) =>
            m.competitorId === id
              ? { ...m, status: m.status === "active" ? "paused" : "active" }
              : m,
          ),
          competitors: state.competitors.map((c) =>
            c.id === id
              ? { ...c, status: c.status === "active" ? "paused" : "active" }
              : c,
          ),
        })),

      setCompetitorPages: (competitorId, pages) =>
        set((state) => ({
          competitorPages: {
            ...state.competitorPages,
            [competitorId]: pages,
          },
          competitors: state.competitors.map((c) =>
            c.id === competitorId ? { ...c, pages } : c,
          ),
          monitoringJobs: state.monitoringJobs.map((m) =>
            m.competitorId === competitorId
              ? {
                  ...m,
                  pagesMonitored: pages.filter((p) => p.status === "active")
                    .length,
                }
              : m,
          ),
        })),

      addCompetitorPage: (competitorId, page) =>
        set((state) => {
          const existing = state.competitorPages[competitorId] || [];
          if (
            existing.some((p) => p.path === page.path || p.url === page.url)
          ) {
            return state;
          }
          const updated = [...existing, page];
          return {
            competitorPages: {
              ...state.competitorPages,
              [competitorId]: updated,
            },
            competitors: state.competitors.map((c) =>
              c.id === competitorId ? { ...c, pages: updated } : c,
            ),
            monitoringJobs: state.monitoringJobs.map((m) =>
              m.competitorId === competitorId
                ? {
                    ...m,
                    pagesMonitored: updated.filter((p) => p.status === "active")
                      .length,
                  }
                : m,
            ),
          };
        }),

      removeCompetitorPage: (competitorId, pageId) =>
        set((state) => {
          const updated = (state.competitorPages[competitorId] || []).filter(
            (p) => p.id !== pageId,
          );
          return {
            competitorPages: {
              ...state.competitorPages,
              [competitorId]: updated,
            },
            competitors: state.competitors.map((c) =>
              c.id === competitorId ? { ...c, pages: updated } : c,
            ),
            monitoringJobs: state.monitoringJobs.map((m) =>
              m.competitorId === competitorId
                ? {
                    ...m,
                    pagesMonitored: updated.filter((p) => p.status === "active")
                      .length,
                  }
                : m,
            ),
          };
        }),

      togglePageMonitoring: (competitorId, pageId) =>
        set((state) => {
          const updated = (state.competitorPages[competitorId] || []).map(
            (p) =>
              p.id === pageId
                ? {
                    ...p,
                    status: (p.status === "active" ? "paused" : "active") as
                      | "active"
                      | "paused",
                  }
                : p,
          );
          return {
            competitorPages: {
              ...state.competitorPages,
              [competitorId]: updated,
            },
            competitors: state.competitors.map((c) =>
              c.id === competitorId ? { ...c, pages: updated } : c,
            ),
            monitoringJobs: state.monitoringJobs.map((m) =>
              m.competitorId === competitorId
                ? {
                    ...m,
                    pagesMonitored: updated.filter((p) => p.status === "active")
                      .length,
                  }
                : m,
            ),
          };
        }),

      updatePageScreenshot: (competitorId, pageId, screenshotUrl, hash) =>
        set((state) => {
          const updated = (state.competitorPages[competitorId] || []).map(
            (p) =>
              p.id === pageId
                ? {
                    ...p,
                    lastScreenshotUrl: screenshotUrl,
                    lastHash: hash || p.lastHash,
                    lastCrawledAt: new Date().toISOString(),
                  }
                : p,
          );
          return {
            competitorPages: {
              ...state.competitorPages,
              [competitorId]: updated,
            },
            competitors: state.competitors.map((c) =>
              c.id === competitorId ? { ...c, pages: updated } : c,
            ),
          };
        }),

      markAlertRead: (id) =>
        set((state) => ({
          alerts: state.alerts.map((a) =>
            a.id === id ? { ...a, read: true } : a,
          ),
        })),

      dismissAlert: (id) =>
        set((state) => ({
          alerts: state.alerts.map((a) =>
            a.id === id ? { ...a, dismissed: true } : a,
          ),
        })),

      markChangeReviewed: (id) =>
        set((state) => ({
          changes: state.changes.map((c) =>
            c.id === id ? { ...c, reviewed: true } : c,
          ),
        })),

      addChange: (change) =>
        set((state) => ({
          changes: [change, ...state.changes],
          alerts: [
            {
              id: `alert-${change.id}`,
              changeId: change.id,
              competitorId: change.competitorId,
              title: change.title,
              impact: change.impact,
              read: false,
              dismissed: false,
              createdAt: new Date().toISOString(),
            },
            ...state.alerts,
          ],
        })),

      addReport: (report) =>
        set((state) => ({
          reports: [report, ...state.reports],
        })),

      setCompetitors: (competitors) => set({ competitors }),
      setChanges: (changes) => set({ changes }),
      setAlerts: (alerts) => set({ alerts }),
      setReports: (reports) => set({ reports }),
      setInsights: (insights) => set({ insights }),
      setMonitoringJobs: (monitoringJobs) => set({ monitoringJobs }),

      syncFromBackend: async (options?: { force?: boolean }) => {
        const now = Date.now();
        // If synced recently and not forced, return immediately
        if (!options?.force && now - lastSyncTimestamp < SYNC_THROTTLE_MS) {
          return;
        }

        // Deduplicate concurrent calls: if a sync is in-flight, return the same promise
        if (activeSyncPromise) {
          return activeSyncPromise;
        }

        activeSyncPromise = (async () => {
          try {
            // Fast path: fetch all initial dashboard state in 1 consolidated request
            const bootRes = await fetch("/api/bootstrap")
              .then((r) => r.json())
              .catch(() => null);

            if (bootRes?.success && bootRes.data) {
              lastSyncTimestamp = Date.now();
              const { competitors, changes, alerts, reports, insights, jobs } =
                bootRes.data;

              set((state) => ({
                competitors: Array.isArray(competitors)
                  ? competitors
                  : state.competitors,
                changes: Array.isArray(changes) ? changes : state.changes,
                alerts: Array.isArray(alerts) ? alerts : state.alerts,
                reports: Array.isArray(reports) ? reports : state.reports,
                insights: Array.isArray(insights) ? insights : state.insights,
                monitoringJobs: Array.isArray(jobs)
                  ? jobs
                  : state.monitoringJobs,
              }));
              return;
            }

            // Fallback to legacy individual fetches only if bootstrap failed
            const [
              compsRes,
              changesRes,
              alertsRes,
              reportsRes,
              insightsRes,
              jobsRes,
            ] = await Promise.allSettled([
              fetch("/api/competitors").then((r) => r.json()),
              fetch("/api/changes").then((r) => r.json()),
              fetch("/api/alerts").then((r) => r.json()),
              fetch("/api/reports").then((r) => r.json()),
              fetch("/api/insights").then((r) => r.json()),
              fetch("/api/monitoring").then((r) => r.json()),
            ]);

            lastSyncTimestamp = Date.now();

            set((state) => ({
              competitors:
                compsRes.status === "fulfilled" &&
                compsRes.value.success &&
                Array.isArray(compsRes.value.data)
                  ? compsRes.value.data
                  : state.competitors,
              changes:
                changesRes.status === "fulfilled" &&
                changesRes.value.success &&
                Array.isArray(changesRes.value.data)
                  ? changesRes.value.data
                  : state.changes,
              alerts:
                alertsRes.status === "fulfilled" &&
                alertsRes.value.success &&
                Array.isArray(alertsRes.value.data)
                  ? alertsRes.value.data
                  : state.alerts,
              reports:
                reportsRes.status === "fulfilled" &&
                reportsRes.value.success &&
                Array.isArray(reportsRes.value.data)
                  ? reportsRes.value.data
                  : state.reports,
              insights:
                insightsRes.status === "fulfilled" &&
                insightsRes.value.success &&
                Array.isArray(insightsRes.value.data)
                  ? insightsRes.value.data
                  : state.insights,
              monitoringJobs:
                jobsRes.status === "fulfilled" &&
                jobsRes.value.success &&
                Array.isArray(jobsRes.value.data)
                  ? jobsRes.value.data
                  : state.monitoringJobs,
            }));
          } catch (err) {
            console.warn("[Store] Sync error:", err);
          } finally {
            activeSyncPromise = null;
          }
        })();

        return activeSyncPromise;
      },

      clearAllData: () =>
        set({
          competitors: [],
          competitorPages: {},
          changes: [],
          insights: [],
          alerts: [],
          reports: [],
          monitoringJobs: [],
        }),

      resetEverything: async () => {
        try {
          const res = await fetch("/api/reset", { method: "POST" });
          const data = await res.json();
          if (data.success) {
            // Force fetch fresh data
            // Fast path: rehydrate using consolidated /api/bootstrap
            const bootRes = await fetch("/api/bootstrap")
              .then((r) => r.json())
              .catch(() => null);

            if (bootRes?.success && bootRes.data) {
              const { competitors, changes, alerts, reports, insights, jobs } =
                bootRes.data;
              set({
                competitors: Array.isArray(competitors) ? competitors : [],
                changes: Array.isArray(changes) ? changes : [],
                alerts: Array.isArray(alerts) ? alerts : [],
                reports: Array.isArray(reports) ? reports : [],
                insights: Array.isArray(insights) ? insights : [],
                monitoringJobs: Array.isArray(jobs) ? jobs : [],
              });
              return true;
            }

            // Fallback to legacy fetches
            const [
              compsRes,
              changesRes,
              alertsRes,
              reportsRes,
              insightsRes,
              jobsRes,
            ] = await Promise.allSettled([
              fetch("/api/competitors").then((r) => r.json()),
              fetch("/api/changes").then((r) => r.json()),
              fetch("/api/alerts").then((r) => r.json()),
              fetch("/api/reports").then((r) => r.json()),
              fetch("/api/insights").then((r) => r.json()),
              fetch("/api/monitoring").then((r) => r.json()),
            ]);

            set({
              competitors:
                compsRes.status === "fulfilled" &&
                compsRes.value.success &&
                Array.isArray(compsRes.value.data)
                  ? compsRes.value.data
                  : [],
              changes:
                changesRes.status === "fulfilled" &&
                changesRes.value.success &&
                Array.isArray(changesRes.value.data)
                  ? changesRes.value.data
                  : [],
              alerts:
                alertsRes.status === "fulfilled" &&
                alertsRes.value.success &&
                Array.isArray(alertsRes.value.data)
                  ? alertsRes.value.data
                  : [],
              reports:
                reportsRes.status === "fulfilled" &&
                reportsRes.value.success &&
                Array.isArray(reportsRes.value.data)
                  ? reportsRes.value.data
                  : [],
              insights:
                insightsRes.status === "fulfilled" &&
                insightsRes.value.success &&
                Array.isArray(insightsRes.value.data)
                  ? insightsRes.value.data
                  : [],
              monitoringJobs:
                jobsRes.status === "fulfilled" &&
                jobsRes.value.success &&
                Array.isArray(jobsRes.value.data)
                  ? jobsRes.value.data
                  : [],
            });
            return true;
          }
          return false;
        } catch (err) {
          console.error("Reset error:", err);
          return false;
        }
      },
    }),
    {
      name: "motivecho-live-storage",
      partialize: (state) => ({
        isLoggedIn: state.isLoggedIn,
        hasCompletedOnboarding: state.hasCompletedOnboarding,
        userName: state.userName,
        userEmail: state.userEmail,
      }),
      storage: createJSONStorage(() =>
        typeof window !== "undefined"
          ? localStorage
          : {
              getItem: () => null,
              setItem: () => {},
              removeItem: () => {},
              length: 0,
              key: () => null,
              clear: () => {},
            },
      ),
    },
  ),
);
