import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { assertSameOrigin } from "@/lib/security";

export const runtime = "nodejs";

const contactRateLimit = new Map<string, { count: number; resetAt: number }>();

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const now = Date.now();
  const current = contactRateLimit.get(ip);
  if (current && current.resetAt > now && current.count >= 5) {
    return NextResponse.json(
      { error: "Terlalu banyak pesan dikirim. Silakan coba lagi dalam 15 menit." },
      { status: 429 },
    );
  }
  if (!current || current.resetAt <= now) {
    contactRateLimit.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    contactRateLimit.set(ip, { ...current, count: current.count + 1 });
  }

  let body: { name?: string; email?: string; message?: string };
  try {
    body = (await request.json()) as { name?: string; email?: string; message?: string };
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const name = body.name?.trim() ?? "";
  const email = body.email?.trim() ?? "";
  const message = body.message?.trim() ?? "";

  if (name.length < 2 || name.length > 120) {
    return NextResponse.json({ error: "Nama harus antara 2 hingga 120 karakter." }, { status: 400 });
  }
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) {
    return NextResponse.json({ error: "Alamat email tidak valid." }, { status: 400 });
  }
  if (message.length < 10 || message.length > 5000) {
    return NextResponse.json({ error: "Pesan harus antara 10 hingga 5000 karakter." }, { status: 400 });
  }

  const host = process.env.SMTP_HOST?.trim() || "smtp.hostinger.com";
  const port = Number(process.env.SMTP_PORT?.trim() || "465");
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const to = process.env.CONTACT_TO_EMAIL?.trim() || user;

  if (!user || !pass || !to) {
    return NextResponse.json(
      { error: "Konfigurasi SMTP email belum lengkap di environment server." },
      { status: 503 },
    );
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: `"Raden Mahesa Portfolio" <${user}>`,
      to,
      replyTo: `"${name.replaceAll('"', "")}" <${email}>`,
      subject: `[Portfolio Contact] Pesan baru dari ${name}`,
      text: `Pesan baru dari form kontak website portofolio:\n\nNama: ${name}\nEmail: ${email}\n\nPesan:\n${message}`,
      html: `
        <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e6e9f0; border-radius: 16px; color: #111622;">
          <p style="font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #3558f5; margin: 0 0 8px;">Portfolio Contact</p>
          <h2 style="margin: 0 0 18px; font-size: 22px;">Pesan Baru dari ${escapeHtml(name)}</h2>
          <p style="margin: 0 0 6px; font-size: 14px;"><strong>Nama:</strong> ${escapeHtml(name)}</p>
          <p style="margin: 0 0 18px; font-size: 14px;"><strong>Email:</strong> <a href="mailto:${escapeHtml(email)}" style="color: #3558f5;">${escapeHtml(email)}</a></p>
          <div style="padding: 16px; background: #f6f7fa; border-radius: 12px; border: 1px solid #e6e9f0; white-space: pre-wrap; font-size: 14px; line-height: 1.65;">${escapeHtml(message)}</div>
          <p style="margin: 18px 0 0; font-size: 12px; color: #8791a5;">Balas email ini langsung untuk membalas ${escapeHtml(name)}.</p>
        </div>
      `,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Contact email send failed", error);
    return NextResponse.json(
      { error: "Gagal mengirim email. Silakan coba lagi beberapa saat." },
      { status: 500 },
    );
  }
}
