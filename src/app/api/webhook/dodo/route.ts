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
            subscriptionStatus: "active",
          },
        });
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
