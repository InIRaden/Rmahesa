import PortfolioClient from "@/app/portfolio-client";
import { getPublishedContent } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const content = await getPublishedContent();
  return <PortfolioClient content={content} />;
}
