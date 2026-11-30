import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { getDraftContent } from "@/lib/content-store";
import {
  buildAdminSystemPrompt,
  extractAiArtifacts,
  fetchExternalUrlContexts,
  generateGeminiReplyWithMeta,
  type AiAttachment,
  type ChatTurn,
} from "@/lib/gemini";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/security";

export const runtime = "nodejs";

const INLINE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

const TEXT_EXTENSIONS = new Set([
  "txt", "md", "markdown", "csv", "json", "ts", "tsx", "js", "jsx",
  "html", "css", "scss", "sql", "xml", "yaml", "yml", "log", "py",
  "go", "php", "java", "c", "cpp", "h", "sh", "env", "ini", "toml",
]);

const MAX_FILES = 3;
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_TEXT_CHARS = 24_000;

function isTextFile(file: File): boolean {
  if (file.type.startsWith("text/") || file.type === "application/json" || file.type === "application/xml") {
    return true;
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return TEXT_EXTENSIONS.has(ext);
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  let rawConversationId: string | null = null;
  let rawProjectId: string | null | undefined = undefined;
  let requestedModel: string | null = null;
  let enableWebTools = true;
  let message = "";
  const attachments: AiAttachment[] = [];

  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const convVal = formData.get("conversationId");
      rawConversationId = typeof convVal === "string" && convVal.trim() ? convVal.trim() : null;
      const projVal = formData.get("projectId");
      rawProjectId = typeof projVal === "string" ? projVal : undefined;
      const modelVal = formData.get("model");
      requestedModel = typeof modelVal === "string" && modelVal.trim() ? modelVal.trim() : null;
      const webVal = formData.get("enableWebTools");
      if (typeof webVal === "string") enableWebTools = webVal !== "false";
      message = String(formData.get("message") ?? "").trim();

      const files = formData.getAll("files").filter((entry): entry is File => entry instanceof File && entry.size > 0);
      if (files.length > MAX_FILES) {
        return NextResponse.json({ error: `Maksimal ${MAX_FILES} file per pesan.` }, { status: 400 });
      }

      for (const file of files) {
        if (file.size > MAX_FILE_BYTES) {
          return NextResponse.json({ error: `File "${file.name}" melebihi batas maksimal 8 MB.` }, { status: 400 });
        }
        const safeName = file.name.slice(0, 140);
        if (INLINE_MIME_TYPES.has(file.type)) {
          const buffer = Buffer.from(await file.arrayBuffer());
          attachments.push({
            name: safeName,
            mimeType: file.type,
            dataBase64: buffer.toString("base64"),
          });
        } else if (isTextFile(file)) {
          const text = (await file.text()).slice(0, MAX_TEXT_CHARS);
          attachments.push({
            name: safeName,
            mimeType: file.type || "text/plain",
            textContent: text,
          });
        } else {
          return NextResponse.json(
            {
              error: `Format file "${safeName}" belum didukung AI. Gunakan gambar (PNG/JPG/WEBP), PDF, atau file teks/kode (TXT/MD/CSV/JSON/kode).`,
            },
            { status: 400 },
          );
        }
      }
    } else {
      const body = (await request.json()) as {
        conversationId?: string | null;
        projectId?: string | null;
        model?: string | null;
        enableWebTools?: boolean;
        message?: string;
      };
      rawConversationId = typeof body.conversationId === "string" ? body.conversationId : null;
      rawProjectId = body.projectId;
      requestedModel = typeof body.model === "string" && body.model.trim() ? body.model.trim() : null;
      if (typeof body.enableWebTools === "boolean") enableWebTools = body.enableWebTools;
      message = body.message?.trim() ?? "";
    }
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  if (!message && attachments.length === 0) {
    return NextResponse.json({ error: "Pesan atau lampiran file tidak boleh kosong." }, { status: 400 });
  }
  if (message.length > 8000) {
    return NextResponse.json({ error: "Pesan maksimal 8000 karakter." }, { status: 400 });
  }

  const promptMessage = message || "Tolong analisis dan rangkum file yang saya lampirkan ini.";
  const savedUserContent =
    attachments.length > 0
      ? `${message ? `${message}\n\n` : ""}[Lampiran: ${attachments.map((a) => a.name).join(", ")}]`
      : promptMessage;

  const requestedProjectId =
    typeof rawProjectId === "string" && rawProjectId.trim() ? rawProjectId.trim().slice(0, 100) : null;

  try {
    let conversationId =
      typeof rawConversationId === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(rawConversationId)
        ? rawConversationId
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
      const titleSource = message || attachments[0]?.name || "Lampiran file";
      const autoTitle = titleSource.replace(/\s+/g, " ").slice(0, 56) + (titleSource.length > 56 ? "…" : "");
      conversation = await prisma.aiConversation.create({
        data: { title: autoTitle, projectId: requestedProjectId },
        include: { messages: { select: { role: true, content: true } } },
      });
      conversationId = conversation.id;
    } else if (requestedProjectId !== conversation.projectId && rawProjectId !== undefined) {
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

    const urlContexts = enableWebTools ? await fetchExternalUrlContexts(promptMessage) : [];
    const allAttachments = [...attachments, ...urlContexts];

    const { text: rawReply, usedModel } = await generateGeminiReplyWithMeta({
      systemPrompt,
      history,
      userMessage: promptMessage,
      attachments: allAttachments,
      model: requestedModel,
      enableWebTools,
      maxOutputTokens: 3200,
    });

    const { cleanReply, patch, summary, atsCv, downloadFile } = extractAiArtifacts(rawReply);

    const userMessage = await prisma.aiMessage.create({
      data: { conversationId: conversation.id, role: "user", content: savedUserContent },
      select: { id: true, role: true, content: true, createdAt: true },
    });

    const assistantMessage = await prisma.aiMessage.create({
      data: { conversationId: conversation.id, role: "assistant", content: cleanReply },
      select: { id: true, role: true, content: true, createdAt: true },
    });

    const titleSource = message || attachments[0]?.name || "Lampiran file";
    const shouldRename = conversation.title === "New project chat" && conversation.messages.length === 0;
    const nextTitle = shouldRename
      ? titleSource.replace(/\s+/g, " ").slice(0, 56) + (titleSource.length > 56 ? "…" : "")
      : conversation.title;

    await prisma.aiConversation.update({
      where: { id: conversation.id },
      data: { title: nextTitle, updatedAt: new Date() },
    });

    return NextResponse.json({
      conversationId: conversation.id,
      title: nextTitle,
      projectId: conversation.projectId,
      usedModel,
      userMessage,
      assistantMessage,
      cmsPatch: patch,
      patchSummary: summary,
      atsCv,
      downloadFile,
    });
  } catch (error) {
    console.error("Admin AI chat failed", error);
    const msg = error instanceof Error ? error.message : "Gagal memproses permintaan AI.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
