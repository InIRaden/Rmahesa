import { NextResponse } from "next/server";
import { getPublishedContent } from "@/lib/content-store";
import { buildPublicSystemPrompt, generateGeminiReply, type ChatTurn } from "@/lib/gemini";
import { assertSameOrigin } from "@/lib/security";

export const runtime = "nodejs";

const rateLimit = new Map<string, { count: number; resetAt: number }>();

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const now = Date.now();
  const current = rateLimit.get(ip);
  if (current && current.resetAt > now && current.count >= 15) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Silakan coba lagi dalam beberapa menit." },
      { status: 429 },
    );
  }
  if (!current || current.resetAt <= now) {
    rateLimit.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
  } else {
    rateLimit.set(ip, { ...current, count: current.count + 1 });
  }

  let body: { message?: string; history?: Array<{ role?: string; content?: string }> };
  try {
    body = (await request.json()) as { message?: string; history?: Array<{ role?: string; content?: string }> };
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const message = body.message?.trim() ?? "";
  if (!message || message.length > 500) {
    return NextResponse.json({ error: "Pertanyaan maksimal 500 karakter." }, { status: 400 });
  }

  const history: ChatTurn[] = Array.isArray(body.history)
    ? body.history
        .slice(-6)
        .filter((item) => typeof item?.content === "string" && item.content.trim().length > 0)
        .map((item) => ({
          role: item.role === "assistant" ? "assistant" : "user",
          content: String(item.content).slice(0, 1000),
        }))
    : [];

  try {
    const content = await getPublishedContent();
    const systemPrompt = buildPublicSystemPrompt(content);
    const reply = await generateGeminiReply({
      systemPrompt,
      history,
      userMessage: message,
      maxOutputTokens: 512,
    });
    return NextResponse.json({ reply });
  } catch (error) {
    console.error("Public AI chat failed", error);
    const msg = error instanceof Error ? error.message : "Mahesa AI sedang tidak tersedia saat ini.";
    return NextResponse.json({ error: msg }, { status: 503 });
  }
}
