export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isValidIcalUrl } from "@/lib/validators";

function getUserId(session: any): string | null {
  return (session?.user as any)?.id ?? null;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = getUserId(session);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const feedId = searchParams.get("feedId");

  const feeds = await prisma.icalFeed.findMany({
    where: { userId, ...(feedId ? { id: feedId } : {}) },
  });

  if (feedId && feeds.length === 0) {
    return NextResponse.json({ error: "Feed nicht gefunden" }, { status: 404 });
  }

  const ical = await import("node-ical");
  let added = 0;
  let errors = 0;

  for (const feed of feeds) {
    // SSRF protection
    if (!isValidIcalUrl(feed.url)) {
      errors++;
      await prisma.icalFeed.update({
        where: { id: feed.id },
        data: { status: "ERROR", lastError: "Ungültige Feed-URL" },
      });
      continue;
    }

    try {
      const events = await ical.async.fromURL(feed.url);

      // Fetch all existing bookings for this property upfront (avoids N+1 conflict queries)
      const existingBookings = await prisma.booking.findMany({
        where: { propertyId: feed.propertyId, status: { not: "CANCELLED" } },
        select: { id: true, feedId: true, uid: true, checkIn: true, checkOut: true },
      });
      const existingUids = new Set(
        existingBookings.filter((b) => b.feedId === feed.id).map((b) => b.uid)
      );

      for (const [, event] of Object.entries(events)) {
        if ((event as any).type !== "VEVENT") continue;
        const e = event as any;
        const checkIn = new Date(e.start);
        const checkOut = new Date(e.end);
        if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime()) || checkIn >= checkOut) continue;

        const uid = e.uid || `${feed.id}-${checkIn.getTime()}`;

        // In-memory conflict check (exclude own existing booking for this uid)
        const hasConflict = existingBookings.some((b) => {
          if (b.feedId === feed.id && b.uid === uid) return false;
          return b.checkIn < checkOut && b.checkOut > checkIn;
        });
        if (hasConflict) continue;

        const isNew = !existingUids.has(uid);

        await prisma.booking.upsert({
          where: { feedId_uid: { feedId: feed.id, uid } },
          update: { checkIn, checkOut, guestName: e.summary || "Gast" },
          create: {
            userId,
            propertyId: feed.propertyId,
            feedId: feed.id,
            uid,
            platform: feed.platform,
            guestName: e.summary || "Gast",
            checkIn,
            checkOut,
            source: "ICAL",
          },
        });

        if (isNew) added++;
      }

      await prisma.icalFeed.update({
        where: { id: feed.id },
        data: { status: "OK", lastSynced: new Date(), lastError: null },
      });
    } catch (e: any) {
      errors++;
      await prisma.icalFeed.update({
        where: { id: feed.id },
        data: { status: "ERROR", lastError: e.message?.slice(0, 500) ?? "Unbekannter Fehler" },
      });
    }
  }

  return NextResponse.json({ success: true, feeds: feeds.length, added, errors });
}
