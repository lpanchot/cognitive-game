/* eslint-disable no-console */
import { PrismaClient } from "@prisma/client";
import { competitionMonthFor } from "../lib/games";

const prisma = new PrismaClient();

async function main() {
  const month = competitionMonthFor();
  const adminEmail = (process.env.ADMIN_EMAILS || "admin@example.com").split(",")[0].trim();

  // Seed one admin user. They'll be promoted on first OTP login too — this
  // just makes them visible in the dashboard before they log in.
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: "admin", emailVerified: false },
    create: {
      email: adminEmail,
      username: "admin",
      role: "admin",
      emailVerified: false,
    },
  });

  // Seed empty monthly pots so the landing page has rows to render.
  for (const gameType of ["reaction_time", "shape_sorting"]) {
    await prisma.monthlyPot.upsert({
      where: { gameType_competitionMonth: { gameType, competitionMonth: month } },
      update: {},
      create: { gameType, competitionMonth: month, status: "active" },
    });
  }

  console.log(`✔ Seeded admin (${adminEmail}) and ${month} monthly pots.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
