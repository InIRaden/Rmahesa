import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const record = await prisma.portfolioContent.findUnique({ where: { id: "main" }, select: { draft: true } });
    if (!record) return NextResponse.json({ error: "Save a draft before publishing." }, { status: 409 });
    await prisma.portfolioContent.update({ where: { id: "main" }, data: { published: record.draft as Prisma.InputJsonValue } });
    return NextResponse.json({ ok: true, publishedAt: new Date().toISOString() });
  } catch (error) {
    console.error("Unable to publish CMS content", error);
    return NextResponse.json({ error: "Unable to publish. Check database configuration." }, { status: 500 });
  }
}
