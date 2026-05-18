import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, HttpError } from "@/lib/auth";
import { getStripe } from "@/lib/stripe";
import {
  ALL_GAME_TYPES,
  ATTEMPTS_PER_PURCHASE,
  GAMES,
  GameType,
  PLATFORM_FEE_CENTS,
  POT_CONTRIBUTION_CENTS,
  PRICE_CENTS,
  competitionMonthFor,
} from "@/lib/games";
import { jsonError, ok } from "@/lib/api";

const schema = z.object({
  gameType: z.enum(["reaction_time", "shape_sorting"]),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const { gameType } = schema.parse(await req.json()) as { gameType: GameType };
    if (!ALL_GAME_TYPES.includes(gameType)) throw new HttpError(400, "Invalid gameType");
    if (!user.emailVerified) throw new HttpError(403, "Verify your email before purchasing.");

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const gameName = GAMES[gameType].name;
    const month = competitionMonthFor();

    // Record a pending Payment row up front so we can reconcile on webhook.
    const pending = await prisma.payment.create({
      data: {
        userId: user.id,
        amount: PRICE_CENTS,
        currency: "usd",
        status: "pending",
        gameType,
        platformFee: PLATFORM_FEE_CENTS,
        potContribution: POT_CONTRIBUTION_CENTS,
        attemptsGranted: ATTEMPTS_PER_PURCHASE,
        competitionMonth: month,
      },
    });

    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: PRICE_CENTS,
            product_data: {
              name: `${gameName} — ${ATTEMPTS_PER_PURCHASE} competitive attempts`,
              description: `$0.30 of this purchase is added to the ${gameName} monthly prize pot.`,
            },
          },
        },
      ],
      customer_email: user.email,
      success_url: `${appUrl}/pay/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/pay/cancel`,
      metadata: {
        paymentId: pending.id,
        userId: user.id,
        gameType,
        competitionMonth: month,
      },
    });

    await prisma.payment.update({
      where: { id: pending.id },
      data: { stripeSessionId: session.id },
    });

    return ok({ url: session.url });
  } catch (err) {
    return jsonError(err);
  }
}
