import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Competitor, Change, Insight, Alert, Report, MonitoringJob } from "./types";
import { mockCompetitors, mockChanges, mockInsights, mockAlerts, mockReports, mockMonitoringJobs } from "./seed";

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
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      isLoggedIn: false,
      hasCompletedOnboarding: false,
      login: () => set({ isLoggedIn: true }),
      logout: () => set({ isLoggedIn: false, hasCompletedOnboarding: false }),
      completeOnboarding: () => set({ hasCompletedOnboarding: true }),

      competitors: mockCompetitors,
      changes: mockChanges,
      insights: mockInsights,
      alerts: mockAlerts,
      reports: mockReports,
      monitoringJobs: mockMonitoringJobs,

      addCompetitor: (competitor) =>
        set((state) => ({ competitors: [...state.competitors, competitor] })),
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
        })),

      addReport: (report) =>
        set((state) => ({
          reports: [report, ...state.reports],
        })),
    }),
    {
      name: "competitor-radar-storage",
      // Only persist session data + mutations. For simplicity in a mock, we can persist everything,
      // but in real app we might not persist mock data if it gets too large. 
      // For this prototype, persisting everything is fine.
    }
  )
);
