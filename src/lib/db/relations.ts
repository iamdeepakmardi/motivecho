import { relations } from "drizzle-orm";
import {
  organizations,
  users,
  competitors,
  competitorPages,
  crawlRuns,
  snapshots,
  changes,
  insights,
  alerts,
  reports,
  monitoringJobs,
  userNotificationSettings,
} from "./schema";

export const organizationsRelations = relations(organizations, ({ many }) => ({
  users: many(users),
  competitors: many(competitors),
  insights: many(insights),
  alerts: many(alerts),
  reports: many(reports),
}));

export const usersRelations = relations(users, ({ one }) => ({
  organization: one(organizations, {
    fields: [users.orgId],
    references: [organizations.id],
  }),
  notificationSettings: one(userNotificationSettings, {
    fields: [users.id],
    references: [userNotificationSettings.userId],
  }),
}));

export const competitorsRelations = relations(competitors, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [competitors.orgId],
    references: [organizations.id],
  }),
  pages: many(competitorPages),
  changes: many(changes),
  alerts: many(alerts),
  monitoringJob: one(monitoringJobs, {
    fields: [competitors.id],
    references: [monitoringJobs.competitorId],
  }),
}));

export const competitorPagesRelations = relations(
  competitorPages,
  ({ one, many }) => ({
    competitor: one(competitors, {
      fields: [competitorPages.competitorId],
      references: [competitors.id],
    }),
    crawlRuns: many(crawlRuns),
    snapshots: many(snapshots),
  }),
);

export const crawlRunsRelations = relations(crawlRuns, ({ one, many }) => ({
  page: one(competitorPages, {
    fields: [crawlRuns.competitorPageId],
    references: [competitorPages.id],
  }),
  snapshots: many(snapshots),
}));

export const snapshotsRelations = relations(snapshots, ({ one, many }) => ({
  page: one(competitorPages, {
    fields: [snapshots.competitorPageId],
    references: [competitorPages.id],
  }),
  crawlRun: one(crawlRuns, {
    fields: [snapshots.crawlRunId],
    references: [crawlRuns.id],
  }),
  changes: many(changes),
}));

export const changesRelations = relations(changes, ({ one, many }) => ({
  competitor: one(competitors, {
    fields: [changes.competitorId],
    references: [competitors.id],
  }),
  page: one(competitorPages, {
    fields: [changes.competitorPageId],
    references: [competitorPages.id],
  }),
  snapshot: one(snapshots, {
    fields: [changes.snapshotId],
    references: [snapshots.id],
  }),
  alerts: many(alerts),
}));

export const alertsRelations = relations(alerts, ({ one }) => ({
  competitor: one(competitors, {
    fields: [alerts.competitorId],
    references: [competitors.id],
  }),
  change: one(changes, {
    fields: [alerts.changeId],
    references: [changes.id],
  }),
}));
