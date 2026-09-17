import { NextResponse } from "next/server";
import { verifyDodoWebhook } from "@/lib/payments/dodo";
import { db, schema, withDbTimeout } from "@/lib/db";
import { eq, asc, inArray } from "drizzle-orm";

export const dynamic = "force-dynamic";

async function pauseExcessCompetitors(orgId: string, keepActiveCount = 2) {
  try {
    const supabase = (await import("@/lib/supabase/admin")).getSupabaseAdmin();
    if (supabase) {
      const { data: comps, error: compErr } = await supabase
        .from("competitors")
        .select("id, created_at")
        .eq("org_id", orgId)
        .order("created_at", { ascending: true });

      if (!compErr && comps && comps.length > keepActiveCount) {
        const excessIds = comps.slice(keepActiveCount).map((c: any) => c.id);
        await Promise.all([
          supabase
            .from("monitoring_jobs")
            .update({ status: "paused" })
            .in("competitor_id", excessIds),
          supabase
            .from("competitor_pages")
            .update({ status: "paused" })
            .in("competitor_id", excessIds),
        ]);
        console.log(
          `[Dodo Webhook] Paused ${excessIds.length} excess competitors for org ${orgId} (Supabase).`,
        );
      }
    }

    if (db) {
      const comps = await withDbTimeout(
        db.query.competitors.findMany({
          where: eq(schema.competitors.orgId, orgId),
          columns: { id: true, createdAt: true },
          orderBy: [asc(schema.competitors.createdAt)],
        }),
        2000,
        [],
      );

      if (comps && comps.length > keepActiveCount) {
        const excessIds = comps.slice(keepActiveCount).map((c) => c.id);
        await withDbTimeout(
          Promise.all([
            db
              .update(schema.monitoringJobs)
              .set({ status: "paused" })
              .where(inArray(schema.monitoringJobs.competitorId, excessIds)),
            db
              .update(schema.competitorPages)
              .set({ status: "paused" })
              .where(inArray(schema.competitorPages.competitorId, excessIds)),
          ]),
          2500,
          null,
        );
        console.log(
          `[Dodo Webhook] Paused ${excessIds.length} excess competitors for org ${orgId} (Drizzle).`,
        );
      }
    }
  } catch (err) {
    console.warn(
      `[Dodo Webhook] Error pausing excess competitors for org ${orgId}:`,
      err,
    );
  }
}

export async function POST(request: Request) {
  const webhookId = request.headers.get("webhook-id");
  const webhookSignature = request.headers.get("webhook-signature");
  const webhookTimestamp = request.headers.get("webhook-timestamp");

  if (!webhookId || !webhookSignature || !webhookTimestamp) {
    return NextResponse.json(
      { success: false, error: "Missing required standard webhook headers" },
      { status: 400 },
    );
  }

  // 1. Read raw payload text (CRITICAL: Do NOT parse JSON before verification)
  const rawBody = await request.text();

  // 2. Cryptographic signature verification and parsing
  let event: any;
  try {
    event = verifyDodoWebhook(rawBody, {
      id: webhookId,
      signature: webhookSignature,
      timestamp: webhookTimestamp,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Invalid signature";
    console.error("[Dodo Webhook] Verification failed:", msg);
    return NextResponse.json({ success: false, error: msg }, { status: 401 });
  }

  const eventType: string = event.type;
  const data: any = event.data || {};
  console.log(`[Dodo Webhook] Received ${eventType} (${webhookId})`);

  try {
    // 3. Atomic Idempotency Reservation
    if (db) {
      try {
        const claim = await withDbTimeout(
          db
            .insert(schema.auditLogs)
            .values({
              id: `audit-wh-${webhookId}`,
              orgId: "platform",
              action: `dodo.${eventType}.processing`,
              actorEmail: data.customer?.email || "dodo-webhook@system",
              targetType: "subscription",
              targetId:
                data.subscription_id || data.customer?.customer_id || webhookId,
              details: {
                eventType,
                subscriptionId: data.subscription_id,
                customerId: data.customer?.customer_id,
                totalAmount: data.total_amount,
                status: "processing",
              },
              ipAddress: request.headers.get("cf-connecting-ip") || "127.0.0.1",
              userAgent:
                request.headers.get("user-agent") || "DodoPayments/1.0",
            })
            .onConflictDoNothing()
            .returning({ id: schema.auditLogs.id }),
          2000,
          null,
        );

        if (claim && claim.length === 0) {
          console.log(
            `[Dodo Webhook] Event ${webhookId} already claimed or processed.`,
          );
          return NextResponse.json({ received: true, deduplicated: true });
        }
      } catch (claimErr) {
        console.warn(
          "[Dodo Webhook] Idempotency pre-reservation notice:",
          claimErr,
        );
        const alreadyProcessed = await withDbTimeout(
          db.query.auditLogs.findFirst({
            where: eq(schema.auditLogs.id, `audit-wh-${webhookId}`),
          }),
          1500,
          null,
        );
        if (alreadyProcessed) {
          console.log(
            `[Dodo Webhook] Event ${webhookId} already processed (fallback).`,
          );
          return NextResponse.json({ received: true, deduplicated: true });
        }
      }
    }

    const orgId = data.metadata?.orgId;
    const customerId = data.customer?.customer_id;
    const subscriptionId = data.subscription_id;

    // Resolve target organization
    let targetOrgId = orgId;
    if (!targetOrgId && customerId && db) {
      const foundOrg = await withDbTimeout(
        db.query.organizations.findFirst({
          where: eq(schema.organizations.dodoCustomerId, customerId),
          columns: { id: true },
        }),
        1500,
        null,
      );
      if (foundOrg) targetOrgId = foundOrg.id;
    }

    // Process Lifecycle Events
    switch (eventType) {
      case "subscription.active": {
        if (targetOrgId) {
          const nextBilling = data.next_billing_date
            ? new Date(data.next_billing_date)
            : new Date(Date.now() + 30 * 86400000);

          // Full 1-year Vault unlock or subscription renewal end
          const vaultUnlock = new Date(Date.now() + 365 * 86400000);

          const supabase = (
            await import("@/lib/supabase/admin")
          ).getSupabaseAdmin();
          if (supabase) {
            try {
              await supabase
                .from("organizations")
                .update({
                  tier: "pro",
                  subscription_status: "active",
                  dodo_customer_id: customerId,
                  dodo_subscription_id: subscriptionId,
                  current_period_end: nextBilling.toISOString(),
                  vault_unlocked_until: vaultUnlock.toISOString(),
                  cancel_at_period_end: false,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", targetOrgId);
            } catch (sbErr) {
              console.warn("[Dodo Webhook] Supabase update notice:", sbErr);
            }
          }

          if (db) {
            await withDbTimeout(
              db
                .update(schema.organizations)
                .set({
                  tier: "pro",
                  subscriptionStatus: "active",
                  dodoCustomerId: customerId,
                  dodoSubscriptionId: subscriptionId,
                  currentPeriodEnd: nextBilling,
                  vaultUnlockedUntil: vaultUnlock,
                  cancelAtPeriodEnd: false,
                  updatedAt: new Date(),
                })
                .where(eq(schema.organizations.id, targetOrgId)),
              2000,
              null,
            );
          }
          console.log(
            `[Dodo Webhook] Upgraded org ${targetOrgId} to Pro Intelligence.`,
          );
        }
        break;
      }

      case "subscription.renewed": {
        if (targetOrgId) {
          const nextBilling = data.next_billing_date
            ? new Date(data.next_billing_date)
            : new Date(Date.now() + 30 * 86400000);

          const vaultUnlock = new Date(Date.now() + 365 * 86400000);

          if (db) {
            await withDbTimeout(
              db
                .update(schema.organizations)
                .set({
                  tier: "pro",
                  subscriptionStatus: "active",
                  currentPeriodEnd: nextBilling,
                  vaultUnlockedUntil: vaultUnlock,
                  updatedAt: new Date(),
                })
                .where(eq(schema.organizations.id, targetOrgId)),
              2000,
              null,
            );
          }
          console.log(
            `[Dodo Webhook] Subscription renewed for org ${targetOrgId}`,
          );
        }
        break;
      }

      case "subscription.on_hold": {
        if (targetOrgId && db) {
          await withDbTimeout(
            db
              .update(schema.organizations)
              .set({
                subscriptionStatus: "on_hold",
                updatedAt: new Date(),
              })
              .where(eq(schema.organizations.id, targetOrgId)),
            2000,
            null,
          );
        }
        break;
      }

      case "subscription.cancelled": {
        if (targetOrgId) {
          const supabase = (
            await import("@/lib/supabase/admin")
          ).getSupabaseAdmin();
          if (supabase) {
            try {
              await supabase
                .from("organizations")
                .update({
                  tier: "free",
                  subscription_status: "cancelled",
                  cancel_at_period_end: true,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", targetOrgId);
            } catch (sbErr) {
              console.warn("[Dodo Webhook] Supabase cancel notice:", sbErr);
            }
          }

          if (db) {
            await withDbTimeout(
              db
                .update(schema.organizations)
                .set({
                  tier: "free",
                  subscriptionStatus: "cancelled",
                  cancelAtPeriodEnd: true,
                  updatedAt: new Date(),
                })
                .where(eq(schema.organizations.id, targetOrgId)),
              2000,
              null,
            );
          }

          await pauseExcessCompetitors(targetOrgId, 2);
        }
        break;
      }

      case "subscription.expired": {
        if (targetOrgId) {
          const supabase = (
            await import("@/lib/supabase/admin")
          ).getSupabaseAdmin();
          if (supabase) {
            try {
              await supabase
                .from("organizations")
                .update({
                  tier: "free",
                  subscription_status: "expired",
                  updated_at: new Date().toISOString(),
                })
                .eq("id", targetOrgId);
            } catch (sbErr) {
              console.warn("[Dodo Webhook] Supabase expire notice:", sbErr);
            }
          }

          if (db) {
            await withDbTimeout(
              db
                .update(schema.organizations)
                .set({
                  tier: "free",
                  subscriptionStatus: "expired",
                  updatedAt: new Date(),
                })
                .where(eq(schema.organizations.id, targetOrgId)),
              2000,
              null,
            );
          }

          await pauseExcessCompetitors(targetOrgId, 2);
        }
        break;
      }

      case "payment.succeeded": {
        if (targetOrgId && db) {
          const paymentId = data.payment_id || `pay_${Date.now()}`;
          const amountCents = data.total_amount || 2450;
          await withDbTimeout(
            db.insert(schema.billingTransactions).values({
              id: `txn_${paymentId}`,
              orgId: targetOrgId,
              dodoPaymentId: paymentId,
              dodoSubscriptionId: subscriptionId || null,
              dodoCustomerId: customerId || null,
              amount: amountCents,
              currency: data.currency || "USD",
              status: "succeeded",
              invoiceUrl: data.invoice_url || null,
              createdAt: new Date(),
            }),
            2000,
            null,
          );
        }
        break;
      }

      case "payment.failed": {
        if (targetOrgId && db) {
          const paymentId = data.payment_id || `pay_fail_${Date.now()}`;
          await withDbTimeout(
            db.insert(schema.billingTransactions).values({
              id: `txn_${paymentId}`,
              orgId: targetOrgId,
              dodoPaymentId: paymentId,
              dodoSubscriptionId: subscriptionId || null,
              dodoCustomerId: customerId || null,
              amount: data.total_amount || 0,
              currency: data.currency || "USD",
              status: "failed",
              invoiceUrl: null,
              createdAt: new Date(),
            }),
            2000,
            null,
          );
        }
        break;
      }

      default:
        console.log(`[Dodo Webhook] Handled unmonitored event: ${eventType}`);
    }

    // 4. Update Audit Log with Final Resolution
    if (db) {
      await withDbTimeout(
        db
          .update(schema.auditLogs)
          .set({
            orgId: targetOrgId || "platform",
            action: `dodo.${eventType}`,
            details: {
              eventType,
              subscriptionId,
              customerId,
              totalAmount: data.total_amount,
              status: "completed",
            },
          })
          .where(eq(schema.auditLogs.id, `audit-wh-${webhookId}`)),
        2000,
        null,
      );
    }

    return NextResponse.json({ received: true });
  } catch (procErr: unknown) {
    console.error("[Dodo Webhook] Processing error:", procErr);
    return NextResponse.json(
      { received: true, warning: "Processed with background errors" },
      { status: 200 }, // Always return 200 to prevent retry storms once signature verified
    );
  }
}
