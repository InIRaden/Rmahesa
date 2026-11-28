import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin, createSessionToken, sessionCookie, verifyPassword } from "@/lib/security";

export const runtime = "nodejs";

const attempts = new Map<string, { count: number; resetAt: number }>();

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const now = Date.now();
  const current = attempts.get(forwarded);
  if (current && current.resetAt > now && current.count >= 8) {
    return NextResponse.json({ error: "Too many login attempts. Try again in 15 minutes." }, { status: 429 });
  }
  if (!current || current.resetAt <= now) attempts.set(forwarded, { count: 1, resetAt: now + 15 * 60 * 1000 });
  else attempts.set(forwarded, { ...current, count: current.count + 1 });

  let body: { email?: string; password?: string };
  try {
    body = await request.json() as { email?: string; password?: string };
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  try {
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";
    if (!email || !password || email.length > 254 || password.length > 256) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }
    const admin = await prisma.adminUser.findUnique({ where: { email } });
    const valid = admin ? await verifyPassword(password, admin.passwordHash) : false;
    if (!admin || !valid) return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });

    attempts.delete(forwarded);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(sessionCookie.name, createSessionToken({ id: admin.id, email: admin.email }), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: sessionCookie.maxAge,
    });
    return response;
  } catch (error) {
    console.error("Admin login failed", error);
    return NextResponse.json({ error: "Unable to sign in. Check the database configuration." }, { status: 500 });
  }
}
