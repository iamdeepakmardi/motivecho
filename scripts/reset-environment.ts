import "dotenv/config";
import { resolve } from "path";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { hashPassword } from "../src/lib/auth/password";

// Load .env.local first, then .env
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

const DATABASE_URL = process.env.DATABASE_URL;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "competitor-snapshots";

if (!DATABASE_URL) {
  console.error("❌ DATABASE_URL is required to reset database.");
  process.exit(1);
}

async function purgeSupabaseStorage() {
  console.log("\n=========================================");
  console.log("1. PURGING SUPABASE OBJECT STORAGE");
  console.log("=========================================");

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.warn("⚠️  SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing. Skipping storage purge.");
    return;
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // List all buckets
  const { data: buckets, error: bErr } = await supabase.storage.listBuckets();
  if (bErr) {
    console.error("❌ Failed to list buckets:", bErr);
    return;
  }

  console.log(`📦 Available buckets: ${buckets.map((b) => b.name).join(", ")}`);

  async function listAllFiles(bucket: string, prefix = ""): Promise<string[]> {
    let fileList: string[] = [];
    const { data, error } = await supabase.storage.from(bucket).list(prefix, { limit: 100 });
    if (error) {
      console.error(`❌ Error listing files under '${prefix}':`, error.message);
      return fileList;
    }
    for (const item of data || []) {
      const itemPath = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) {
        // Folder
        const sub = await listAllFiles(bucket, itemPath);
        fileList = fileList.concat(sub);
      } else {
        fileList.push(itemPath);
      }
    }
    return fileList;
  }

  for (const bucket of buckets) {
    console.log(`\n🔍 Scanning bucket '${bucket.name}' for files...`);
    const files = await listAllFiles(bucket.name);
    console.log(`   Found ${files.length} file(s) in '${bucket.name}'.`);

    if (files.length > 0) {
      // Delete in batches of 50
      const batchSize = 50;
      for (let i = 0; i < files.length; i += batchSize) {
        const batch = files.slice(i, i + batchSize);
        const { error: delErr } = await supabase.storage.from(bucket.name).remove(batch);
        if (delErr) {
          console.error(`   ❌ Failed to delete batch ${i / batchSize + 1}:`, delErr.message);
        } else {
          console.log(`   🗑️  Deleted ${batch.length} files (${i + batch.length}/${files.length})`);
        }
      }
    }

    // Attempt emptyBucket call as safety sweep
    try {
      await supabase.storage.emptyBucket(bucket.name);
    } catch {
      // Ignored if unsupported
    }

    // Verify empty
    const remaining = await listAllFiles(bucket.name);
    console.log(`   ✅ Bucket '${bucket.name}' remaining files: ${remaining.length}`);
  }
}

async function resetPostgresDatabase() {
  console.log("\n=========================================");
  console.log("2. TRUNCATING & RESETTING DATABASE");
  console.log("=========================================");

  const sql = postgres(DATABASE_URL!, {
    ssl: DATABASE_URL!.includes("localhost") ? false : { rejectUnauthorized: false },
    max: 1,
  });

  const tables = [
    "crawl_runs",
    "snapshots",
    "alerts",
    "changes",
    "insights",
    "reports",
    "monitoring_jobs",
    "competitor_pages",
    "competitors",
    "global_change_timeline",
    "global_snapshots",
    "global_domain_pages",
    "global_domains",
    "audit_logs",
    "platform_settings",
    "billing_transactions",
    "user_notification_settings",
    "users",
    "organizations",
  ];

  try {
    console.log("🧹 Executing atomic TRUNCATE ... CASCADE on all 19 tables...");
    await sql.unsafe(`
      TRUNCATE TABLE 
        crawl_runs,
        snapshots,
        alerts,
        changes,
        insights,
        reports,
        monitoring_jobs,
        competitor_pages,
        competitors,
        global_change_timeline,
        global_snapshots,
        global_domain_pages,
        global_domains,
        audit_logs,
        platform_settings,
        billing_transactions,
        user_notification_settings,
        users,
        organizations
      CASCADE;
    `);
    console.log("✅ All tables truncated cleanly.");

    console.log("\n🌱 Seeding pristine administrator baseline...");
    const defaultPasswordHash = await hashPassword("Admin123!");

    // 1. Organization
    await sql`
      INSERT INTO organizations (id, name, tier, status, onboarding_completed, created_at, updated_at)
      VALUES ('default-org', 'Personal Workspace', 'pro', 'active', true, NOW(), NOW())
      ON CONFLICT (id) DO NOTHING;
    `;
    console.log("   🏢 Organization seeded: 'default-org' (Personal Workspace)");

    // 2. Admin Users
    await sql`
      INSERT INTO users (id, org_id, email, name, password_hash, email_verified, role, status, created_at)
      VALUES 
        (
          'user-superadmin-deepakmardi22',
          'default-org',
          'deepakmardi22@gmail.com',
          'Deepak Mardi (Superadmin)',
          ${defaultPasswordHash},
          true,
          'admin',
          'active',
          NOW()
        ),
        (
          'user-1',
          'default-org',
          'deepak@iamdeepakmardi.xyz',
          'Deepak Mardi',
          ${defaultPasswordHash},
          true,
          'admin',
          'active',
          NOW()
        )
      ON CONFLICT (id) DO NOTHING;
    `;
    console.log("   👤 Admin users seeded:");
    console.log("      - deepakmardi22@gmail.com (Superadmin, password: Admin123!)");
    console.log("      - deepak@iamdeepakmardi.xyz (Admin, password: Admin123!)");

    // 3. User Notification Preferences
    await sql`
      INSERT INTO user_notification_settings (user_id, high_impact_email, weekly_digest_email, competitor_added_email, updated_at)
      VALUES 
        ('user-superadmin-deepakmardi22', true, true, false, NOW()),
        ('user-1', true, true, false, NOW())
      ON CONFLICT (user_id) DO NOTHING;
    `;
    console.log("   🔔 Notification preferences configured.");

    console.log("\n=========================================");
    console.log("3. AUDITING FINAL TABLE ROW COUNTS");
    console.log("=========================================");

    for (const table of tables) {
      const [{ count }] = await sql`SELECT count(*) FROM ${sql(table)}`;
      console.log(`   - ${table.padEnd(28)}: ${count} row(s)`);
    }

    await sql.end();
  } catch (err) {
    console.error("❌ Database reset error:", err);
    await sql.end();
    process.exit(1);
  }
}

async function main() {
  console.log("🚀 Starting Full Environment Reset (Database & Storage)...");
  await purgeSupabaseStorage();
  await resetPostgresDatabase();
  console.log("\n🎉 Full database and storage reset completed successfully!");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
