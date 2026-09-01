import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Competitor, Change, Insight, Alert, Report, MonitoringJob } from "./types";

interface AppState {
  // Session
  isLoggedIn: boolean;
  hasCompletedOnboarding: boolean;
  login: () => void;
  logout: () => void;
  completeOnboarding: () => void;

  // Data
  competitors: Competitor[];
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
      changes: [],
      insights: [],
      alerts: [],
      reports: [],
      monitoringJobs: [],

      addCompetitor: (competitor) =>
        set((state) => ({
          competitors: [competitor, ...state.competitors],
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
        })),
      deleteCompetitor: (id) =>
        set((state) => ({
          competitors: state.competitors.filter((c) => c.id !== id),
          changes: state.changes.filter((c) => c.competitorId !== id),
          alerts: state.alerts.filter((a) => a.competitorId !== id),
          monitoringJobs: state.monitoringJobs.filter((m) => m.competitorId !== id),
        })),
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
