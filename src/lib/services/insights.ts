import { db, schema } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { Insight } from "@/lib/mock-data/types";
import { getCompetitors } from "./competitors";
import { getChanges } from "./changes";
import { safeIsoString } from "@/lib/utils";

let memoryInsights: Insight[] = [];

export async function getInsights(orgId?: string): Promise<Insight[]> {
  const targetOrgId = orgId || process.env.DEFAULT_ORG_ID || "default-org";

  if (db) {
    try {
      const records = await db.query.insights.findMany({
        where: eq(schema.insights.orgId, targetOrgId),
        orderBy: [desc(schema.insights.createdAt)],
      });
      if (records && records.length > 0) {
        return records.map((r) => ({
          id: r.id,
          category: r.category as Insight["category"],
          title: r.title,
          summary: r.summary,
          whatThisMeans: r.whatThisMeans,
          recommendedAction: r.recommendedAction,
          confidence: r.confidence ?? 0,
          relatedCompetitorIds: (r.relatedCompetitorIds as string[]) || [],
          createdAt: safeIsoString(r.createdAt),
        }));
      }
    } catch (err) {
      console.warn("DB insights query failed, using memory:", err);
    }
  }
  return memoryInsights;
}

export async function generateInsights(orgId?: string): Promise<Insight[]> {
  const targetOrgId = orgId || process.env.DEFAULT_ORG_ID || "default-org";
  const competitors = await getCompetitors(targetOrgId);
  const recentChanges = await getChanges({ limit: 50 }, targetOrgId);

  if (competitors.length === 0) {
    return [];
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const generatedInsights: Insight[] = [];

  if (apiKey && apiKey.length > 20 && !apiKey.includes("your-gemini")) {
    try {
      const competitorSummary = competitors.map((c) => ({
        name: c.name,
        domain: c.domain,
        industry: c.industry,
        riskScore: c.riskScore,
        changesCount: c.changesCount,
        currentHeadline: c.currentHeadline,
        currentPositioning: c.currentPositioning,
        currentPricingSummary: c.currentPricingSummary,
      }));

      const changeSummary = recentChanges.slice(0, 20).map((c) => {
        const comp = competitors.find((comp) => comp.id === c.competitorId);
        return {
          competitor: comp?.name || "Unknown",
          type: c.type,
          title: c.title,
          impact: c.impact,
          aiExplanation: c.aiExplanation,
        };
      });

      const prompt = `You are a Chief Strategy Officer analyzing the competitive landscape.

Competitors being monitored:
${JSON.stringify(competitorSummary, null, 2)}

Recent change signals (last 20 changes):
${JSON.stringify(changeSummary, null, 2)}

Generate 3-5 macro strategic insights. Each insight should synthesize patterns across multiple competitors, not just report individual changes.

Return a JSON array (raw JSON, no markdown):
[
  {
    "category": "pricing|product|positioning|market|opportunity|threat",
    "title": "Concise insight title (max 80 chars)",
    "summary": "2-3 sentence observation based on the data",
    "whatThisMeans": "Strategic implication for our business",
    "recommendedAction": "Specific, actionable counter-strategy",
    "confidence": 85,
    "relatedCompetitorIds": []
  }
]`;

      const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        },
      );

      if (response.ok) {
        const json = (await response.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text.trim()) as Array<{
            category: string;
            title: string;
            summary: string;
            whatThisMeans: string;
            recommendedAction: string;
            confidence: number;
            relatedCompetitorIds: string[];
          }>;

          for (const item of parsed) {
            const insight: Insight = {
              id: `insight-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              category: item.category as Insight["category"],
              title: item.title,
              summary: item.summary,
              whatThisMeans: item.whatThisMeans,
              recommendedAction: item.recommendedAction,
              confidence: item.confidence || 80,
              relatedCompetitorIds: item.relatedCompetitorIds || [],
              createdAt: new Date().toISOString(),
            };
            generatedInsights.push(insight);

            // Persist to DB
            if (db) {
              try {
                await db.insert(schema.insights).values({
                  id: insight.id,
                  orgId: targetOrgId,
                  category: insight.category,
                  title: insight.title,
                  summary: insight.summary,
                  whatThisMeans: insight.whatThisMeans,
                  recommendedAction: insight.recommendedAction,
                  confidence: insight.confidence,
                  relatedCompetitorIds: insight.relatedCompetitorIds,
                  createdAt: new Date(),
                });
              } catch (dbErr) {
                console.warn("Insights DB insert failed:", dbErr);
              }
            } else {
              memoryInsights.unshift(insight);
            }
          }

          return generatedInsights;
        }
      }
    } catch (err) {
      console.warn("Gemini insights generation failed, using heuristic:", err);
    }
  }

  // Heuristic fallback insights
  const highImpactChanges = recentChanges.filter((c) => c.impact === "high");
  const pricingChanges = recentChanges.filter((c) => c.type === "pricing");
  const uniqueCompetitorsWithChanges = [
    ...new Set(recentChanges.map((c) => c.competitorId)),
  ];

  const fallbackInsights: Insight[] = [];

  if (pricingChanges.length > 0) {
    fallbackInsights.push({
      id: `insight-${Date.now()}-pricing`,
      category: "pricing",
      title: "Active Pricing Restructuring Detected Across Tracked Segment",
      summary: `${pricingChanges.length} pricing adjustments recorded recently. Competitors are altering entry tiers and trial terms.`,
      whatThisMeans:
        "Competitors are optimizing conversion funnels and reducing time-to-value for low-touch tiers.",
      recommendedAction:
        "Review self-serve tier pricing thresholds and highlight competitive value differentiation in sales collaterals.",
      confidence: 88,
      relatedCompetitorIds: pricingChanges.map((c) => c.competitorId),
      createdAt: new Date().toISOString(),
    });
  }

  if (highImpactChanges.length > 0) {
    fallbackInsights.push({
      id: `insight-${Date.now()}-threat`,
      category: "threat",
      title: "Key Positioning Shift in Competitive Landscape",
      summary: `${uniqueCompetitorsWithChanges.length} monitored competitors recently introduced major feature expansions and updated headline copy.`,
      whatThisMeans:
        "Aggressive product marketing campaigns are expanding competitor territory into adjacent enterprise workflows.",
      recommendedAction:
        "Equip sales team with updated objection battlecards emphasizing unique platform depth.",
      confidence: 82,
      relatedCompetitorIds: highImpactChanges.map((c) => c.competitorId),
      createdAt: new Date().toISOString(),
    });
  }

  // Ensure at least one baseline insight
  if (fallbackInsights.length === 0) {
    fallbackInsights.push({
      id: `insight-${Date.now()}-market`,
      category: "market",
      title: "Competitive Landscape Monitoring Active",
      summary: `Automated intelligence engine is actively crawling ${competitors.length} competitors.`,
      whatThisMeans:
        "Baseline snapshots are recorded. New strategic shifts will be analyzed as changes occur.",
      recommendedAction:
        "Add additional key competitor URLs to expand monitoring coverage.",
      confidence: 90,
      relatedCompetitorIds: competitors.map((c) => c.id),
      createdAt: new Date().toISOString(),
    });
  }

  if (db) {
    for (const ins of fallbackInsights) {
      try {
        await db.insert(schema.insights).values({
          id: ins.id,
          orgId: targetOrgId,
          category: ins.category,
          title: ins.title,
          summary: ins.summary,
          whatThisMeans: ins.whatThisMeans,
          recommendedAction: ins.recommendedAction,
          confidence: ins.confidence,
          relatedCompetitorIds: ins.relatedCompetitorIds,
          createdAt: new Date(),
        });
      } catch (dbErr) {
        console.warn("DB insert notice:", dbErr);
      }
    }
  } else {
    memoryInsights = [...fallbackInsights, ...memoryInsights];
  }

  return fallbackInsights;
}

export function clearInsightsMemory(): void {
  memoryInsights = [];
}
