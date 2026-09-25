import { Resend } from "resend";
import { createHmac } from "crypto";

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
  } catch {
    return null;
  }
}

export function getFromEmail(): string {
  const from = process.env.RESEND_FROM_EMAIL;
  if (!from) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "[Email Service] RESEND_FROM_EMAIL environment variable is missing. Production alert emails cannot be sent without an explicit verified sender address.",
      );
    }
    return "Motivecho Dev <alerts@localhost>";
  }
  return from;
}

function getAppUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com";
}

/**
 * Generates an HMAC-SHA256 unsubscribe token for one-click email preference compliance.
 */
export function generateUnsubscribeToken(email: string): string {
  const secret =
    process.env.INTERNAL_API_SECRET || "motivecho-dev-secret-key-32chars";
  const normalized = email.toLowerCase().trim();
  const signature = createHmac("sha256", secret)
    .update(normalized)
    .digest("hex");
  const encodedEmail = Buffer.from(normalized).toString("base64url");
  return `${encodedEmail}.${signature}`;
}

/**
 * Verifies an HMAC-SHA256 unsubscribe token.
 */
export function verifyUnsubscribeToken(token: string): string | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encodedEmail, signature] = parts;
    const email = Buffer.from(encodedEmail, "base64url").toString("utf8");
    const secret =
      process.env.INTERNAL_API_SECRET || "motivecho-dev-secret-key-32chars";
    const expected = createHmac("sha256", secret)
      .update(email.toLowerCase().trim())
      .digest("hex");
    if (signature === expected) {
      return email.toLowerCase().trim();
    }
    return null;
  } catch {
    return null;
  }
}

export interface HighImpactAlertEmailParams {
  to: string;
  competitorName: string;
  competitorDomain: string;
  changeTitle: string;
  changeType: string;
  impact: string;
  threatScore?: number;
  motiveDecoded?: string;
  salesCounterScript?: string;
  aiExplanation?: string;
  whyItMatters?: string;
  recommendedAction?: string;
  changeUrl: string;
}

function escapeHtml(str?: string | null): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Dispatches high-impact alert email via Resend.
 * Ported from legacy/src/lib/services/email/resend.ts
 */
export async function sendHighImpactAlertEmail(
  params: HighImpactAlertEmailParams,
) {
  const resend = getResendClient();
  const fromEmail = getFromEmail();
  const unsubscribeToken = generateUnsubscribeToken(params.to);
  const settingsUrl = `${getAppUrl()}/app/settings`;

  const safeCompetitorName = escapeHtml(params.competitorName);
  const safeChangeTitle = escapeHtml(params.changeTitle);
  const safeCompetitorDomain = escapeHtml(params.competitorDomain);
  const safeChangeType = escapeHtml(params.changeType);
  const safeMotiveDecoded = escapeHtml(params.motiveDecoded);
  const safeSalesCounterScript = escapeHtml(params.salesCounterScript);

  const impactColor =
    params.impact === "high" || (params.threatScore && params.threatScore > 75)
      ? "#ef4444"
      : "#3b82f6";

  const threatLabel = params.threatScore
    ? `Threat Score: ${params.threatScore}/100`
    : `${params.impact.toUpperCase()} IMPACT`;

  const html = `
    <!DOCTYPE html>
    <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #09090b; color: #f4f4f5; padding: 40px 20px;">
        <div style="max-width: 600px; margin: 0 auto; background: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 32px;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; border-bottom: 1px solid #27272a; padding-bottom: 16px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <div style="width: 24px; height: 24px; background: #000000; border-radius: 6px; border: 1px solid #3f3f46; display: flex; align-items: center; justify-content: center; text-align: center;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display: inline-block; vertical-align: middle;">
                  <path d="M19.07 4.93A10 10 0 0 0 6.99 3.34" />
                  <path d="M4 6h.01" />
                  <path d="M2.29 9.62A10 10 0 1 0 21.31 8.35" />
                  <path d="M16.24 7.76A6 6 0 1 0 8.23 16.67" />
                  <path d="M12 18h.01" />
                  <path d="M17.99 11.66A6 6 0 0 1 15.77 16.67" />
                  <circle cx="12" cy="12" r="2" />
                  <path d="m13.41 10.59 5.66-5.66" />
                </svg>
              </div>
              <span style="font-size: 13px; font-weight: 700; color: #fafafa; letter-spacing: 0.05em;">MOTIVECHO INTELLIGENCE RADAR</span>
            </div>
            <span style="font-size: 11px; font-weight: 700; background: ${impactColor}20; color: ${impactColor}; border: 1px solid ${impactColor}40; padding: 2px 8px; border-radius: 9999px;">
              ${threatLabel}
            </span>
          </div>

          <h1 style="font-size: 20px; color: #fafafa; margin: 0 0 12px; line-height: 1.4;">
            ${safeCompetitorName}: ${safeChangeTitle}
          </h1>

          <div style="margin-bottom: 16px; font-size: 13px; color: #a1a1aa;">
            <span>Domain: <strong style="color: #f4f4f5;">${safeCompetitorDomain}</strong></span> &bull; 
            <span>Type: <strong style="color: #f4f4f5;">${safeChangeType.toUpperCase()}</strong></span>
          </div>

          ${
            params.motiveDecoded
              ? `
          <div style="background: #2e106525; border: 1px solid #9333ea40; border-radius: 8px; padding: 16px; margin-bottom: 16px;">
            <p style="font-size: 11px; font-weight: 700; color: #c084fc; text-transform: uppercase; margin: 0 0 6px;">🧠 Motive Decoded (Why They Moved)</p>
            <p style="color: #f3e8ff; font-size: 14px; margin: 0; line-height: 1.5;">${safeMotiveDecoded}</p>
          </div>
          `
              : ""
          }

          ${
            params.salesCounterScript
              ? `
          <div style="background: #451a0325; border: 1px solid #d9770640; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
            <p style="font-size: 11px; font-weight: 700; color: #fbbf24; text-transform: uppercase; margin: 0 0 6px;">🎯 Sales Counter-Script & Talking Points</p>
            <p style="color: #fef3c7; font-size: 14px; margin: 0; line-height: 1.5;">${safeSalesCounterScript}</p>
          </div>
          `
              : ""
          }

          <a href="${params.changeUrl}" style="display: inline-block; background: #fafafa; color: #09090b; font-weight: 600; text-decoration: none; padding: 10px 20px; border-radius: 6px; font-size: 13px;">
            Inspect Diff & Full Timeline &rarr;
          </a>

          <div style="font-size: 11px; color: #71717a; text-align: center; margin-top: 32px; border-top: 1px solid #27272a; padding-top: 16px;">
            <p style="margin: 0 0 4px;">Sent by Motivecho Continuous Intelligence Engine</p>
            <a href="${settingsUrl}" style="color: #a1a1aa; text-decoration: underline;">Manage notification preferences</a>
          </div>
        </div>
      </body>
    </html>
  `;

  if (!resend) {
    if (process.env.NODE_ENV === "production") {
      console.error(
        "[Email Alert Error] RESEND_API_KEY is missing or unconfigured in production. Cannot send alert email to:",
        params.to,
      );
      return {
        success: false,
        error: new Error("RESEND_API_KEY is not configured in production"),
      };
    }
    console.log(
      `[Email Alert Simulation] To: ${params.to} | Competitor: ${params.competitorName} | Title: ${params.changeTitle}`,
    );
    return { success: true, simulated: true };
  }

  try {
    const result = await resend.emails.send({
      from: fromEmail,
      to: params.to,
      subject: `🚨 [${threatLabel}] ${params.competitorName}: ${params.changeTitle}`,
      html,
    });
    return { success: true, data: result };
  } catch (error) {
    console.error("[Email Alert] Failed to send:", error);
    return { success: false, error };
  }
}
