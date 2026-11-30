import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/security";

export const runtime = "nodejs";

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/avif",
  "image/gif",
  "application/pdf",
]);
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const name = String(formData.get("name") ?? "").trim();
    const alt = String(formData.get("alt") ?? "").trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Image file is required." }, { status: 400 });
    }
    if (!name || name.length > 200 || !alt || alt.length > 500) {
      return NextResponse.json({ error: "Asset name and alt text are required." }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json({ error: "Format harus PNG, JPG, WEBP, AVIF, GIF, atau PDF." }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_SIZE_BYTES) {
      return NextResponse.json({ error: "Ukuran file maksimal 10 MB." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const asset = await prisma.mediaAsset.create({
      data: {
        name,
        alt,
        mimeType: file.type,
        size: bytes.byteLength,
        data: bytes,
      },
      select: { id: true, name: true, alt: true },
    });

    return NextResponse.json({
      id: asset.id,
      name: asset.name,
      alt: asset.alt,
      url: `/api/media/${asset.id}`,
    });
  } catch (error) {
    console.error("Unable to upload media to database", error);
    return NextResponse.json({ error: "Unable to save image to database." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  if (!id || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) {
    return NextResponse.json({ error: "Invalid media asset ID." }, { status: 400 });
  }

  try {
    await prisma.mediaAsset.deleteMany({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Unable to delete media asset", error);
    return NextResponse.json({ error: "Unable to delete image from database." }, { status: 500 });
  }
}
