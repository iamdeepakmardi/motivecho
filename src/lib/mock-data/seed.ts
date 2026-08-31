import { Competitor, Change, Insight, Alert, Report, MonitoringJob } from "./types";
import { addDays, subDays, subHours, format } from "date-fns";

const now = new Date();
const _d = (daysAgo: number) => subDays(now, daysAgo).toISOString();
const _h = (hoursAgo: number) => subHours(now, hoursAgo).toISOString();

export const mockCompetitors: Competitor[] = [
  {
    id: "comp-1",
    name: "Linear",
    domain: "linear.app",
    industry: "Project Management",
    monitoringFrequency: "hourly",
    status: "active",
    riskScore: 78,
    changesCount: 8,
    highImpactChangesCount: 2,
    lastChangeAt: _h(2),
    currentHeadline: "A better way to build products",
    currentPositioning: "Premium, opinionated issue tracking for high-performing teams",
    currentPricingSummary: "Free tier, $8/mo Standard, $14/mo Plus",
    featureCategories: ["Issue Tracking", "Roadmaps", "Cycles", "Integrations"],
  },
  {
    id: "comp-2",
    name: "Notion",
    domain: "notion.so",
    industry: "Workspace / Wiki",
    monitoringFrequency: "daily",
    status: "active",
    riskScore: 65,
    changesCount: 15,
    highImpactChangesCount: 3,
    lastChangeAt: _d(1),
    currentHeadline: "Your connected workspace for wiki, docs & projects",
    currentPositioning: "All-in-one flexible workspace tool with strong AI capabilities",
    currentPricingSummary: "Free tier, $8/mo Plus, $15/mo Business",
    featureCategories: ["Docs", "Wikis", "Databases", "AI"],
  },
  {
    id: "comp-3",
    name: "HubSpot",
    domain: "hubspot.com",
    industry: "CRM / Marketing",
    monitoringFrequency: "weekly",
    status: "active",
    riskScore: 42,
    changesCount: 22,
    highImpactChangesCount: 1,
    lastChangeAt: _d(4),
    currentHeadline: "Grow better with HubSpot",
    currentPositioning: "Inbound marketing, sales, and service software suite",
    currentPricingSummary: "Free tools, Starter $20/mo, Pro $800/mo",
    featureCategories: ["Marketing Hub", "Sales Hub", "Service Hub", "CMS"],
  },
  {
    id: "comp-4",
    name: "Intercom",
    domain: "intercom.com",
    industry: "Customer Service",
    monitoringFrequency: "daily",
    status: "active",
    riskScore: 81,
    changesCount: 12,
    highImpactChangesCount: 4,
    lastChangeAt: _h(5),
    currentHeadline: "The only AI customer service solution you need",
    currentPositioning: "AI-first customer service and chatbot platform",
    currentPricingSummary: "$39/seat/mo Essential, $99/seat/mo Advanced",
    featureCategories: ["Fin AI", "Help Desk", "Proactive Support"],
  },
  {
    id: "comp-5",
    name: "Stripe",
    domain: "stripe.com",
    industry: "Payments",
    monitoringFrequency: "daily",
    status: "active",
    riskScore: 30,
    changesCount: 5,
    highImpactChangesCount: 0,
    lastChangeAt: _d(10),
    currentHeadline: "Financial infrastructure for the internet",
    currentPositioning: "Developer-first payment processing and revenue platform",
    currentPricingSummary: "2.9% + 30¢ per successful card charge",
    featureCategories: ["Payments", "Billing", "Connect", "Issuing"],
  },
  {
    id: "comp-6",
    name: "Asana",
    domain: "asana.com",
    industry: "Project Management",
    monitoringFrequency: "weekly",
    status: "paused",
    riskScore: 25,
    changesCount: 3,
    highImpactChangesCount: 0,
    lastChangeAt: _d(15),
    currentHeadline: "The best platform for cross-functional work",
    currentPositioning: "Enterprise-ready work management",
    currentPricingSummary: "Free tier, $10.99/mo Premium, $24.99/mo Business",
    featureCategories: ["Projects", "Portfolios", "Goals", "Workflows"],
  },
  {
    id: "comp-7",
    name: "Salesforce",
    domain: "salesforce.com",
    industry: "CRM",
    monitoringFrequency: "weekly",
    status: "active",
    riskScore: 55,
    changesCount: 18,
    highImpactChangesCount: 2,
    lastChangeAt: _d(3),
    currentHeadline: "The customer company",
    currentPositioning: "Enterprise CRM and business suite",
    currentPricingSummary: "$25/mo Starter, $80/mo Pro, $150/mo Enterprise",
    featureCategories: ["Sales", "Service", "Marketing", "Commerce"],
  },
  {
    id: "comp-8",
    name: "Pipedrive",
    domain: "pipedrive.com",
    industry: "CRM",
    monitoringFrequency: "daily",
    status: "active",
    riskScore: 60,
    changesCount: 9,
    highImpactChangesCount: 1,
    lastChangeAt: _d(2),
    currentHeadline: "The first CRM designed by salespeople, for salespeople",
    currentPositioning: "Pipeline-focused sales CRM for SMBs",
    currentPricingSummary: "$14/mo Essential, $29/mo Advanced, $49/mo Pro",
    featureCategories: ["Pipelines", "Email Integration", "Lead Generation"],
  },
  {
    id: "comp-9",
    name: "Figma",
    domain: "figma.com",
    industry: "Design",
    monitoringFrequency: "hourly",
    status: "active",
    riskScore: 92,
    changesCount: 25,
    highImpactChangesCount: 5,
    lastChangeAt: _h(1),
    currentHeadline: "How you design, align, and build matters",
    currentPositioning: "Collaborative interface design and prototyping tool",
    currentPricingSummary: "Free tier, $12/mo Professional, $45/mo Organization",
    featureCategories: ["Design", "Prototyping", "Dev Mode", "FigJam"],
  },
  {
    id: "comp-10",
    name: "Vercel",
    domain: "vercel.com",
    industry: "Cloud Hosting",
    monitoringFrequency: "daily",
    status: "error",
    riskScore: 48,
    changesCount: 11,
    highImpactChangesCount: 1,
    lastChangeAt: _d(5),
    currentHeadline: "Develop. Preview. Ship.",
    currentPositioning: "Frontend cloud and Next.js creators",
    currentPricingSummary: "Hobby free, $20/mo Pro",
    featureCategories: ["Hosting", "Analytics", "Storage", "Next.js"],
  },
];

export const mockChanges: Change[] = [];

// Generate 55 changes programmatically across the 10 competitors
const changeTypes = ["pricing", "product", "messaging", "content", "homepage", "landing-page"] as const;
const impacts = ["low", "medium", "high"] as const;

for (let i = 1; i <= 55; i++) {
  const competitor = mockCompetitors[i % 10];
  const type = changeTypes[i % 6];
  const impact = i % 8 === 0 ? "high" : i % 3 === 0 ? "medium" : "low";
  
  mockChanges.push({
    id: `change-${i}`,
    competitorId: competitor.id,
    type,
    title: `${type.charAt(0).toUpperCase() + type.slice(1)} Update on ${competitor.name}`,
    before: `Previous ${type} configuration or copy that emphasized standard features.`,
    after: `New ${type} configuration or copy that emphasizes AI and enterprise scale.`,
    aiExplanation: `They have updated their ${type} page to focus heavily on new AI features. This suggests a strategic shift towards automation.`,
    whyItMatters: `This indicates they are trying to move upmarket and justify higher price points using AI as the primary wedge.`,
    competitiveImplication: `You may face objections from prospects comparing your manual workflows against their new automated ones.`,
    recommendedAction: `Highlight your platform's reliability and data privacy, which are often weak points for new AI features.`,
    impact,
    detectedAt: _h(i * 14),
    sourceUrl: `https://${competitor.domain}/${type}`,
    reviewed: i % 4 === 0,
  });
}

// Add some specific high-impact changes for variety
mockChanges.push({
  id: "change-high-1",
  competitorId: "comp-1", // Linear
  type: "pricing",
  title: "Linear Increases Plus Tier Pricing by 20%",
  before: "Plus plan: $14/user/mo",
  after: "Plus plan: $18/user/mo",
  aiExplanation: "Linear has silently increased their Plus tier pricing from $14 to $18 per user per month, citing new AI capabilities.",
  whyItMatters: "This is a significant price hike that might frustrate their SMB customers.",
  competitiveImplication: "Creates an opening to poach price-sensitive customers currently on their Plus tier.",
  recommendedAction: "Launch a competitive displacement campaign targeting Linear users with a price-lock guarantee.",
  impact: "high",
  detectedAt: _h(3),
  sourceUrl: "https://linear.app/pricing",
  reviewed: false,
});

export const mockAlerts: Alert[] = mockChanges
  .filter(c => c.impact === "high" || c.impact === "medium")
  .slice(0, 20)
  .map((c, idx) => ({
    id: `alert-${idx}`,
    changeId: c.id,
    competitorId: c.competitorId,
    title: c.title,
    impact: c.impact,
    read: idx > 5,
    dismissed: idx > 15,
    createdAt: c.detectedAt,
  }));

export const mockInsights: Insight[] = [
  {
    id: "insight-1",
    category: "market",
    title: "Industry-wide shift towards 'AI-first' positioning",
    summary: "Over the last 30 days, 60% of monitored competitors have added 'AI' to their H1 or H2 on the homepage.",
    whatThisMeans: "AI is no longer a differentiator, it's becoming table stakes.",
    recommendedAction: "Focus marketing on the specific outcomes your AI drives, rather than just the presence of AI features.",
    confidence: 92,
    relatedCompetitorIds: ["comp-2", "comp-4", "comp-9"],
    createdAt: _d(2),
  },
  {
    id: "insight-2",
    category: "pricing",
    title: "Hidden price increases via feature gating",
    summary: "Competitors are maintaining entry price points but moving core features to higher tiers.",
    whatThisMeans: "The effective price for standard usage is rising across the board.",
    recommendedAction: "Emphasize 'no hidden fees' and 'all-inclusive' in your pricing page copy.",
    confidence: 85,
    relatedCompetitorIds: ["comp-1", "comp-6", "comp-8"],
    createdAt: _d(5),
  }
];

export const mockReports: Report[] = [
  {
    id: "report-1",
    title: "August 2026 Competitive Landscape Report",
    period: "monthly",
    dateRangeLabel: "Aug 1 - Aug 31, 2026",
    competitorsCount: 10,
    changesCount: 142,
    highImpactCount: 12,
    executiveSummary: "August saw significant pricing volatility, particularly in the project management space. Several competitors have introduced usage-based pricing for AI features.",
    sections: {
      biggestChanges: ["Linear price hike", "Notion new AI tier", "Figma Dev Mode GA"],
      pricingMovement: "Upward trend on mid-tiers. AI add-ons standardizing at $10-20/mo.",
      productMovement: "Heavy focus on workflow automation and third-party integrations.",
      positioningTrends: "Moving away from 'tool for X' towards 'workspace for Y'.",
      winners: ["Notion", "Figma"],
      threats: ["Linear's enterprise push", "Intercom's aggressive AI rollout"],
      recommendedActions: ["Review your pricing strategy", "Double down on data privacy messaging"],
    },
    createdAt: _d(1),
  },
];

export const mockMonitoringJobs: MonitoringJob[] = mockCompetitors.map((c) => ({
  id: `job-${c.id}`,
  competitorId: c.id,
  pagesMonitored: Math.floor(Math.random() * 50) + 5,
  lastScanAt: _h(Math.floor(Math.random() * 12)),
  nextScanAt: _h(-Math.floor(Math.random() * 12)),
  status: c.status,
}));
