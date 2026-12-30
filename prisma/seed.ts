import { PrismaClient } from "@prisma/client";
import { hashPassword, sha256 } from "../src/lib/security";
import { SMALL_BUSINESS_FORK_LIBRARY } from "../src/lib/forks/library";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding BriefLens PostgreSQL database...");

  // 1. Seed reusable Fork Library
  for (const item of SMALL_BUSINESS_FORK_LIBRARY) {
    await prisma.forkLibraryItem.upsert({
      where: { forkKey: item.forkKey },
      update: {
        category: item.category,
        title: item.title,
        question: item.question,
        plainDescription: item.plainDescription,
        dependsOnForkKey: item.dependsOnForkKey ?? null,
        dependsOnOptionId: item.dependsOnOptionIds?.[0] ?? null,
        optionsJson: item.options as object,
      },
      create: {
        forkKey: item.forkKey,
        category: item.category,
        title: item.title,
        question: item.question,
        plainDescription: item.plainDescription,
        dependsOnForkKey: item.dependsOnForkKey ?? null,
        dependsOnOptionId: item.dependsOnOptionIds?.[0] ?? null,
        optionsJson: item.options as object,
      },
    });
  }

  // 2. Seed demo developer
  const dev = await prisma.user.upsert({
    where: { email: "dev@brieflens.local" },
    update: {},
    create: {
      email: "dev@brieflens.local",
      name: "Arjun (Indie Dev)",
      passwordHash: hashPassword("demo1234"),
      currency: "INR",
      hourlyRate: 1200,
      hoursPerDay: 6,
      workDays: [1, 2, 3, 4, 5],
    },
  });

  // 3. Seed Bakery before Pongal project
  const existing = await prisma.project.findFirst({
    where: { ownerId: dev.id, title: "Online Bakery Storefront (Pongal Launch)" },
  });

  if (!existing) {
    const raw =
      "Need a website for my bakery, customers should order online, make it modern, need it before Pongal.";
    const proj = await prisma.project.create({
      data: {
        ownerId: dev.id,
        title: "Online Bakery Storefront (Pongal Launch)",
        clientName: "Sri Lakshmi Bakes",
        projectType: "small_business_website",
        targetDeadlineText: "before Pongal",
        targetDeadlineDate: new Date("2027-01-13T00:00:00.000Z"),
        statedBudget: 35000,
        currency: "INR",
        status: "awaiting_client",
        shareToken: "demo-bakery-pongal-link",
        shareExpiresAt: new Date(Date.now() + 14 * 86400000),
        briefSummary:
          "Client wants a modern online ordering bakery website launched before Pongal.",
        messages: {
          create: {
            msgIndex: 1,
            sender: "Client",
            channel: "paste",
            rawText: raw,
            contentHash: sha256(`paste:${raw}`),
            language: "English",
            processed: true,
          },
        },
      },
    });
    console.log(`Created seeded bakery project: ${proj.id}`);
  }

  console.log("Seed complete. Demo login: dev@brieflens.local / demo1234");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
