import "dotenv/config";
import { db, schema } from "../src/lib/db";
import { eq, and, isNull, sql } from "drizzle-orm";
import { getSupabaseAdmin } from "../src/lib/supabase/admin";

async function cleanPhantomVaultRecords() {
  console.log("🧹 Auditing and cleaning phantom baseline records from Radar Vault...");

  const supabase = getSupabaseAdmin();

  // 1. Identify phantom records in global_change_timeline
  if (supabase) {
    try {
      const { data: phantomRows, error: findErr } = await supabase
        .from("global_change_timeline")
        .select("id, domain, title, before_screenshot_url, after_screenshot_url, before_snippet, after_snippet")
        .is("before_screenshot_url", null)
        .is("after_screenshot_url", null)
        .is("before_snippet", null)
        .is("after_snippet", null);

      if (!findErr && phantomRows && phantomRows.length > 0) {
        console.log(`Found ${phantomRows.length} phantom records in Supabase global_change_timeline:`);
        phantomRows.forEach((r: { id: string; domain: string; title: string }) => console.log(`  - [${r.domain}] ${r.id}: ${r.title}`));

        const phantomIds = phantomRows.map((r: { id: string }) => r.id);
        const { error: delErr } = await supabase
          .from("global_change_timeline")
          .delete()
          .in("id", phantomIds);

        if (!delErr) {
          console.log(`✅ Successfully deleted ${phantomRows.length} phantom records from Supabase.`);
        } else {
          console.warn("⚠️ Supabase delete notice:", delErr);
        }
      } else {
        console.log("No phantom baseline records found in Supabase global_change_timeline.");
      }
    } catch (sbErr) {
      console.warn("Supabase phantom cleanup notice:", sbErr);
    }
  }

  // 2. Direct Postgres cleanup via Drizzle
  if (db) {
    try {
      const deleted = await db
        .delete(schema.globalChangeTimeline)
        .where(
          and(
            isNull(schema.globalChangeTimeline.beforeScreenshotUrl),
            isNull(schema.globalChangeTimeline.afterScreenshotUrl),
            isNull(schema.globalChangeTimeline.beforeSnippet),
            isNull(schema.globalChangeTimeline.afterSnippet)
          )
        )
        .returning();

      console.log(`✅ Drizzle deleted ${deleted.length} phantom baseline records from PostgreSQL.`);

      // 3. Clean up duplicate competitor_pages with slug `_` when `root` exists
      const duplicatePages = await db.query.competitorPages.findMany({
        where: sql`${schema.competitorPages.id} LIKE '%-_'`,
      });

      for (const dupPage of duplicatePages) {
        const rootPageId = dupPage.id.replace(/-_$/, "-root");
        const rootPageExists = await db.query.competitorPages.findFirst({
          where: eq(schema.competitorPages.id, rootPageId),
        });
        if (rootPageExists) {
          await db
            .delete(schema.competitorPages)
            .where(eq(schema.competitorPages.id, dupPage.id));
          console.log(`✅ Removed duplicate page ${dupPage.id} (canonical: ${rootPageId})`);
        }
      }

      // 4. Recalculate and synchronize totalChangesCount for all global domains
      const allDomains = await db.query.globalDomains.findMany();
      for (const dom of allDomains) {
        const changes = await db.query.globalChangeTimeline.findMany({
          where: eq(schema.globalChangeTimeline.domain, dom.domain),
        });
        await db
          .update(schema.globalDomains)
          .set({
            totalChangesCount: changes.length,
          })
          .where(eq(schema.globalDomains.domain, dom.domain));

        if (supabase) {
          await supabase
            .from("global_domains")
            .update({ total_changes_count: changes.length })
            .eq("domain", dom.domain);
        }

        console.log(`📊 Synchronized domain ${dom.domain}: totalChangesCount = ${changes.length}`);
      }
    } catch (err) {
      console.error("Drizzle cleanup error:", err);
    }
  }

  console.log("✨ Cleanup complete! Radar Vault is now synchronized with real production data.");
}

cleanPhantomVaultRecords()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("Fatal cleanup script error:", e);
    process.exit(1);
  });
