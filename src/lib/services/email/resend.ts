import { Resend } from "resend";

export interface HighImpactAlertEmailParams {
  to: string;
  competitorName: string;
  competitorDomain: string;
  changeTitle: string;
  changeType: string;
  impact: string;
  aiExplanation: string;
  whyItMatters: string;
  recommendedAction: string;
  changeUrl: string;
}

export interface WeeklyDigestEmailParams {
  to: string;
  periodLabel: string;
  competitorsCount: number;
  changesCount: number;
  highImpactCount: number;
  executiveSummary: string;
  topChanges: Array<{ title: string; competitorName: string; impact: string }>;
  reportUrl: string;
}

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (
    !apiKey ||
    apiKey.startsWith("re_123456") ||
    apiKey.includes("your-resend") ||
    apiKey.length < 20
  ) {
    return null;
  }
  try {
    return new Resend(apiKey);
  } catch (err) {
    console.warn("Could not instantiate Resend client:", err);
    return null;
  }
}

export async function sendHighImpactAlertEmail(
  params: HighImpactAlertEmailParams,
) {
  const resend = getResendClient();
  const fromEmail =
    process.env.RESEND_FROM_EMAIL || "Competitor Radar <onboarding@resend.dev>";

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #09090b; color: #f4f4f5; margin: 0; padding: 40px 20px; }
          .container { max-width: 600px; margin: 0 auto; background-color: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 32px; }
          .badge { display: inline-block; background-color: #ef4444; color: #ffffff; padding: 4px 10px; border-radius: 9999px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
          h1 { font-size: 22px; margin: 16px 0 8px 0; color: #fafafa; }
          .meta { font-size: 14px; color: #a1a1aa; margin-bottom: 24px; }
          .section { margin: 20px 0; padding: 16px; background-color: #27272a; border-radius: 8px; }
          .section-title { font-size: 13px; font-weight: 700; color: #60a5fa; text-transform: uppercase; margin-bottom: 6px; }
          .section-text { font-size: 14px; line-height: 1.6; color: #e4e4e7; margin: 0; }
          .btn { display: inline-block; background-color: #3b82f6; color: #ffffff; font-weight: 600; text-decoration: none; padding: 12px 24px; border-radius: 8px; margin-top: 24px; text-align: center; }
          .footer { font-size: 12px; color: #71717a; text-align: center; margin-top: 32px; }
        </style>
      </head>
      <body>
        <div class="container">
          <span class="badge">High Impact Alert</span>
          <h1>${params.changeTitle}</h1>
          <div class="meta">${params.competitorName} (${params.competitorDomain}) • ${params.changeType.toUpperCase()}</div>
          
          <div class="section">
            <div class="section-title">What Changed (AI Analysis)</div>
            <p class="section-text">${params.aiExplanation}</p>
          </div>

          <div class="section">
            <div class="section-title">Why It Matters</div>
            <p class="section-text">${params.whyItMatters}</p>
          </div>

          <div class="section" style="border-left: 4px solid #10b981;">
            <div class="section-title" style="color: #34d399;">Recommended Counter-Action</div>
            <p class="section-text">${params.recommendedAction}</p>
          </div>

          <a href="${params.changeUrl}" class="btn">Inspect Full Diff & Battlecard</a>

          <div class="footer">
            Sent by Competitor Radar Intelligence Engine • Manage notifications in your Settings.
          </div>
        </div>
      </body>
    </html>
  `;

  if (!resend) {
    console.log(
      `[Email Simulation] To: ${params.to} | Subject: [High Impact] ${params.competitorName}: ${params.changeTitle}`,
    );
    return { success: true, simulated: true };
  }

  try {
    const result = await resend.emails.send({
      from: fromEmail,
      to: params.to,
      subject: `🚨 [High Impact] ${params.competitorName}: ${params.changeTitle}`,
      html,
    });
    return { success: true, data: result };
  } catch (error) {
    console.error("Resend alert email error:", error);
    return { success: false, error };
  }
}

export async function sendWeeklyDigestEmail(params: WeeklyDigestEmailParams) {
  const resend = getResendClient();
  const fromEmail =
    process.env.RESEND_FROM_EMAIL || "Competitor Radar <reports@resend.dev>";

  const changesListHtml = params.topChanges
    .map(
      (c) => `
    <li style="margin-bottom: 10px; font-size: 14px; color: #e4e4e7;">
      <strong style="color: #fafafa;">${c.competitorName}:</strong> ${c.title} 
      <span style="font-size: 11px; padding: 2px 6px; border-radius: 4px; background: #3f3f46; color: #d4d4d8;">${c.impact}</span>
    </li>
  `,
    )
    .join("");

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #09090b; color: #f4f4f5; margin: 0; padding: 40px 20px; }
          .container { max-width: 600px; margin: 0 auto; background-color: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 32px; }
          .stats { display: flex; justify-content: space-between; margin: 24px 0; padding: 16px; background-color: #27272a; border-radius: 8px; text-align: center; }
          .stat-item { flex: 1; }
          .stat-num { font-size: 24px; font-weight: bold; color: #fafafa; }
          .stat-label { font-size: 11px; color: #a1a1aa; text-transform: uppercase; }
          .btn { display: block; background-color: #3b82f6; color: #ffffff; font-weight: 600; text-decoration: none; padding: 12px 24px; border-radius: 8px; margin-top: 24px; text-align: center; }
        </style>
      </head>
      <body>
        <div class="container">
          <h1 style="font-size: 22px; color: #fafafa; margin: 0;">Weekly Competitive Digest</h1>
          <p style="color: #a1a1aa; font-size: 14px; margin-top: 4px;">Reporting Period: ${params.periodLabel}</p>
          
          <div style="background-color: #27272a; padding: 16px; border-radius: 8px; margin: 20px 0;">
            <p style="font-size: 14px; line-height: 1.6; color: #e4e4e7; margin: 0;">
              ${params.executiveSummary}
            </p>
          </div>

          <h3 style="font-size: 15px; color: #fafafa; margin-top: 24px; text-transform: uppercase; font-weight: 600;">Key Movements This Week</h3>
          <ul style="padding-left: 20px; margin: 12px 0;">
            ${changesListHtml}
          </ul>

          <a href="${params.reportUrl}" class="btn">Read Full Executive Report</a>
        </div>
      </body>
    </html>
  `;

  if (!resend) {
    console.log(
      `[Email Simulation] To: ${params.to} | Subject: Weekly Competitive Digest — ${params.periodLabel}`,
    );
    return { success: true, simulated: true };
  }

  try {
    const result = await resend.emails.send({
      from: fromEmail,
      to: params.to,
      subject: `📊 Weekly Competitive Digest — ${params.periodLabel}`,
      html,
    });
    return { success: true, data: result };
  } catch (error) {
    console.error("Resend weekly digest email error:", error);
    return { success: false, error };
  }
}
