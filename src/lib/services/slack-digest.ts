export interface SlackGtmDigestPayload {
  projectName: string;
  title: string;
  category: string;
  slackGtmSummary: string;
  publicUrl?: string;
}

/**
 * Posts a formatted internal GTM digest to a customer's Slack #product-updates webhook.
 */
export async function sendSlackGtmDigest(
  webhookUrl: string,
  payload: SlackGtmDigestPayload,
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: `🚀 *${payload.projectName} — New ${payload.category.toUpperCase()}: ${payload.title}*`,
      blocks: [
        {
          type: "header",
          text: {
            type: "plain_text",
            text: `🚀 ${payload.title}`,
          },
        },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: payload.slackGtmSummary,
          },
        },
        ...(payload.publicUrl
          ? [
              {
                type: "context",
                elements: [
                  {
                    type: "mrkdwn",
                    text: `<${payload.publicUrl}|View public changelog>`,
                  },
                ],
              },
            ]
          : []),
      ],
    }),
  });

  if (!res.ok) {
    return { ok: false, error: `Slack webhook returned ${res.status}` };
  }
  return { ok: true };
}
