import { NextResponse } from "next/server";
import { verifyDodoWebhook } from "@/lib/payments/dodo";
import { prisma } from "@/lib/prisma";
import { HUB_PAGE_TYPES, CRAWL_FREQUENCY } from "@/lib/constants/quotas";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const webhookId = request.headers.get("webhook-id");
  const webhookSignature = request.headers.get("webhook-signature");
  const webhookTimestamp = request.headers.get("webhook-timestamp");

  if (!webhookId || !webhookSignature || !webhookTimestamp) {
    return NextResponse.json(
      { error: "Missing required standard webhook headers" },
      { status: 400 },
    );
  }

  const rawBody = await request.text();

  let event: any;
  try {
    event = verifyDodoWebhook(rawBody, {
      id: webhookId,
      signature: webhookSignature,
      timestamp: webhookTimestamp,
    });
  } catch (err: any) {
    console.error("[Dodo Webhook] Verification failed:", err.message);
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const eventType = event.type as string;
  const data = event.data || {};

  console.log(`[Dodo Webhook] Processing event: ${eventType} (${webhookId})`);

  try {
    // Idempotency check: record event in WebhookEvent
    const existingEvent = await prisma.webhookEvent.findUnique({
      where: { id: webhookId },
    });

    if (existingEvent) {
      console.log(`[Dodo Webhook] Duplicate event ${webhookId} ignored`);
      return NextResponse.json({ received: true, deduplicated: true });
    }

    await prisma.webhookEvent.create({
      data: {
        id: webhookId,
        eventType,
        payload: data,
      },
    });

    const userId = data.metadata?.userId;
    const customerId = data.customer?.customer_id;
    const subscriptionId = data.subscription_id;

    // Find the user to update
    let targetUser = null;
    if (userId) {
      targetUser = await prisma.user.findUnique({ where: { id: userId } });
    } else if (customerId) {
      targetUser = await prisma.user.findFirst({
        where: { dodoCustomerId: customerId },
      });
    } else if (subscriptionId) {
      targetUser = await prisma.user.findFirst({
        where: { dodoSubscriptionId: subscriptionId },
      });
    } else if (data.customer?.email) {
      targetUser = await prisma.user.findFirst({
        where: { email: data.customer.email },
      });
    }

    if (!targetUser) {
      console.warn(
        `[Dodo Webhook] No target user found for event ${eventType}`,
      );
      return NextResponse.json({ received: true, unlinked: true });
    }

    // Timestamp ordering guard: prevent older webhook events from overwriting newer active state
    let eventTime = Date.now();
    if (data.created_at) {
      eventTime = new Date(data.created_at).getTime();
    } else if (webhookTimestamp) {
      const parsed = parseInt(webhookTimestamp, 10);
      eventTime = isNaN(parsed)
        ? new Date(webhookTimestamp).getTime()
        : parsed * 1000;
    }

    const isDowngradeEvent =
      [
        "payment.failed",
        "subscription.cancelled",
        "subscription.expired",
        "subscription.on_hold",
      ].includes(eventType) ||
      (eventType === "subscription.updated" &&
        ["cancelled", "expired", "on_hold", "failed"].includes(data.status));

    const isStaleDowngrade =
      targetUser.updatedAt &&
      targetUser.updatedAt.getTime() > eventTime &&
      targetUser.subscriptionStatus === "active" &&
      isDowngradeEvent;

    if (isStaleDowngrade) {
      console.log(
        `[Dodo Webhook] Stale event ${eventType} ignored for user ${targetUser.id} (user state was updated after event)`,
      );
      return NextResponse.json({ received: true, staleIgnored: true });
    }

    switch (eventType) {
      case "subscription.active":
      case "subscription.renewed": {
        const nextBilling = data.next_billing_date
          ? new Date(data.next_billing_date)
          : new Date(Date.now() + 30 * 86400000);

        await prisma.user.update({
          where: { id: targetUser.id },
          data: {
            plan: "pro",
            subscriptionStatus: "active",
            dodoCustomerId: customerId || targetUser.dodoCustomerId,
            dodoSubscriptionId: subscriptionId || targetUser.dodoSubscriptionId,
            currentPeriodEnd: nextBilling,
            cancelAtPeriodEnd: false,
          },
        });

        // Upgrade active tracked pages to Pro crawl frequencies
        const userTrackedPages = await prisma.trackedPage.findMany({
          where: { userId: targetUser.id },
          include: { page: { select: { id: true, pageType: true } } },
        });
        for (const tp of userTrackedPages) {
          const isHub = HUB_PAGE_TYPES.has(tp.page.pageType);
          await prisma.page.update({
            where: { id: tp.page.id },
            data: {
              crawlFrequency: isHub
                ? CRAWL_FREQUENCY.HOURLY
                : CRAWL_FREQUENCY.SIX_HOURLY,
            },
          });
        }

        console.log(
          `[Dodo Webhook] Upgraded/renewed user ${targetUser.id} to Pro and updated ${userTrackedPages.length} surface(s) to Pro scan frequency`,
        );
        break;
      }

      case "subscription.updated": {
        const nextBilling = data.next_billing_date
          ? new Date(data.next_billing_date)
          : undefined;

        const isCancelled =
          data.status === "cancelled" || data.status === "expired";
        const isPaused = data.status === "paused";
        const isPastDue = data.status === "on_hold" || data.status === "failed";
        const isActive = data.status === "active";

        await prisma.user.update({
          where: { id: targetUser.id },
          data: {
            ...(isActive ? { plan: "pro", subscriptionStatus: "active" } : {}),
            ...(isCancelled
              ? { plan: "free", subscriptionStatus: "canceled" }
              : {}),
            ...(isPaused ? { subscriptionStatus: "paused" } : {}),
            ...(isPastDue ? { subscriptionStatus: "past_due" } : {}),
            ...(data.cancel_at_next_billing_date !== undefined
              ? { cancelAtPeriodEnd: Boolean(data.cancel_at_next_billing_date) }
              : {}),
            ...(nextBilling ? { currentPeriodEnd: nextBilling } : {}),
            ...(customerId ? { dodoCustomerId: customerId } : {}),
            ...(subscriptionId ? { dodoSubscriptionId: subscriptionId } : {}),
          },
        });
        console.log(
          `[Dodo Webhook] Updated subscription for user ${targetUser.id} (status: ${data.status || "unchanged"})`,
        );
        break;
      }

      case "subscription.cancelled":
      case "subscription.expired": {
        await prisma.user.update({
          where: { id: targetUser.id },
          data: {
            plan: "free",
            subscriptionStatus: "canceled",
            cancelAtPeriodEnd: false,
          },
        });
        console.log(`[Dodo Webhook] Reverted user ${targetUser.id} to Free`);
        break;
      }

      case "payment.succeeded": {
        await prisma.user.update({
          where: { id: targetUser.id },
          data: {
            plan: "pro",
            subscriptionStatus: "active",
            ...(customerId ? { dodoCustomerId: customerId } : {}),
            ...(subscriptionId ? { dodoSubscriptionId: subscriptionId } : {}),
          },
        });
        console.log(
          `[Dodo Webhook] Confirmed active payment for user ${targetUser.id}`,
        );
        break;
      }

      case "payment.failed":
      case "subscription.on_hold": {
        await prisma.user.update({
          where: { id: targetUser.id },
          data: {
            subscriptionStatus: "past_due",
          },
        });
        console.log(
          `[Dodo Webhook] Flagged user ${targetUser.id} as past_due due to ${eventType}`,
        );
        break;
      }

      case "subscription.paused": {
        await prisma.user.update({
          where: { id: targetUser.id },
          data: {
            subscriptionStatus: "paused",
          },
        });
        console.log(
          `[Dodo Webhook] Marked subscription paused for user ${targetUser.id}`,
        );
        break;
      }
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error("[Dodo Webhook] Error processing event:", err);
    return NextResponse.json(
      { error: "Internal processing error" },
      { status: 500 },
    );
  }
}
