import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { translatePrToChangelog } from "@/lib/ai/changelog";

export function verifyGitHubSignature(
  payload: string,
  signatureHeader: string | null,
  secret: string,
): boolean {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }
  const expected = `sha256=${crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex")}`;
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function fetchPrCommits(
  repoFullName: string,
  prNumber: number,
  accessToken?: string | null,
): Promise<string[]> {
  if (!accessToken) return [];
  try {
    const res = await fetch(
      `https://api.github.com/repos/${repoFullName}/pulls/${prNumber}/commits?per_page=30`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github+json",
        },
      },
    );
    if (!res.ok) return [];
    const commits = (await res.json()) as Array<{ commit?: { message?: string } }>;
    return commits
      .map((c) => c.commit?.message?.split("\n")[0]?.trim())
      .filter((m): m is string => Boolean(m));
  } catch {
    return [];
  }
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const secret = process.env.GITHUB_WEBHOOK_SECRET;

  if (secret) {
    const sig = request.headers.get("x-hub-signature-256");
    if (!verifyGitHubSignature(rawBody, sig, secret)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }
  }

  const event = request.headers.get("x-github-event");
  if (event !== "pull_request") {
    return NextResponse.json({ ignored: true, event });
  }

  const payload = JSON.parse(rawBody);
  const pr = payload.pull_request;
  if (payload.action !== "closed" || !pr?.merged) {
    return NextResponse.json({ ignored: true, reason: "Not a merged PR" });
  }

  const repoOwner = payload.repository?.owner?.login as string | undefined;
  const repoName = payload.repository?.name as string | undefined;
  if (!repoOwner || !repoName) {
    return NextResponse.json({ error: "Missing repository metadata" }, { status: 400 });
  }

  const integration = await prisma.integration.findFirst({
    where: { provider: "github", repoOwner, repoName },
    include: { project: true },
  });

  if (!integration) {
    return NextResponse.json({ ignored: true, reason: "No matching integration" });
  }

  const commits = await fetchPrCommits(
    `${repoOwner}/${repoName}`,
    pr.number,
    integration.accessToken,
  );

  const prEvent = await prisma.pullRequestEvent.upsert({
    where: {
      projectId_externalId: {
        projectId: integration.projectId,
        externalId: String(pr.id),
      },
    },
    update: {},
    create: {
      projectId: integration.projectId,
      externalId: String(pr.id),
      prNumber: pr.number,
      title: pr.title,
      body: pr.body || null,
      commits,
      author: pr.user?.login || null,
      mergedAt: new Date(pr.merged_at || Date.now()),
    },
  });

  const translation = await translatePrToChangelog({
    projectName: integration.project.name,
    brandVoice: integration.project.brandVoice,
    prNumber: pr.number,
    prTitle: pr.title,
    prBody: pr.body,
    commits,
  });

  if (translation.isCustomerFacing && translation.customerEntry) {
    const entry = await prisma.changelogEntry.create({
      data: {
        projectId: integration.projectId,
        title: translation.customerEntry.title,
        summary: translation.customerEntry.summary,
        slackGtmSummary: translation.slackGtmSummary || null,
        category: translation.customerEntry.category,
        status: "draft",
      },
    });

    await prisma.pullRequestEvent.update({
      where: { id: prEvent.id },
      data: { processed: true, changelogEntryId: entry.id },
    });

    return NextResponse.json({ ok: true, entryId: entry.id });
  }

  await prisma.pullRequestEvent.update({
    where: { id: prEvent.id },
    data: { processed: true },
  });

  return NextResponse.json({ ok: true, filtered: true });
}
