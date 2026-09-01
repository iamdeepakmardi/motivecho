import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Competitor, CompetitorPage, Change, Insight, Alert, Report, MonitoringJob } from "./types";

interface AppState {
  // Session
  isLoggedIn: boolean;
  hasCompletedOnboarding: boolean;
  login: () => void;
  logout: () => void;
  completeOnboarding: () => void;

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
  updateMonitoringFrequency: (id: string, frequency: "hourly" | "daily" | "weekly") => void;
  toggleMonitoringStatus: (id: string) => void;
  
  // Page Actions
  setCompetitorPages: (competitorId: string, pages: CompetitorPage[]) => void;
  addCompetitorPage: (competitorId: string, page: CompetitorPage) => void;
  removeCompetitorPage: (competitorId: string, pageId: string) => void;
  togglePageMonitoring: (competitorId: string, pageId: string) => void;
  updatePageScreenshot: (competitorId: string, pageId: string, screenshotUrl: string, hash?: string) => void;

  markAlertRead: (id: string) => void;
  dismissAlert: (id: string) => void;
  
  markChangeReviewed: (id: string) => void;
  addChange: (change: Change) => void;
  addReport: (report: Report) => void;
  clearAllData: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      isLoggedIn: true,
      hasCompletedOnboarding: true,
      login: () => set({ isLoggedIn: true }),
      logout: () => set({ isLoggedIn: false, hasCompletedOnboarding: false }),
      completeOnboarding: () => set({ hasCompletedOnboarding: true }),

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
              nextScanAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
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
            monitoringJobs: state.monitoringJobs.filter((m) => m.competitorId !== id),
          };
        }),

      updateMonitoringFrequency: (id, frequency) =>
        set((state) => ({
          competitors: state.competitors.map((c) =>
            c.id === id ? { ...c, monitoringFrequency: frequency } : c
          ),
        })),

      toggleMonitoringStatus: (id) =>
        set((state) => ({
          monitoringJobs: state.monitoringJobs.map((m) =>
            m.competitorId === id
              ? { ...m, status: m.status === "active" ? "paused" : "active" }
              : m
          ),
          competitors: state.competitors.map((c) =>
            c.id === id
              ? { ...c, status: c.status === "active" ? "paused" : "active" }
              : c
          ),
        })),

      setCompetitorPages: (competitorId, pages) =>
        set((state) => ({
          competitorPages: {
            ...state.competitorPages,
            [competitorId]: pages,
          },
          competitors: state.competitors.map((c) =>
            c.id === competitorId ? { ...c, pages } : c
          ),
          monitoringJobs: state.monitoringJobs.map((m) =>
            m.competitorId === competitorId ? { ...m, pagesMonitored: pages.filter(p => p.status === "active").length } : m
          ),
        })),

      addCompetitorPage: (competitorId, page) =>
        set((state) => {
          const existing = state.competitorPages[competitorId] || [];
          if (existing.some(p => p.path === page.path || p.url === page.url)) {
            return state;
          }
          const updated = [...existing, page];
          return {
            competitorPages: {
              ...state.competitorPages,
              [competitorId]: updated,
            },
            competitors: state.competitors.map((c) =>
              c.id === competitorId ? { ...c, pages: updated } : c
            ),
            monitoringJobs: state.monitoringJobs.map((m) =>
              m.competitorId === competitorId ? { ...m, pagesMonitored: updated.filter(p => p.status === "active").length } : m
            ),
          };
        }),

      removeCompetitorPage: (competitorId, pageId) =>
        set((state) => {
          const updated = (state.competitorPages[competitorId] || []).filter(p => p.id !== pageId);
          return {
            competitorPages: {
              ...state.competitorPages,
              [competitorId]: updated,
            },
            competitors: state.competitors.map((c) =>
              c.id === competitorId ? { ...c, pages: updated } : c
            ),
            monitoringJobs: state.monitoringJobs.map((m) =>
              m.competitorId === competitorId ? { ...m, pagesMonitored: updated.filter(p => p.status === "active").length } : m
            ),
          };
        }),

      togglePageMonitoring: (competitorId, pageId) =>
        set((state) => {
          const updated = (state.competitorPages[competitorId] || []).map(p =>
            p.id === pageId ? { ...p, status: (p.status === "active" ? "paused" : "active") as "active" | "paused" } : p
          );
          return {
            competitorPages: {
              ...state.competitorPages,
              [competitorId]: updated,
            },
            competitors: state.competitors.map((c) =>
              c.id === competitorId ? { ...c, pages: updated } : c
            ),
            monitoringJobs: state.monitoringJobs.map((m) =>
              m.competitorId === competitorId ? { ...m, pagesMonitored: updated.filter(p => p.status === "active").length } : m
            ),
          };
        }),

      updatePageScreenshot: (competitorId, pageId, screenshotUrl, hash) =>
        set((state) => {
          const updated = (state.competitorPages[competitorId] || []).map(p =>
            p.id === pageId ? { ...p, lastScreenshotUrl: screenshotUrl, lastHash: hash || p.lastHash, lastCrawledAt: new Date().toISOString() } : p
          );
          return {
            competitorPages: {
              ...state.competitorPages,
              [competitorId]: updated,
            },
            competitors: state.competitors.map((c) =>
              c.id === competitorId ? { ...c, pages: updated } : c
            ),
          };
        }),

      markAlertRead: (id) =>
        set((state) => ({
          alerts: state.alerts.map((a) => (a.id === id ? { ...a, read: true } : a)),
        })),

      dismissAlert: (id) =>
        set((state) => ({
          alerts: state.alerts.map((a) => (a.id === id ? { ...a, dismissed: true } : a)),
        })),

      markChangeReviewed: (id) =>
        set((state) => ({
          changes: state.changes.map((c) =>
            c.id === id ? { ...c, reviewed: true } : c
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
    }),
    {
      name: "competitor-radar-live-storage",
    }
  )
);
