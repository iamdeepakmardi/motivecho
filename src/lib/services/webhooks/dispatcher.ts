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
  threatScore?: number;
  motiveDecoded?: string;
  salesCounterScript?: string;
  counterMove?: string;
  aiExplanation: string;
  whyItMatters: string;
  recommendedAction: string;
  changeUrl: string;
  battlecardUrl?: string;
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

  const threatLabel = payload.threatScore ? `[THREAT SCORE: ${payload.threatScore}/100]` : `[${payload.impact.toUpperCase()}]`;

  const embed = {
    title: `🚨 ${threatLabel} ${payload.competitorName}: ${payload.changeTitle}`,
    url: payload.battlecardUrl || payload.changeUrl,
    color: (payload.threatScore && payload.threatScore > 75) || payload.impact === "high" ? 0xef4444 : 0x6366f1, // Red or Indigo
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
      {
        name: "Why It Matters",
        value: payload.whyItMatters,
      },
      {
        name: "Recommended Counter-Action",
        value: payload.counterMove || payload.recommendedAction,
      },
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
        username: "Motivecho Motive Radar",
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
          text: `*Competitor:*\n<https://${payload.domain}|${payload.competitorName}> (\`${payload.domain}\`)`,
        },
        {
          type: "mrkdwn",
          text: `*Category Move:*\n\`${payload.changeType.toUpperCase()}\` • ${payload.impact.toUpperCase()} IMPACT`,
        },
      ],
    },
  ];

  if (payload.motiveDecoded) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*🧠 Competitor Motive Decoded:*\n>${payload.motiveDecoded}`,
      },
    });
  }

  if (payload.salesCounterScript) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*🎯 Sales AE Counter-Script & Objection Play:*\n>${payload.salesCounterScript}`,
      },
    });
  } else {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*What Changed:*\n${payload.aiExplanation}`,
      },
    });
  }

  blocks.push({
    type: "section",
    text: {
      type: "mrkdwn",
      text: `*🛡️ Recommended Counter-Move:*\n${payload.counterMove || payload.recommendedAction}`,
    },
  });

  const actionElements: any[] = [];
  if (payload.battlecardUrl) {
    actionElements.push({
      type: "button",
      text: {
        type: "plain_text",
        text: "🎯 Open Turnkey Battlecard",
        emoji: true,
      },
      url: payload.battlecardUrl,
      style: "primary",
    });
  }

  actionElements.push({
    type: "button",
    text: {
      type: "plain_text",
      text: "🔍 Inspect Full Visual Diff",
      emoji: true,
    },
    url: payload.changeUrl,
  });

  blocks.push({
    type: "actions",
    elements: actionElements,
  });

  const slackMessage = {
    text: `${scoreEmoji} *[THREAT ${score}/100]* ${payload.competitorName} — ${payload.changeTitle}`,
    blocks,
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

/**
 * Generates an HMAC-SHA256 signature for outgoing webhook requests.
 * Surgically adapted from Dub (apps/web/lib/webhook/signature.ts) using Web Crypto API.
 */
export async function createWebhookSignature(
  secret: string,
  body: unknown,
): Promise<string> {
  if (!secret) {
    throw new Error("A secret must be provided to create a webhook signature.");
  }

  const keyData = new TextEncoder().encode(secret);
  const messageData = new TextEncoder().encode(
    typeof body === "string" ? body : JSON.stringify(body),
  );

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign("HMAC", cryptoKey, messageData);
  const signatureArray = Array.from(new Uint8Array(signature));
  return signatureArray
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Dispatches a signed generic webhook event to an external endpoint (Zapier, Make, n8n, internal APIs).
 * Includes retry backoff on 5xx errors or network drops.
 */
export async function sendGenericWebhook(
  webhookUrl: string,
  secret: string | null | undefined,
  eventType: string,
  payload: WebhookChangePayload | Record<string, unknown>,
  maxRetries = 2,
): Promise<boolean> {
  if (!webhookUrl || !webhookUrl.startsWith("http")) {
    return false;
  }

  const timestamp = new Date().toISOString();
  const bodyString = JSON.stringify({
    event: eventType,
    timestamp,
    data: payload,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": "Motivecho-Webhooks/1.0",
    "X-Motivecho-Event": eventType,
    "X-Motivecho-Timestamp": timestamp,
  };

  if (secret) {
    try {
      const signature = await createWebhookSignature(secret, bodyString);
      headers["X-Motivecho-Signature"] = `sha256=${signature}`;
    } catch (sigErr) {
      console.warn("[Webhook Dispatcher] Signature calculation notice:", sigErr);
    }
  }

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers,
        body: bodyString,
        signal: AbortSignal.timeout(8000),
      });

      if (res.ok) {
        return true;
      }

      if (res.status >= 500 && attempt < maxRetries) {
        // Exponential backoff before retry
        await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
        continue;
      }

      console.warn(`[Webhook Dispatcher] Generic webhook responded with HTTP ${res.status}`);
      return false;
    } catch (err) {
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
        continue;
      }
      console.warn("[Webhook Dispatcher] Generic webhook dispatch error:", err);
      return false;
    }
  }

  return false;
}

