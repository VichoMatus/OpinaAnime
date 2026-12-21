import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";
import { isTier, type Tier } from "@/lib/tier-styles";

/** Guarda el orden de la Tier List propia, o de cualquiera si es un admin del sitio. */
export async function POST(request: Request) {
  const session = await getActiveSession();
  if (!session) return NextResponse.json({ error: "No autorizado." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const items: unknown = body?.items;
  if (!Array.isArray(items)) {
    return NextResponse.json({ error: "Se requiere un array de items con id, tier y tierOrder." }, { status: 400 });
  }

  const changes: { id: string; tier: Tier | null; tierOrder: number }[] = [];
  for (const item of items) {
    const tier = item?.tier || null;
    if (typeof item?.id !== "string" || (tier !== null && !isTier(tier))) {
      return NextResponse.json({ error: "Tier no válido." }, { status: 400 });
    }
    changes.push({ id: item.id, tier, tierOrder: Number.isInteger(item.tierOrder) ? item.tierOrder : 0 });
  }

  const allowed = session.user.role === "ADMIN" ? {} : { ownerId: session.user.id };
  const owned = await prisma.recommendation.count({
    where: { id: { in: changes.map((c) => c.id) }, ...allowed },
  });
  if (owned !== changes.length) {
    return NextResponse.json(
      { error: "No se guardó el orden: algún anime ya no está en el foro. Recarga la página." },
      { status: 403 }
    );
  }

  await prisma.$transaction(
    changes.map(({ id, tier, tierOrder }) =>
      prisma.recommendation.updateMany({
        where: { id, ...allowed },
        data: { tier, tierOrder },
      })
    )
  );
  return NextResponse.json({ success: true, count: changes.length });
}
