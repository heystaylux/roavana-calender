// src/app/dashboard/page.tsx
export const dynamic = "force-dynamic";

import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import DashboardClient from "./DashboardClient";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) redirect("/auth");

  // Fetch user first — redirects must be outside try/catch (Next.js redirect() throws internally)
  let user: Awaited<ReturnType<typeof prisma.user.findUnique>> = null;
  try {
    user = await prisma.user.findUnique({ where: { email: session.user.email! } });
  } catch (e) {
    console.error("[Dashboard] DB error:", e);
    redirect("/auth");
  }

  if (!user) redirect("/auth");
  if (!user.onboardingDone) redirect("/onboarding");

  try {
    const [properties, bookings, feeds] = await Promise.all([
      prisma.property.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
      prisma.booking.findMany({
        where: { userId: user.id, status: { not: "CANCELLED" } },
        include: { property: { select: { name: true, emoji: true } } },
        orderBy: { checkIn: "asc" },
      }),
      prisma.icalFeed.findMany({
        where: { userId: user.id },
        include: { property: { select: { name: true, emoji: true } } },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    const bookingsMapped = bookings.map(b => ({
      ...b,
      checkIn: b.checkIn.toISOString().split("T")[0],
      checkOut: b.checkOut.toISOString().split("T")[0],
    }));

    const feedsMapped = feeds.map(f => ({
      ...f,
      lastSynced: f.lastSynced?.toISOString() ?? null,
    }));

    return (
      <DashboardClient
        user={{ name: user.name, email: user.email, image: session.user.image }}
        initialProperties={properties}
        initialBookings={bookingsMapped as any}
        initialFeeds={feedsMapped as any}
      />
    );
  } catch (e) {
    console.error("[Dashboard] DB-Fehler beim Laden der Daten:", e);
    redirect("/auth");
  }
}
