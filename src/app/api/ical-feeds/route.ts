export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isValidIcalUrl } from "@/lib/validators";

const FEED_PLATFORMS = ["AIRBNB", "BOOKING", "TRAUMFERIENWOHNUNG", "OTHER"] as const;

const FeedSchema = z.object({
  propertyId: z.string().min(1),
  platform: z.enum(FEED_PLATFORMS).default("OTHER"),
  name: z.string().min(1).max(100),
  url: z.string().url(),
});

function getUserId(session: any): string | null {
  return (session?.user as any)?.id ?? null;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = getUserId(session);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const feeds = await prisma.icalFeed.findMany({
    where: { userId },
    include: { property: { select: { name: true, emoji: true } } },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json(feeds);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = getUserId(session);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = FeedSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Ungültige Eingabe", details: parsed.error.flatten() }, { status: 400 });
  }

  const { propertyId, platform, name, url } = parsed.data;

  // SSRF protection: only allow public HTTPS URLs
  if (!isValidIcalUrl(url)) {
    return NextResponse.json({ error: "Ungültige URL. Nur öffentliche HTTPS-URLs erlaubt." }, { status: 400 });
  }

  // Verify the property belongs to this user
  const property = await prisma.property.findFirst({ where: { id: propertyId, userId } });
  if (!property) return NextResponse.json({ error: "Objekt nicht gefunden" }, { status: 403 });

  const feed = await prisma.icalFeed.create({
    data: { userId, propertyId, name, url, platform },
    include: { property: { select: { name: true, emoji: true } } },
  });
  return NextResponse.json(feed, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = getUserId(session);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID fehlt" }, { status: 400 });

  const deleted = await prisma.icalFeed.deleteMany({ where: { id, userId } });
  if (deleted.count === 0) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  return NextResponse.json({ success: true });
}
