/**
 * Real-time Webhook Dispatcher for Slack and Discord alerts.
 * Dispatches rich structured cards when high-impact changes are detected.
 */

export interface WebhookChangePayload {
  competitorName: string;
  domain: string;
  changeTitle: string;
  changeType: string;
  impact: string;
  aiExplanation: string;
  whyItMatters: string;
  recommendedAction: string;
  changeUrl: string;
}

/**
 * Dispatches notification to a Discord Webhook
 */
export async function sendDiscordWebhook(
  webhookUrl: string,
  payload: WebhookChangePayload,
): Promise<boolean> {
  if (!webhookUrl || !webhookUrl.startsWith("https://discord.com/api/webhooks/")) {
    return false;
  }

  const embed = {
    title: `🚨 [${payload.impact.toUpperCase()}] ${payload.competitorName}: ${payload.changeTitle}`,
    url: payload.changeUrl,
    color: payload.impact === "high" ? 0xef4444 : 0x6366f1, // Red or Indigo
    description: payload.aiExplanation,
    fields: [
      {
        name: "Competitor",
        value: `${payload.competitorName} (\`${payload.domain}\`)`,
        inline: true,
      },
      {
        name: "Category",
        value: payload.changeType.toUpperCase(),
        inline: true,
      },
      {
        name: "Why It Matters",
        value: payload.whyItMatters,
      },
      {
        name: "Recommended Counter-Action",
        value: payload.recommendedAction,
      },
    ],
    footer: {
      text: "Competitor Radar Intelligence Engine",
    },
    timestamp: new Date().toISOString(),
  };

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Competitor Radar",
        embeds: [embed],
      }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch (err) {
    console.warn("[Webhook Dispatcher] Discord dispatch error:", err);
    return false;
  }
}

/**
 * Dispatches notification to a Slack Incoming Webhook
 */
export async function sendSlackWebhook(
  webhookUrl: string,
  payload: WebhookChangePayload,
): Promise<boolean> {
  if (!webhookUrl || !webhookUrl.startsWith("https://hooks.slack.com/")) {
    return false;
  }

  const slackMessage = {
    text: `*🚨 High Impact Change Detected:* ${payload.competitorName} — ${payload.changeTitle}`,
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: `🚨 ${payload.competitorName}: ${payload.changeTitle}`,
          emoji: true,
        },
      },
      {
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: `*Domain:* ${payload.domain}`,
          },
          {
            type: "mrkdwn",
            text: `*Type:* ${payload.changeType.toUpperCase()}`,
          },
        ],
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*What Changed:*\n${payload.aiExplanation}`,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Strategic Implication:*\n${payload.whyItMatters}`,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Recommended Action:*\n${payload.recommendedAction}`,
        },
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: {
              type: "plain_text",
              text: "Inspect Full Visual Diff",
            },
            url: payload.changeUrl,
            style: "primary",
          },
        ],
      },
    ],
  };

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(slackMessage),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch (err) {
    console.warn("[Webhook Dispatcher] Slack dispatch error:", err);
    return false;
  }
}
