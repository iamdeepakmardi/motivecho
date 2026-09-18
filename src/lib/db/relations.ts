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
  auditLogs,
  billingTransactions,
  vaultDomains,
  vaultPages,
  vaultSnapshots,
  userTrackedCompetitors,
  userSnapshotAnalyses,
} from "./schema";

export const organizationsRelations = relations(organizations, ({ many }) => ({
  users: many(users),
  competitors: many(competitors),
  insights: many(insights),
  alerts: many(alerts),
  reports: many(reports),
  auditLogs: many(auditLogs),
  billingTransactions: many(billingTransactions),
  trackedCompetitors: many(userTrackedCompetitors),
  snapshotAnalyses: many(userSnapshotAnalyses),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [users.orgId],
    references: [organizations.id],
  }),
  notificationSettings: one(userNotificationSettings, {
    fields: [users.id],
    references: [userNotificationSettings.userId],
  }),
  auditLogs: many(auditLogs),
  trackedCompetitors: many(userTrackedCompetitors),
  snapshotAnalyses: many(userSnapshotAnalyses),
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
  organization: one(organizations, {
    fields: [alerts.orgId],
    references: [organizations.id],
  }),
  competitor: one(competitors, {
    fields: [alerts.competitorId],
    references: [competitors.id],
  }),
  change: one(changes, {
    fields: [alerts.changeId],
    references: [changes.id],
  }),
}));

export const insightsRelations = relations(insights, ({ one }) => ({
  organization: one(organizations, {
    fields: [insights.orgId],
    references: [organizations.id],
  }),
}));

export const reportsRelations = relations(reports, ({ one }) => ({
  organization: one(organizations, {
    fields: [reports.orgId],
    references: [organizations.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  organization: one(organizations, {
    fields: [auditLogs.orgId],
    references: [organizations.id],
  }),
  user: one(users, {
    fields: [auditLogs.userId],
    references: [users.id],
  }),
}));

export const billingTransactionsRelations = relations(
  billingTransactions,
  ({ one }) => ({
    organization: one(organizations, {
      fields: [billingTransactions.orgId],
      references: [organizations.id],
    }),
  }),
);

export const vaultDomainsRelations = relations(
  vaultDomains,
  ({ many }) => ({
    pages: many(vaultPages),
    trackedCompetitors: many(userTrackedCompetitors),
    analyses: many(userSnapshotAnalyses),
  }),
);

export const vaultPagesRelations = relations(
  vaultPages,
  ({ one, many }) => ({
    domain: one(vaultDomains, {
      fields: [vaultPages.vaultDomainId],
      references: [vaultDomains.id],
    }),
    snapshots: many(vaultSnapshots),
  }),
);

export const vaultSnapshotsRelations = relations(
  vaultSnapshots,
  ({ one, many }) => ({
    page: one(vaultPages, {
      fields: [vaultSnapshots.vaultPageId],
      references: [vaultPages.id],
    }),
    analyses: many(userSnapshotAnalyses),
  }),
);

export const userTrackedCompetitorsRelations = relations(
  userTrackedCompetitors,
  ({ one }) => ({
    user: one(users, {
      fields: [userTrackedCompetitors.userId],
      references: [users.id],
    }),
    organization: one(organizations, {
      fields: [userTrackedCompetitors.orgId],
      references: [organizations.id],
    }),
    vaultDomain: one(vaultDomains, {
      fields: [userTrackedCompetitors.vaultDomainId],
      references: [vaultDomains.id],
    }),
  }),
);

export const userSnapshotAnalysesRelations = relations(
  userSnapshotAnalyses,
  ({ one }) => ({
    user: one(users, {
      fields: [userSnapshotAnalyses.userId],
      references: [users.id],
    }),
    organization: one(organizations, {
      fields: [userSnapshotAnalyses.orgId],
      references: [organizations.id],
    }),
    snapshot: one(vaultSnapshots, {
      fields: [userSnapshotAnalyses.vaultSnapshotId],
      references: [vaultSnapshots.id],
    }),
    vaultDomain: one(vaultDomains, {
      fields: [userSnapshotAnalyses.vaultDomainId],
      references: [vaultDomains.id],
    }),
  }),
);

