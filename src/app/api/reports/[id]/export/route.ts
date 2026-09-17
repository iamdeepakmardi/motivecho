import { NextRequest, NextResponse } from "next/server";
import { getReportById } from "@/lib/services/reports";
import { getServerSession } from "@/lib/auth/server";
import { format } from "date-fns";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(request);
    if (!session) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const { id } = await params;
    const report = await getReportById(id, session.user.orgId);

    if (!report) {
      return new NextResponse("Report not found", { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const formatType = searchParams.get("format") || "html";

    function escapeHtml(str: unknown): string {
      if (typeof str !== "string") return "";
      return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
    }

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(report.title)} — Motivecho Intelligence Report</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
    
    @page {
      size: A4;
      margin: 20mm 15mm 20mm 15mm;
    }
    
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.5;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 30px;
    }

    .report-container {
      max-width: 800px;
      margin: 0 auto;
    }

    .header-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 20px;
      margin-bottom: 28px;
    }

    .brand-logo {
      font-size: 18px;
      font-weight: 700;
      color: #6366f1;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .badge-period {
      background: #f1f5f9;
      color: #475569;
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    h1 {
      font-size: 26px;
      font-weight: 700;
      margin: 0 0 8px 0;
      color: #0f172a;
    }

    .date-sub {
      color: #64748b;
      font-size: 14px;
      margin-bottom: 24px;
    }

    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
      margin-bottom: 32px;
    }

    .metric-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 16px;
      text-align: center;
    }

    .metric-value {
      font-size: 28px;
      font-weight: 700;
      color: #0f172a;
    }

    .metric-value.destructive {
      color: #ef4444;
    }

    .metric-label {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      color: #64748b;
      margin-top: 4px;
      letter-spacing: 0.05em;
    }

    .section {
      margin-bottom: 28px;
      page-break-inside: avoid;
    }

    h2 {
      font-size: 17px;
      font-weight: 600;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 8px;
      margin-bottom: 12px;
      color: #0f172a;
    }

    .summary-text {
      font-size: 14px;
      color: #334155;
      line-height: 1.6;
    }

    .trends-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 14px;
    }

    .trend-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 14px;
    }

    .trend-title {
      font-size: 12px;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 6px;
    }

    .trend-desc {
      font-size: 13px;
      color: #1e293b;
      margin: 0;
      line-height: 1.5;
    }

    ul {
      margin: 0;
      padding-left: 20px;
    }

    li.list-item {
      font-size: 13px;
      color: #334155;
      margin-bottom: 8px;
      line-height: 1.5;
    }

    .action-box {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 8px;
      padding: 12px 16px;
      margin-bottom: 10px;
      display: flex;
      gap: 12px;
      align-items: flex-start;
      font-size: 13px;
      color: #166534;
      line-height: 1.5;
    }

    .action-num {
      background: #22c55e;
      color: white;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 700;
      flex-shrink: 0;
      margin-top: 2px;
    }

    .footer {
      margin-top: 40px;
      padding-top: 16px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #94a3b8;
    }

    @media print {
      body {
        padding: 0;
      }
      .no-print {
        display: none;
      }
    }
  </style>
</head>
<body>
  <div class="report-container">
    <div class="no-print" style="margin-bottom: 20px; display: flex; justify-content: flex-end; gap: 10px;">
      <button onclick="window.print()" style="background: #6366f1; color: white; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 600; cursor: pointer; font-size: 13px;">
        🖨️ Print / Save as PDF
      </button>
    </div>

    <div class="header-bar">
      <div class="brand-logo">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
        MOTIVECHO
      </div>
      <div class="badge-period">${escapeHtml(report.period)} Brief</div>
    </div>

    <h1>${escapeHtml(report.title)}</h1>
    <div class="date-sub">Reporting Window: ${escapeHtml(report.dateRangeLabel)} • Generated: ${format(new Date(report.createdAt), "MMMM d, yyyy")}</div>

    <div class="metrics-grid">
      <div class="metric-card">
        <div class="metric-value">${report.competitorsCount}</div>
        <div class="metric-label">Competitors Tracked</div>
      </div>
      <div class="metric-card">
        <div class="metric-value">${report.changesCount}</div>
        <div class="metric-label">Changes Detected</div>
      </div>
      <div class="metric-card">
        <div class="metric-value destructive">${report.highImpactCount}</div>
        <div class="metric-label">High Impact Shifts</div>
      </div>
    </div>

    <div class="section">
      <h2>Executive Summary</h2>
      <p class="summary-text">${escapeHtml(report.executiveSummary)}</p>
    </div>

    <div class="section">
      <h2>Category & Market Movements</h2>
      <div class="trends-grid">
        <div class="trend-card">
          <div class="trend-title">Pricing Dynamics</div>
          <p class="trend-desc">${escapeHtml(report.sections.pricingMovement)}</p>
        </div>
        <div class="trend-card">
          <div class="trend-title">Product Releases</div>
          <p class="trend-desc">${escapeHtml(report.sections.productMovement)}</p>
        </div>
      </div>
      <div class="trend-card" style="margin-top: 14px;">
        <div class="trend-title">Positioning & Narrative Shifts</div>
        <p class="trend-desc">${escapeHtml(report.sections.positioningTrends)}</p>
      </div>
    </div>

    <div class="section">
      <h2>Key Developments</h2>
      <ul>
        ${report.sections.biggestChanges.map((c) => `<li class="list-item">${escapeHtml(c)}</li>`).join("")}
      </ul>
    </div>

    <div class="section">
      <h2>Strategic Counter-Actions</h2>
      ${report.sections.recommendedActions
        .map(
          (action, i) => `
        <div class="action-box">
          <div class="action-num">${i + 1}</div>
          <div>${escapeHtml(action)}</div>
        </div>
      `,
        )
        .join("")}
    </div>

    <div class="footer">
      <span>Generated by Motivecho AI Intelligence Engine</span>
      <span>Confidential • Internal Distribution Only</span>
    </div>
  </div>
  <script>
    if (window.location.search.includes("autoPrint=1")) {
      window.onload = () => window.print();
    }
  </script>
</body>
</html>`;

    return new NextResponse(htmlContent, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-cache",
        ...(formatType === "download" && {
          "Content-Disposition": `attachment; filename="motivecho-${report.id}.html"`,
        }),
      },
    });
  } catch (error) {
    console.error("GET /api/reports/[id]/export error:", error);
    return new NextResponse("Failed to export report", { status: 500 });
  }
}
