import "dotenv/config";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { hashPassword } from "../lib/security";
import { initialContent } from "../src/content";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in your environment before running this script.");
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("ADMIN_EMAIL must be a valid email address.");
  const passwordHash = await hashPassword(password);
  await prisma.adminUser.upsert({
    where: { email },
    create: { email, passwordHash },
    update: { passwordHash },
  });
  await prisma.portfolioContent.upsert({
    where: { id: "main" },
    create: { id: "main", draft: initialContent as unknown as Prisma.InputJsonValue, published: initialContent as unknown as Prisma.InputJsonValue },
    update: {},
  });
  console.log(`Admin account ready: ${email}`);
  console.log("Initial portfolio content has been added if no CMS content existed.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
