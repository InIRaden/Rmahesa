import { redirect } from "next/navigation";
import PortfolioClient from "@/app/portfolio-client";
import { getAdminSession } from "@/lib/auth";
import { getDraftContent } from "@/lib/content-store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Draft Preview — Raden Mahesa", robots: { index: false, follow: false } };

export default async function PreviewPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const content = await getDraftContent();
  return <PortfolioClient content={content} preview />;
}
