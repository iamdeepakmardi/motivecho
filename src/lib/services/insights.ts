import { db, schema } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { Insight } from "@/lib/mock-data/types";
import { getCompetitors } from "./competitors";
import { getChanges } from "./changes";
import { safeIsoString } from "@/lib/utils";

let memoryInsights: Insight[] = [];

const DEFAULT_ORG_ID = process.env.DEFAULT_ORG_ID || "default-org";

export async function getInsights(): Promise<Insight[]> {
  if (db) {
    try {
      const records = await db.query.insights.findMany({
        where: eq(schema.insights.orgId, DEFAULT_ORG_ID),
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

export async function generateInsights(): Promise<Insight[]> {
  const competitors = await getCompetitors();
  const recentChanges = await getChanges({ limit: 50 });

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
                  orgId: DEFAULT_ORG_ID,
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
    const comp = competitors.find(
      (c) => c.id === pricingChanges[0].competitorId,
    );
    fallbackInsights.push({
      id: `insight-pricing-${Date.now()}`,
      category: "pricing",
      title: "Pricing Volatility Detected Across Monitored Competitors",
      summary: `${pricingChanges.length} pricing changes detected recently across ${new Set(pricingChanges.map((c) => c.competitorId)).size} competitor(s). ${comp?.name || "A competitor"} made the most significant update.`,
      whatThisMeans:
        "Competitors are actively testing pricing elasticity. This may indicate market pressure or a push to expand into enterprise segments.",
      recommendedAction:
        "Review your pricing page against competitors and ensure your value proposition at each tier is clearly differentiated.",
      confidence: 82,
      relatedCompetitorIds: [
        ...new Set(pricingChanges.map((c) => c.competitorId)),
      ],
      createdAt: new Date().toISOString(),
    });
  }

  if (highImpactChanges.length > 1) {
    fallbackInsights.push({
      id: `insight-threat-${Date.now()}`,
      category: "threat",
      title: "Multiple High-Impact Competitive Signals Require Attention",
      summary: `${highImpactChanges.length} high-impact changes detected across ${uniqueCompetitorsWithChanges.length} monitored competitor(s). The pace of competitive movement has increased.`,
      whatThisMeans:
        "Competitors are making significant moves across product, pricing, and messaging simultaneously — a sign of increased market competition.",
      recommendedAction:
        "Schedule a competitive strategy review with product and marketing leadership. Prioritize updating sales battlecards.",
      confidence: 78,
      relatedCompetitorIds: uniqueCompetitorsWithChanges.slice(0, 5),
      createdAt: new Date().toISOString(),
    });
  }

  if (fallbackInsights.length === 0 && competitors.length > 0) {
    fallbackInsights.push({
      id: `insight-market-${Date.now()}`,
      category: "market",
      title: `Monitoring ${competitors.length} Competitor${competitors.length > 1 ? "s" : ""} Across Your Industry`,
      summary: `Active intelligence collection is underway for ${competitors.map((c) => c.name).join(", ")}. Macro trends will surface as crawl history accumulates.`,
      whatThisMeans:
        "With ongoing monitoring, you will detect pricing shifts, product launches, and messaging pivots before they impact your pipeline.",
      recommendedAction:
        "Ensure all key competitor pages (pricing, features, homepage) are tracked. Add pages via the competitor detail hub.",
      confidence: 70,
      relatedCompetitorIds: competitors.map((c) => c.id),
      createdAt: new Date().toISOString(),
    });
  }

  for (const insight of fallbackInsights) {
    if (db) {
      try {
        await db.insert(schema.insights).values({
          id: insight.id,
          orgId: DEFAULT_ORG_ID,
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
        console.warn("Fallback insights DB insert failed:", dbErr);
      }
    } else {
      memoryInsights.unshift(insight);
    }
  }

  return fallbackInsights;
}
