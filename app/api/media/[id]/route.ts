import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!id || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    const asset = await prisma.mediaAsset.findUnique({
      where: { id },
      select: { data: true, mimeType: true, alt: true },
    });
    if (!asset || asset.alt.startsWith("PRIVATE_DOC::")) {
      return new NextResponse("Not found", { status: 404 });
    }

    return new NextResponse(new Uint8Array(asset.data), {
      status: 200,
      headers: {
        "Content-Type": asset.mimeType,
        "Content-Disposition": "inline",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Unable to serve media asset", error);
    return new NextResponse("Unable to load media", { status: 500 });
  }
}
