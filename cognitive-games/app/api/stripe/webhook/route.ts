import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { paymentReceiptEmail, sendEmail } from "@/lib/email";
import { GAMES, GameType, competitionMonthFor } from "@/lib/games";

// Stripe needs the raw body to verify signatures.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function readRawBody(req: NextRequest): Promise<Buffer> {
  const reader = req.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c)));
}

export async function POST(req: NextRequest) {
  const sig = req.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sig || !secret) {
    return NextResponse.json({ error: "Missing signature or secret" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    const raw = await readRawBody(req);
    event = getStripe().webhooks.constructEvent(raw, sig, secret);
  } catch (err) {
    console.error("[stripe webhook] signature verification failed", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      await handleCheckoutCompleted(session);
    } else if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const paymentId = session.metadata?.paymentId;
      if (paymentId) {
        await prisma.payment.updateMany({
          where: { id: paymentId, status: "pending" },
          data: { status: "failed" },
        });
      }
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[stripe webhook] handler error", err);
    // Returning 500 tells Stripe to retry, which is what we want for transient failures.
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const paymentId = session.metadata?.paymentId;
  const userId = session.metadata?.userId;
  const gameType = session.metadata?.gameType as GameType | undefined;
  const month = session.metadata?.competitionMonth || competitionMonthFor();
  if (!paymentId || !userId || !gameType) {
    console.error("[stripe webhook] missing metadata", session.metadata);
    return;
  }

  // Idempotency: if we've already marked this Payment as succeeded, bail.
  const existing = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!existing) {
    console.error("[stripe webhook] payment row not found:", paymentId);
    return;
  }
  if (existing.status === "succeeded") return;

  // Transaction: mark paid, grant attempts, increment pot.
  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: paymentId },
      data: {
        status: "succeeded",
        stripePaymentIntentId:
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id,
      },
    });

    // Upsert attempt balance for this user/game/month.
    const balance = await tx.attemptBalance.findUnique({
      where: {
        userId_gameType_competitionMonth: {
          userId,
          gameType,
          competitionMonth: month,
        },
      },
    });
    if (balance) {
      await tx.attemptBalance.update({
        where: { id: balance.id },
        data: { attemptsRemaining: balance.attemptsRemaining + existing.attemptsGranted },
      });
    } else {
      await tx.attemptBalance.create({
        data: {
          userId,
          gameType,
          competitionMonth: month,
          attemptsRemaining: existing.attemptsGranted,
        },
      });
    }

    // Upsert monthly pot.
    const pot = await tx.monthlyPot.findUnique({
      where: { gameType_competitionMonth: { gameType, competitionMonth: month } },
    });
    if (pot) {
      await tx.monthlyPot.update({
        where: { id: pot.id },
        data: {
          grossRevenue: pot.grossRevenue + existing.amount,
          platformFees: pot.platformFees + existing.platformFee,
          prizeAmount: pot.prizeAmount + existing.potContribution,
          paidEntries: pot.paidEntries + 1,
        },
      });
    } else {
      await tx.monthlyPot.create({
        data: {
          gameType,
          competitionMonth: month,
          grossRevenue: existing.amount,
          platformFees: existing.platformFee,
          prizeAmount: existing.potContribution,
          paidEntries: 1,
          status: "active",
        },
      });
    }
  });

  // Send receipt (best-effort; failure shouldn't fail the webhook).
  try {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      const tpl = paymentReceiptEmail({
        username: user.username,
        gameName: GAMES[gameType].name,
        amountCents: existing.amount,
        attemptsGranted: existing.attemptsGranted,
        potContributionCents: existing.potContribution,
      });
      await sendEmail({ to: user.email, ...tpl });
    }
  } catch (err) {
    console.error("[stripe webhook] receipt email failed", err);
  }
}
