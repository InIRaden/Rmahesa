import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { sessionCookie, verifySessionToken, type AdminSession } from "@/lib/security";

export async function getAdminSession(): Promise<AdminSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookie.name)?.value;
  const session = verifySessionToken(token);
  if (!session) return null;
  const admin = await prisma.adminUser.findUnique({ where: { id: session.sub }, select: { id: true, email: true, updatedAt: true } });
  if (!admin || admin.email !== session.email || admin.updatedAt.getTime() > session.iat) return null;
  return session;
}
