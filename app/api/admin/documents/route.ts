import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export type DocumentCategory = "personal" | "work" | "academic" | "certificate";

const VALID_CATEGORIES = new Set<DocumentCategory>(["personal", "work", "academic", "certificate"]);

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/avif",
  "image/gif",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "text/csv",
  "text/markdown",
  "application/zip",
  "application/x-zip-compressed",
]);

const MAX_DOC_BYTES = 15 * 1024 * 1024;
const PRIVATE_PREFIX = "PRIVATE_DOC::";

function encodeDocMeta(category: DocumentCategory, docType: string, notes: string): string {
  const safeType = docType.replace(/\|/g, " ").trim().slice(0, 80);
  const safeNotes = notes.replace(/\|/g, " ").trim().slice(0, 240);
  return `${PRIVATE_PREFIX}${category}|${safeType}|${safeNotes}`;
}

function decodeDocMeta(alt: string): { category: DocumentCategory; docType: string; notes: string } {
  const payload = alt.slice(PRIVATE_PREFIX.length);
  const [rawCat, docType = "", ...rest] = payload.split("|");
  const category = VALID_CATEGORIES.has(rawCat as DocumentCategory) ? (rawCat as DocumentCategory) : "personal";
  return { category, docType, notes: rest.join("|") };
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  try {
    const records = await prisma.mediaAsset.findMany({
      where: { alt: { startsWith: PRIVATE_PREFIX } },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, alt: true, mimeType: true, size: true, createdAt: true },
    });

    const documents = records.map((record) => {
      const meta = decodeDocMeta(record.alt);
      return {
        id: record.id,
        name: record.name,
        category: meta.category,
        docType: meta.docType,
        notes: meta.notes,
        mimeType: record.mimeType,
        size: record.size,
        createdAt: record.createdAt.toISOString(),
        url: `/api/admin/documents/${record.id}`,
      };
    });

    return NextResponse.json({ documents });
  } catch (error) {
    console.error("Unable to list private documents", error);
    return NextResponse.json({ error: "Gagal memuat daftar dokumen dari database." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const name = String(formData.get("name") ?? "").trim();
    const rawCategory = String(formData.get("category") ?? "personal").trim() as DocumentCategory;
    const docType = String(formData.get("docType") ?? "").trim();
    const notes = String(formData.get("notes") ?? "").trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File dokumen wajib dipilih." }, { status: 400 });
    }
    if (!VALID_CATEGORIES.has(rawCategory)) {
      return NextResponse.json({ error: "Kategori dokumen tidak valid." }, { status: 400 });
    }
    const finalName = (name || file.name).slice(0, 180);
    if (!finalName) {
      return NextResponse.json({ error: "Nama dokumen wajib diisi." }, { status: 400 });
    }
    const mimeType = file.type || "application/octet-stream";
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: "Format didukung: PDF, PNG, JPG, WEBP, DOC/DOCX, XLS/XLSX, PPT/PPTX, TXT, CSV, atau ZIP." },
        { status: 400 },
      );
    }
    if (file.size <= 0 || file.size > MAX_DOC_BYTES) {
      return NextResponse.json({ error: "Ukuran dokumen maksimal 15 MB." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const alt = encodeDocMeta(rawCategory, docType, notes);

    const created = await prisma.mediaAsset.create({
      data: {
        name: finalName,
        alt,
        mimeType,
        size: bytes.byteLength,
        data: bytes,
      },
      select: { id: true, name: true, alt: true, mimeType: true, size: true, createdAt: true },
    });

    const meta = decodeDocMeta(created.alt);
    return NextResponse.json({
      document: {
        id: created.id,
        name: created.name,
        category: meta.category,
        docType: meta.docType,
        notes: meta.notes,
        mimeType: created.mimeType,
        size: created.size,
        createdAt: created.createdAt.toISOString(),
        url: `/api/admin/documents/${created.id}`,
      },
    });
  } catch (error) {
    console.error("Unable to upload private document", error);
    return NextResponse.json({ error: "Gagal menyimpan dokumen ke database." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  if (!id || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) {
    return NextResponse.json({ error: "ID dokumen tidak valid." }, { status: 400 });
  }

  try {
    await prisma.mediaAsset.deleteMany({
      where: { id, alt: { startsWith: PRIVATE_PREFIX } },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Unable to delete private document", error);
    return NextResponse.json({ error: "Gagal menghapus dokumen." }, { status: 500 });
  }
}
