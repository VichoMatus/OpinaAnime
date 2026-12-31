import type { Tier } from "@/lib/tier-styles";

/** Dónde puede estar una portada: una fila o el banco de "sin clasificar". */
export type TierZone = Tier | "BANK";

interface TierItem {
  id: string;
  tier: Tier | null;
  tierOrder?: number;
}

export interface TierTarget {
  zone: TierZone;
  /** Portada sobre la que se suelta; null si se suelta en un lugar vacío de la zona. */
  overId: string | null;
  /** Al llegar desde otra zona: soltar después de `overId` en vez de antes. */
  after?: boolean;
}

export interface TierChange {
  id: string;
  tier: Tier | null;
  tierOrder: number;
}

/** Animes de un tier, del favorito al menos favorito. */
export function tierItems<T extends TierItem>(items: T[], tier: Tier): T[] {
  return items.filter((item) => item.tier === tier).sort((a, b) => (a.tierOrder ?? 0) - (b.tierOrder ?? 0));
}

/**
 * Mueve un anime y reindexa los tiers afectados. Devuelve la lista nueva y los cambios
 * que hay que guardar, o null si no cambia nada. El banco no tiene orden propio.
 */
export function moveTierItem<T extends TierItem>(
  items: T[],
  id: string,
  { zone, overId, after = false }: TierTarget
): { items: T[]; changes: TierChange[] } | null {
  const moved = items.find((item) => item.id === id);
  if (!moved || overId === id) return null;
  const source: TierZone = moved.tier ?? "BANK";
  if (source === "BANK" && zone === "BANK") return null;

  const changes: TierChange[] = [];
  const reindex = (tier: Tier, list: T[]) =>
    list.forEach((item, tierOrder) => changes.push({ id: item.id, tier, tierOrder }));

  if (zone === "BANK") {
    changes.push({ id, tier: null, tierOrder: 0 });
  } else {
    const current = tierItems(items, zone);
    const overIndex = current.findIndex((item) => item.id === overId);
    // En su misma fila ocupa el puesto de la otra portada, igual que en la vista previa del arrastre.
    const index = overIndex === -1 ? current.length : overIndex + (source !== zone && after ? 1 : 0);
    const next = current.filter((item) => item.id !== id);
    next.splice(index, 0, moved);
    reindex(zone, next);
  }
  if (source !== zone && source !== "BANK") {
    reindex(source, tierItems(items, source).filter((item) => item.id !== id));
  }

  const byId = new Map(changes.map((change) => [change.id, change]));
  return { items: items.map((item) => ({ ...item, ...byId.get(item.id) })), changes };
}
