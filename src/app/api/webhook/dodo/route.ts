import { NextResponse } from "next/server";
import { verifyDodoWebhook } from "@/lib/payments/dodo";
import { prisma } from "@/lib/prisma";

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
    }

    if (!targetUser) {
      console.warn(`[Dodo Webhook] No target user found for event ${eventType}`);
      return NextResponse.json({ received: true, unlinked: true });
    }

    // Timestamp ordering guard: prevent older webhook events from overwriting newer active state
    let eventTime = Date.now();
    if (data.created_at) {
      eventTime = new Date(data.created_at).getTime();
    } else if (webhookTimestamp) {
      const parsed = parseInt(webhookTimestamp, 10);
      eventTime = isNaN(parsed) ? new Date(webhookTimestamp).getTime() : parsed * 1000;
    }

    const isStaleDowngrade =
      targetUser.updatedAt &&
      targetUser.updatedAt.getTime() > eventTime &&
      targetUser.subscriptionStatus === "active" &&
      [
        "payment.failed",
        "subscription.cancelled",
        "subscription.expired",
        "subscription.on_hold",
      ].includes(eventType);

    if (isStaleDowngrade) {
      console.log(
        `[Dodo Webhook] Stale event ${eventType} ignored for user ${targetUser.id} (user state was updated after event)`,
      );
      return NextResponse.json({ received: true, staleIgnored: true });
    }

    switch (eventType) {
      case "subscription.active": {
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
        console.log(`[Dodo Webhook] Upgraded user ${targetUser.id} to Pro`);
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
        console.log(`[Dodo Webhook] Confirmed active payment for user ${targetUser.id}`);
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
