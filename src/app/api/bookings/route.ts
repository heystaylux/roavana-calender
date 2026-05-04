export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const PLATFORMS = ["AIRBNB", "BOOKING", "TRAUMFERIENWOHNUNG", "MANUAL", "OTHER"] as const;

const BookingSchema = z.object({
  propertyId: z.string().min(1),
  platform: z.enum(PLATFORMS).default("MANUAL"),
  guestName: z.string().min(1).max(150),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ungültiges Datum"),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ungültiges Datum"),
  guests: z.number().int().min(1).max(50).default(1),
  revenue: z.number().min(0).optional(),
});

function getUserId(session: any): string | null {
  return (session?.user as any)?.id ?? null;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = getUserId(session);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const propertyId = searchParams.get("propertyId");

  const bookings = await prisma.booking.findMany({
    where: {
      userId,
      status: { not: "CANCELLED" },
      ...(propertyId ? { propertyId } : {}),
    },
    include: { property: { select: { name: true, emoji: true } } },
    orderBy: { checkIn: "asc" },
  });
  return NextResponse.json(bookings);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = getUserId(session);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = BookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Ungültige Eingabe", details: parsed.error.flatten() }, { status: 400 });
  }

  const { propertyId, platform, guestName, checkIn: ciStr, checkOut: coStr, guests, revenue } = parsed.data;

  // Verify the property belongs to this user
  const property = await prisma.property.findFirst({ where: { id: propertyId, userId } });
  if (!property) return NextResponse.json({ error: "Objekt nicht gefunden" }, { status: 403 });

  const checkIn = new Date(`${ciStr}T12:00:00Z`);
  const checkOut = new Date(`${coStr}T12:00:00Z`);
  if (checkOut <= checkIn) {
    return NextResponse.json({ error: "Check-out muss nach Check-in liegen" }, { status: 400 });
  }

  const conflict = await prisma.booking.findFirst({
    where: {
      propertyId,
      status: { not: "CANCELLED" },
      AND: [{ checkIn: { lt: checkOut } }, { checkOut: { gt: checkIn } }],
    },
  });
  if (conflict) {
    return NextResponse.json({ error: "CONFLICT", message: "Doppelbuchung erkannt!" }, { status: 409 });
  }

  const booking = await prisma.booking.create({
    data: { userId, propertyId, guestName, checkIn, checkOut, guests, revenue: revenue ?? null, platform, source: "MANUAL" },
  });
  return NextResponse.json(booking, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = getUserId(session);
  if (!userId) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID fehlt" }, { status: 400 });

  const deleted = await prisma.booking.deleteMany({ where: { id, userId } });
  if (deleted.count === 0) return NextResponse.json({ error: "Nicht gefunden" }, { status: 404 });
  return NextResponse.json({ success: true });
}
