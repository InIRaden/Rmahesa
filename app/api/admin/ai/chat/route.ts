import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getDraftContent } from "@/lib/content-store";
import { buildAdminSystemPrompt, extractCmsPatch, generateGeminiReply, type ChatTurn } from "@/lib/gemini";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  let body: { conversationId?: string | null; projectId?: string | null; message?: string };
  try {
    body = (await request.json()) as { conversationId?: string | null; projectId?: string | null; message?: string };
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const message = body.message?.trim() ?? "";
  if (!message || message.length > 8000) {
    return NextResponse.json({ error: "Pesan tidak boleh kosong (maks 8000 karakter)." }, { status: 400 });
  }

  const requestedProjectId =
    typeof body.projectId === "string" && body.projectId.trim() ? body.projectId.trim().slice(0, 100) : null;

  try {
    let conversationId =
      typeof body.conversationId === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(body.conversationId)
        ? body.conversationId
        : null;

    let conversation = conversationId
      ? await prisma.aiConversation.findUnique({
          where: { id: conversationId },
          include: {
            messages: {
              orderBy: { createdAt: "asc" },
              take: 20,
              select: { role: true, content: true },
            },
          },
        })
      : null;

    if (!conversation) {
      const autoTitle = message.replace(/\s+/g, " ").slice(0, 56) + (message.length > 56 ? "…" : "");
      conversation = await prisma.aiConversation.create({
        data: { title: autoTitle, projectId: requestedProjectId },
        include: { messages: { select: { role: true, content: true } } },
      });
      conversationId = conversation.id;
    } else if (requestedProjectId !== conversation.projectId && body.projectId !== undefined) {
      await prisma.aiConversation.update({
        where: { id: conversation.id },
        data: { projectId: requestedProjectId },
      });
      conversation.projectId = requestedProjectId;
    }

    const content = await getDraftContent();
    const systemPrompt = buildAdminSystemPrompt(content, conversation.projectId);
    const history: ChatTurn[] = conversation.messages.map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content,
    }));

    const rawReply = await generateGeminiReply({
      systemPrompt,
      history,
      userMessage: message,
      maxOutputTokens: 2048,
    });

    const { cleanReply, patch, summary } = extractCmsPatch(rawReply);

    const userMessage = await prisma.aiMessage.create({
      data: { conversationId: conversation.id, role: "user", content: message },
      select: { id: true, role: true, content: true, createdAt: true },
    });

    const assistantMessage = await prisma.aiMessage.create({
      data: { conversationId: conversation.id, role: "assistant", content: cleanReply },
      select: { id: true, role: true, content: true, createdAt: true },
    });

    const shouldRename = conversation.title === "New project chat" && conversation.messages.length === 0;
    const nextTitle = shouldRename
      ? message.replace(/\s+/g, " ").slice(0, 56) + (message.length > 56 ? "…" : "")
      : conversation.title;

    await prisma.aiConversation.update({
      where: { id: conversation.id },
      data: { title: nextTitle, updatedAt: new Date() },
    });

    return NextResponse.json({
      conversationId: conversation.id,
      title: nextTitle,
      projectId: conversation.projectId,
      userMessage,
      assistantMessage,
      cmsPatch: patch,
      patchSummary: summary,
    });
  } catch (error) {
    console.error("Admin AI chat failed", error);
    const msg = error instanceof Error ? error.message : "Gagal memproses permintaan AI.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
