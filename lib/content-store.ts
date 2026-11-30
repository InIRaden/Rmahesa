import { initialContent, type PortfolioContent } from "@/src/content";
import { prisma } from "@/lib/prisma";

function normalizeContent(raw: unknown): PortfolioContent {
  if (!raw || typeof raw !== "object") return initialContent;
  const value = raw as Partial<PortfolioContent>;
  return {
    ...initialContent,
    ...value,
    profile: { ...initialContent.profile, ...(value.profile ?? {}) },
    site: { ...initialContent.site, ...(value.site ?? {}) },
    media: Array.isArray(value.media) ? value.media : initialContent.media,
    projects: Array.isArray(value.projects) ? value.projects as PortfolioContent["projects"] : initialContent.projects,
    ventures: Array.isArray(value.ventures) ? value.ventures as PortfolioContent["ventures"] : initialContent.ventures,
    skills: Array.isArray(value.skills) ? value.skills as PortfolioContent["skills"] : initialContent.skills,
    journey: Array.isArray(value.journey) ? value.journey as PortfolioContent["journey"] : initialContent.journey,
    certificates: Array.isArray(value.certificates) ? value.certificates as PortfolioContent["certificates"] : initialContent.certificates,
  };
}

export function normalizePortfolioContent(raw: unknown) {
  return normalizeContent(raw);
}

export async function getPublishedContent(): Promise<PortfolioContent> {
  if (!process.env.DATABASE_URL) return initialContent;
  try {
    const record = await prisma.portfolioContent.findUnique({ where: { id: "main" }, select: { published: true } });
    return record ? normalizeContent(record.published) : initialContent;
  } catch (error) {
    console.error("Unable to load published portfolio content; serving bundled defaults.", error);
    return initialContent;
  }
}

export async function getDraftContent(): Promise<PortfolioContent> {
  if (!process.env.DATABASE_URL) return initialContent;
  const record = await prisma.portfolioContent.findUnique({ where: { id: "main" }, select: { draft: true } });
  return record ? normalizeContent(record.draft) : initialContent;
}
