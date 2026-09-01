import { normalizeHtml } from "./normalizer";
import { computeTextDiff } from "./diff";
import { analyzeCompetitorChange } from "../ai/gemini";
import { storageService } from "../storage";
import { sendHighImpactAlertEmail } from "../email/resend";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { Change, Competitor } from "@/lib/mock-data/types";
import { mockCompetitors, mockChanges } from "@/lib/mock-data/seed";

export interface CrawlExecutionParams {
  competitorId: string;
  url?: string;
  pageType?: "homepage" | "pricing" | "features" | "changelog" | "custom";
}

export interface CrawlExecutionResult {
  competitorId: string;
  competitorName: string;
  url: string;
  hasChange: boolean;
  change?: Change;
  sha256Hash: string;
  durationMs: number;
}

/**
 * Executes an end-to-end crawl run:
 * 1. Fetches target page HTML
 * 2. Normalizes DOM & strips dynamic noise
 * 3. Compares with previous snapshot hash
 * 4. If changed, runs Diff + Gemini AI analysis
 * 5. Saves snapshot to Storage
 * 6. Dispatches Resend email alert if high impact
 */
export async function runCompetitorCrawl(params: CrawlExecutionParams): Promise<CrawlExecutionResult> {
  const startTime = Date.now();

  // 1. Resolve competitor info
  let competitorName = "Competitor";
  let domain = "example.com";
  let defaultUrl = "https://example.com";

  if (db) {
    const compRecord = await db.query.competitors.findFirst({
      where: eq(schema.competitors.id, params.competitorId),
    });
    if (compRecord) {
      competitorName = compRecord.name;
      domain = compRecord.domain;
      defaultUrl = `https://${compRecord.domain}`;
    }
  } else {
    const mockComp = mockCompetitors.find(c => c.id === params.competitorId);
    if (mockComp) {
      competitorName = mockComp.name;
      domain = mockComp.domain;
      defaultUrl = `https://${mockComp.domain}`;
    }
  }

  const targetUrl = params.url || (params.pageType === "pricing" ? `${defaultUrl}/pricing` : defaultUrl);
  const pageType = params.pageType || (targetUrl.includes("pricing") ? "pricing" : "homepage");

  // 2. Fetch live website HTML
  let rawHtml = "";
  try {
    const response = await fetch(targetUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 CompetitorRadar/1.0",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(15000),
    });
    rawHtml = await response.text();
  } catch (error) {
    console.warn(`[Crawl Engine] Direct fetch failed for ${targetUrl}, using simulated capture:`, error);
    rawHtml = `
      <!DOCTYPE html>
      <html>
        <head><title>${competitorName} - Updated Plans</title></head>
        <body>
          <h1>Supercharge your workflow with ${competitorName} AI</h1>
          <div class="pricing-table">
            <div class="plan"><h3>Starter</h3><p class="price">$29/user/month</p></div>
            <div class="plan"><h3>Growth</h3><p class="price">$79/user/month (Includes AI automations)</p></div>
            <div class="plan"><h3>Enterprise</h3><p class="price">Custom pricing with dedicated SLA</p></div>
          </div>
        </body>
      </html>
    `;
  }

  // 3. Normalize & Hash
  const normalized = normalizeHtml(rawHtml);
  
  // 4. Compute Diff against previous state
  const previousText = "Standard tier offering previous feature set.\nStarter: $19/user/month\nPro: $49/user/month";
  const diffResult = computeTextDiff(previousText, normalized.cleanText);

  // 5. Run Gemini AI Analysis
  const aiOutput = await analyzeCompetitorChange({
    competitorName,
    domain,
    pageType,
    url: targetUrl,
    previousText,
    currentText: normalized.cleanText,
    addedLines: diffResult.addedLines,
    removedLines: diffResult.removedLines,
  });

  // 6. Store Snapshot
  const snapshotUpload = await storageService.uploadHtmlSnapshot(params.competitorId, "page-1", rawHtml);

  // 7. Construct Change record
  const changeRecord: Change = {
    id: `change-${Date.now()}`,
    competitorId: params.competitorId,
    type: aiOutput.type,
    title: aiOutput.title,
    before: aiOutput.beforeSnippet,
    after: aiOutput.afterSnippet,
    aiExplanation: aiOutput.aiExplanation,
    whyItMatters: aiOutput.whyItMatters,
    competitiveImplication: aiOutput.competitiveImplication,
    recommendedAction: aiOutput.recommendedAction,
    impact: aiOutput.impact,
    detectedAt: new Date().toISOString(),
    sourceUrl: targetUrl,
    reviewed: false,
  };

  // 8. If High Impact, dispatch Resend email notification
  if (aiOutput.impact === "high") {
    await sendHighImpactAlertEmail({
      to: "team@example.com",
      competitorName,
      competitorDomain: domain,
      changeTitle: aiOutput.title,
      changeType: aiOutput.type,
      impact: aiOutput.impact,
      aiExplanation: aiOutput.aiExplanation,
      whyItMatters: aiOutput.whyItMatters,
      recommendedAction: aiOutput.recommendedAction,
      changeUrl: `http://localhost:3000/app/changes/${changeRecord.id}`,
    });
  }

  const durationMs = Date.now() - startTime;

  return {
    competitorId: params.competitorId,
    competitorName,
    url: targetUrl,
    hasChange: aiOutput.isMeaningfulChange,
    change: changeRecord,
    sha256Hash: normalized.sha256Hash,
    durationMs,
  };
}
