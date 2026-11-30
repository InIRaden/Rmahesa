import type { Metadata } from "next";
import { getPublishedContent } from "@/lib/content-store";
import { buildDefaultAtsCv } from "@/lib/cv-export";
import CvDocument from "./cv-document";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getPublishedContent();
  return {
    title: `CV ATS — ${content.profile.name}`,
    description: `ATS-friendly Curriculum Vitae of ${content.profile.name} (${content.profile.role}).`,
  };
}

export default async function CvPage() {
  const content = await getPublishedContent();
  const cv = content.atsCv ?? buildDefaultAtsCv(content);
  return <CvDocument cv={cv} />;
}
