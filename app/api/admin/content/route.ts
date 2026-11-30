import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getAdminSession } from "@/lib/auth";
import { getDraftContent, normalizePortfolioContent } from "@/lib/content-store";
import { initialContent } from "@/src/content";
import { prisma } from "@/lib/prisma";
import { assertSameOrigin } from "@/lib/security";

export const runtime = "nodejs";

function isText(value: unknown, max = 10000): value is string {
  return typeof value === "string" && value.length <= max;
}

function validHttpUrl(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function validMediaUrl(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return false;
  if (/^\/(?:api\/media|images)\/[a-zA-Z0-9._-]{1,120}$/.test(value.trim())) return true;
  return validHttpUrl(value);
}

function stringArray(value: unknown, maxItems = 50) {
  return Array.isArray(value) && value.length <= maxItems && value.every((item) => isText(item, 500));
}

function validateContent(value: unknown): string | null {
  if (!value || typeof value !== "object") return "Content payload must be an object.";
  const content = value as Record<string, unknown>;
  const profile = content.profile as Record<string, unknown> | undefined;
  const site = content.site as Record<string, unknown> | undefined;
  if (!profile || !site) return "Profile and site settings are required.";
  for (const field of ["name", "brand", "role", "location", "email", "linkedin", "github", "philosophy", "education", "fieldOfStudy", "gpa"]) {
    if (!isText(profile[field], 2000)) return `Invalid profile field: ${field}.`;
  }
  if (profile.whatsapp !== undefined && !isText(profile.whatsapp, 100)) return "Invalid profile field: whatsapp.";
  if (typeof profile.email === "string" && profile.email && !/^\S+@\S+\.\S+$/.test(profile.email)) return "Contact email is not valid.";
  for (const field of ["linkedin", "github"] as const) {
    const link = profile[field];
    if (typeof link === "string" && link.trim() && !validHttpUrl(link)) return `Invalid profile link: ${field}.`;
  }
  for (const field of ["logoUrl", "heroImageUrl", "aboutImageUrl"] as const) {
    const img = profile[field];
    if (img !== undefined && img !== "" && !validMediaUrl(img)) return `Invalid profile image: ${field}.`;
  }
  for (const field of ["heroGreeting", "heroTitleLine1", "heroTitleLine2", "heroTitleLine3", "heroDescription", "aboutLead", "aboutParagraph1", "aboutParagraph2", "futureTitleLine1", "futureTitleLine2", "futureTitleLine3", "futureDescription", "contactDescription", "metaTitle", "metaDescription"]) {
    if (!isText(site[field], 3000)) return `Invalid site field: ${field}.`;
  }
  for (const key of ["projects", "ventures", "skills", "journey"] as const) {
    if (!Array.isArray(content[key]) || content[key].length > 100) return `Invalid ${key} collection.`;
    if (key === "projects") {
      const ids = (content.projects as Array<{ id?: unknown }>).map((item) => item?.id);
      if (ids.some((id) => typeof id !== "string") || new Set(ids).size !== ids.length) return "Project IDs must be unique strings.";
    }
    for (const [index, item] of (content[key] as unknown[]).entries()) {
      if (!item || typeof item !== "object") return `Invalid ${key} item at position ${index + 1}.`;
      const record = item as Record<string, unknown>;
      if (typeof record.published !== "boolean") return `Each ${key} item needs a published status.`;
      for (const [field, fieldValue] of Object.entries(record)) {
        if (typeof fieldValue === "string" && fieldValue.length > 5000) return `${key}[${index}].${field} is too long.`;
      }
      if (key === "projects") {
        for (const field of ["id", "number", "title", "role", "description", "outcome", "visual"]) if (!isText(record[field], 5000)) return `Invalid projects[${index}].${field}.`;
        if (!["Product", "Engineering", "Business"].includes(String(record.category))) return `Invalid project category at position ${index + 1}.`;
        if (!stringArray(record.stack)) return `Invalid technology stack for project ${index + 1}.`;
      }
      if (key === "ventures") {
        for (const field of ["code", "name", "category", "description", "mark"]) if (!isText(record[field], 5000)) return `Invalid ventures[${index}].${field}.`;
        if (!stringArray(record.focus)) return `Invalid focus list for venture ${index + 1}.`;
      }
      if (key === "skills") {
        if (!isText(record.group, 500) || !stringArray(record.items)) return `Invalid skill group at position ${index + 1}.`;
      }
      if (key === "journey") {
        for (const field of ["date", "title", "organization", "description", "type"]) if (!isText(record[field], 5000)) return `Invalid journey[${index}].${field}.`;
      }
      if (record.imageUrl !== undefined && record.imageUrl !== "" && !validMediaUrl(record.imageUrl)) return `Invalid image URL in ${key}[${index}].`;
    }
  }
  if (content.certificates !== undefined) {
    if (!Array.isArray(content.certificates) || content.certificates.length > 100) {
      return "Invalid certificates collection.";
    }
    for (const [index, item] of (content.certificates as unknown[]).entries()) {
      if (!item || typeof item !== "object") return `Invalid certificate item at position ${index + 1}.`;
      const record = item as Record<string, unknown>;
      if (typeof record.published !== "boolean") return `Certificate ${index + 1} needs a published status.`;
      for (const field of ["id", "title", "issuer", "date"]) {
        if (!isText(record[field], 500)) return `Invalid certificates[${index}].${field}.`;
      }
      if (record.credentialId !== undefined && !isText(record.credentialId, 300)) {
        return `Invalid certificates[${index}].credentialId.`;
      }
      if (record.credentialUrl !== undefined && record.credentialUrl !== "" && !validHttpUrl(record.credentialUrl)) {
        return `Invalid certificates[${index}].credentialUrl.`;
      }
      if (record.fileUrl !== undefined && record.fileUrl !== "" && !validMediaUrl(record.fileUrl)) {
        return `Invalid certificates[${index}].fileUrl.`;
      }
      if (record.fileType !== undefined && record.fileType !== "image" && record.fileType !== "pdf") {
        return `Invalid certificates[${index}].fileType.`;
      }
    }
  }
  if (content.atsCv !== undefined && content.atsCv !== null) {
    if (typeof content.atsCv !== "object") return "Invalid atsCv payload.";
    const cvObj = content.atsCv as Record<string, unknown>;
    if (!isText(cvObj.fullName, 300) || !isText(cvObj.headline, 500) || !isText(cvObj.summary, 4000)) {
      return "Invalid atsCv required fields.";
    }
  }
  if (!Array.isArray(content.media) || content.media.length > 200) return "Invalid media collection.";
  for (const [index, item] of (content.media as unknown[]).entries()) {
    if (!item || typeof item !== "object") return `Invalid media item at position ${index + 1}.`;
    const record = item as Record<string, unknown>;
    if (!isText(record.id, 200) || !isText(record.name, 200) || !isText(record.alt, 500) || !validMediaUrl(record.url)) return `Invalid media item at position ${index + 1}.`;
    if (record.publicId !== undefined && !isText(record.publicId, 500)) return `Invalid media public ID at position ${index + 1}.`;
  }
  return null;
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const [draft, record] = await Promise.all([
      getDraftContent(),
      prisma.portfolioContent.findUnique({ where: { id: "main" }, select: { updatedAt: true } }),
    ]);
    return NextResponse.json({ draft, updatedAt: record?.updatedAt ?? null });
  } catch (error) {
    console.error("Unable to load CMS content", error);
    return NextResponse.json({ error: "Unable to load content. Check database configuration." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  if (!assertSameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 2_000_000) return NextResponse.json({ error: "Content payload is too large." }, { status: 413 });
  let content: unknown;
  try {
    content = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const invalid = validateContent(content);
  if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
  try {
    const normalized = normalizePortfolioContent(content);
    await prisma.portfolioContent.upsert({
      where: { id: "main" },
      create: { id: "main", draft: normalized as unknown as Prisma.InputJsonValue, published: initialContent as unknown as Prisma.InputJsonValue },
      update: { draft: normalized as unknown as Prisma.InputJsonValue },
    });
    return NextResponse.json({ ok: true, savedAt: new Date().toISOString() });
  } catch (error) {
    console.error("Unable to save CMS draft", error);
    return NextResponse.json({ error: "Unable to save draft. Check database configuration." }, { status: 500 });
  }
}
