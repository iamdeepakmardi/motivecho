import { createClient } from "@supabase/supabase-js";
import { Env, CrawlJobMessage } from "./types";
import { executeCrawl } from "./crawler";

const crawlerWorker = {
  /**
   * Cloudflare Cron Trigger (Runs periodically according to wrangler.toml)
   */
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    console.log(`[Cron Trigger] Starting scheduled crawl run at ${new Date(event.scheduledTime).toISOString()}`);
    
    // In live deployment, query database or backend API for due pages:
    // const pagesDue = await fetch(`${env.API_BASE_URL}/api/internal/crawler/due-pages`, { headers: ... });
    // For each page: env.CRAWL_QUEUE.send({ ... });
  },

  /**
   * Cloudflare Queue Consumer for Crawl Jobs & Diff Processing
   */
  async queue(batch: MessageBatch<any>, env: Env, ctx: ExecutionContext): Promise<void> {
    console.log(`[Queue Consumer] Processing batch of ${batch.messages.length} messages on queue ${batch.queue}`);

    if (batch.queue === "crawl-jobs-queue") {
      let supabase: ReturnType<typeof createClient> | null = null;
      if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
        supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
      }
      const bucketName = env.SUPABASE_STORAGE_BUCKET || "competitor-snapshots";

      for (const message of batch.messages) {
        const job = message.body as CrawlJobMessage;
        try {
          console.log(`[Crawl Job] Crawling ${job.competitorName} - ${job.url}`);
          const result = await executeCrawl(job, env);

          // If hash hasn't changed, acknowledge and skip heavy AI processing
          if (job.previousHash && job.previousHash === result.sha256Hash) {
            console.log(`[Crawl Job] No content change detected for ${job.url}`);
            message.ack();
            continue;
          }

          // Save snapshot to Supabase Storage
          const timestamp = Date.now();
          const snapshotKey = `snapshots/${job.competitorId}/${job.pageId}/${timestamp}.html`;

          if (supabase) {
            await supabase.storage.from(bucketName).upload(snapshotKey, result.rawHtml, {
              contentType: "text/html",
              upsert: true,
            });

            if (result.screenshotBuffer) {
              const screenshotKey = `screenshots/${job.competitorId}/${job.pageId}/${timestamp}.webp`;
              await supabase.storage.from(bucketName).upload(screenshotKey, result.screenshotBuffer, {
                contentType: "image/webp",
                upsert: true,
              });
            }
          }

          // Forward to Diff & AI processing queue
          if (env.DIFF_QUEUE) {
            await env.DIFF_QUEUE.send({
              competitorId: job.competitorId,
              competitorName: job.competitorName,
              domain: job.domain,
              pageId: job.pageId,
              url: job.url,
              pageType: job.pageType,
              currentSnapshotKey: snapshotKey,
              currentHash: result.sha256Hash,
            });
          }

          message.ack();
        } catch (error) {
          console.error(`[Crawl Job Error] Failed to crawl ${job.url}:`, error);
          message.retry();
        }
      }
    }
  },

  /**
   * HTTP API Handler for manual crawl triggers & health checks
   */
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return new Response(JSON.stringify({ status: "ok", service: "competitor-radar-crawler" }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    if (url.pathname === "/api/crawl/trigger" && request.method === "POST") {
      const payload = await request.json() as CrawlJobMessage;
      
      if (env.CRAWL_QUEUE) {
        await env.CRAWL_QUEUE.send(payload);
        return new Response(JSON.stringify({ success: true, message: "Crawl job enqueued." }), {
          headers: { "Content-Type": "application/json" },
        });
      }

      // Execute directly if queue binding not present
      const result = await executeCrawl(payload, env);
      return new Response(JSON.stringify({ success: true, result }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response("Not Found", { status: 404 });
  },
};

export default crawlerWorker;
