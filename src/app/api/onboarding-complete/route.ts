export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST() {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as any)?.id as string | undefined;
  const email = session?.user?.email;
  if (!userId && !email) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  try {
    if (userId) {
      await prisma.user.update({ where: { id: userId }, data: { onboardingDone: true } });
    } else {
      await prisma.user.update({ where: { email: email! }, data: { onboardingDone: true } });
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Fehler beim Speichern" }, { status: 500 });
  }
}
