/**
 * Real-time Webhook Dispatcher for Slack and Discord alerts.
 * Ported verbatim from legacy/src/lib/services/webhooks/dispatcher.ts
 */

export interface WebhookChangePayload {
  competitorName: string;
  domain: string;
  changeTitle: string;
  changeType: string;
  impact: string;
  threatScore?: number;
  motiveDecoded?: string;
  salesCounterScript?: string;
  counterMove?: string;
  aiExplanation?: string;
  whyItMatters?: string;
  recommendedAction?: string;
  changeUrl: string;
}

/**
 * Dispatches notification to a Discord Webhook
 */
export async function sendDiscordWebhook(
  webhookUrl: string,
  payload: WebhookChangePayload,
): Promise<boolean> {
  if (
    !webhookUrl ||
    !webhookUrl.startsWith("https://discord.com/api/webhooks/")
  ) {
    return false;
  }

  const threatLabel = payload.threatScore
    ? `[THREAT SCORE: ${payload.threatScore}/100]`
    : `[${payload.impact.toUpperCase()}]`;

  const embed = {
    title: `🚨 ${threatLabel} ${payload.competitorName}: ${payload.changeTitle}`,
    url: payload.changeUrl,
    color:
      (payload.threatScore && payload.threatScore > 75) ||
      payload.impact === "high"
        ? 0xef4444
        : 0x6366f1,
    description: payload.aiExplanation || "New competitor change detected.",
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
      ...(payload.motiveDecoded
        ? [
            {
              name: "🧠 Motive Decoded (Why They Moved)",
              value: payload.motiveDecoded,
            },
          ]
        : []),
      ...(payload.salesCounterScript
        ? [
            {
              name: "🎯 Sales Counter-Script & Objection Handling",
              value: payload.salesCounterScript,
            },
          ]
        : []),
      ...(payload.whyItMatters
        ? [
            {
              name: "Why It Matters",
              value: payload.whyItMatters,
            },
          ]
        : []),
      ...(payload.counterMove || payload.recommendedAction
        ? [
            {
              name: "Recommended Counter-Action",
              value: payload.counterMove || payload.recommendedAction || "",
            },
          ]
        : []),
    ],
    footer: {
      text: "Motivecho Autonomous Motive Intelligence",
    },
    timestamp: new Date().toISOString(),
  };

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Motivecho Radar",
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

  const score = payload.threatScore ?? (payload.impact === "high" ? 85 : 60);
  const scoreEmoji = score > 75 ? "🚨" : score > 50 ? "⚡" : "ℹ️";

  const blocks: any[] = [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: `${scoreEmoji} [THREAT ${score}/100] ${payload.competitorName}: ${payload.changeTitle.slice(0, 120)}`,
        emoji: true,
      },
    },
    {
      type: "section",
      fields: [
        {
          type: "mrkdwn",
          text: `*Competitor:*\n<${payload.changeUrl}|${payload.competitorName}> (\`${payload.domain}\`)`,
        },
        {
          type: "mrkdwn",
          text: `*Category:*\n\`${payload.changeType.toUpperCase()}\``,
        },
      ],
    },
  ];

  if (payload.motiveDecoded) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*🧠 Motive Decoded:*\n>${payload.motiveDecoded}`,
      },
    });
  }

  if (payload.salesCounterScript) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*🎯 Sales Counter-Script:*\n\`\`\`${payload.salesCounterScript}\`\`\``,
      },
    });
  }

  blocks.push({
    type: "actions",
    elements: [
      {
        type: "button",
        text: {
          type: "plain_text",
          text: "Inspect Diff & Motive Analysis",
          emoji: true,
        },
        url: payload.changeUrl,
        style: "primary",
      },
    ],
  });

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blocks }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch (err) {
    console.warn("[Webhook Dispatcher] Slack dispatch error:", err);
    return false;
  }
}

/**
 * Dispatches to either Slack or Discord depending on the URL structure.
 */
export async function dispatchWebhookAlert(
  webhookUrl: string,
  payload: WebhookChangePayload,
): Promise<boolean> {
  if (webhookUrl.includes("discord.com")) {
    return sendDiscordWebhook(webhookUrl, payload);
  }
  if (webhookUrl.includes("slack.com")) {
    return sendSlackWebhook(webhookUrl, payload);
  }
  return false;
}
