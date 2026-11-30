import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const PRIVATE_PREFIX = "PRIVATE_DOC::";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return new NextResponse("Unauthorized", { status: 401 });

  const { id } = await context.params;
  if (!id || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const download = new URL(request.url).searchParams.get("download") === "1";

  try {
    const asset = await prisma.mediaAsset.findUnique({
      where: { id },
      select: { name: true, alt: true, mimeType: true, data: true },
    });
    if (!asset || !asset.alt.startsWith(PRIVATE_PREFIX)) {
      return new NextResponse("Not found", { status: 404 });
    }

    const safeFileName = asset.name.replace(/["\\\r\n]/g, "_").slice(0, 140);
    return new NextResponse(new Uint8Array(asset.data), {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeFileName}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Unable to serve private document", error);
    return new NextResponse("Unable to load document", { status: 500 });
  }
}
