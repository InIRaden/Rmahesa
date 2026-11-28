import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getDraftContent } from "@/lib/content-store";
import AdminPanel from "./panel";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mahesa CMS — Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const content = await getDraftContent();
  return <AdminPanel initialContent={content} adminEmail={session.email} />;
}
