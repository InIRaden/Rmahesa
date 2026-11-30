import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { isGeminiConfigured, listAvailableGeminiModels } from "@/lib/gemini";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  try {
    const [conversations, models] = await Promise.all([
      prisma.aiConversation.findMany({
        orderBy: { updatedAt: "desc" },
        take: 50,
        select: {
          id: true,
          title: true,
          projectId: true,
          updatedAt: true,
          _count: { select: { messages: true } },
        },
      }),
      listAvailableGeminiModels(),
    ]);
    return NextResponse.json({
      configured: isGeminiConfigured(),
      models,
      conversations: conversations.map((item) => ({
        id: item.id,
        title: item.title,
        projectId: item.projectId,
        updatedAt: item.updatedAt,
        messageCount: item._count.messages,
      })),
    });
  } catch (error) {
    console.error("Unable to load AI conversations", error);
    return NextResponse.json({ error: "Unable to load AI conversations." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  let body: { title?: string; projectId?: string | null } = {};
  try {
    body = (await request.json()) as { title?: string; projectId?: string | null };
  } catch {
    body = {};
  }

  const title = (body.title?.trim() || "New project chat").slice(0, 120);
  const projectId = typeof body.projectId === "string" && body.projectId.trim() ? body.projectId.trim().slice(0, 100) : null;

  try {
    const created = await prisma.aiConversation.create({
      data: { title, projectId },
      select: { id: true, title: true, projectId: true, updatedAt: true },
    });
    return NextResponse.json({ conversation: { ...created, messageCount: 0 } });
  } catch (error) {
    console.error("Unable to create AI conversation", error);
    return NextResponse.json({ error: "Unable to create conversation." }, { status: 500 });
  }
}
