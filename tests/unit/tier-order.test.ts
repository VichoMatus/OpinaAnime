import { describe, expect, it } from "vitest";
import { moveTierItem, tierItems } from "@/lib/tier-order";
import type { Tier } from "@/lib/tier-styles";

const item = (id: string, tier: Tier | null, tierOrder = 0) => ({ id, tier, tierOrder });
const items = [item("a", "S", 0), item("b", "S", 1), item("c", "S", 2), item("x", "A", 0), item("y", "A", 1), item("n", null), item("m", null)];

function order(result: ReturnType<typeof moveTierItem<(typeof items)[number]>>, tier: Tier) {
  return tierItems(result!.items, tier).map((i) => `${i.id}${i.tierOrder}`);
}

describe("moveTierItem", () => {
  it("reordena dentro del mismo tier hacia el final y hacia el inicio", () => {
    const toEnd = moveTierItem(items, "a", { zone: "S", overId: "c", after: true });
    expect(order(toEnd, "S")).toEqual(["b0", "c1", "a2"]);
    expect(order(moveTierItem(items, "a", { zone: "S", overId: "b" }), "S")).toEqual(["b0", "a1", "c2"]);
    expect(order(moveTierItem(items, "c", { zone: "S", overId: "a" }), "S")).toEqual(["c0", "a1", "b2"]);
    // Solo se guarda el tier afectado.
    expect(toEnd!.changes.map((c) => c.id).sort()).toEqual(["a", "b", "c"]);
  });

  it("mueve entre tiers a la posición exacta y reindexa ambos", () => {
    const before = moveTierItem(items, "a", { zone: "A", overId: "y" });
    expect(order(before, "A")).toEqual(["x0", "a1", "y2"]);
    expect(order(before, "S")).toEqual(["b0", "c1"]);
    expect(before!.changes).toHaveLength(5);
    expect(order(moveTierItem(items, "a", { zone: "A", overId: "y", after: true }), "A")).toEqual(["x0", "y1", "a2"]);
  });

  it("acepta un tier vacío o soltar en un hueco de la fila", () => {
    expect(order(moveTierItem(items, "b", { zone: "E", overId: null }), "E")).toEqual(["b0"]);
    expect(order(moveTierItem(items, "b", { zone: "A", overId: null }), "A")).toEqual(["x0", "y1", "b2"]);
  });

  it("saca del banco y devuelve al banco", () => {
    const ranked = moveTierItem(items, "n", { zone: "S", overId: "a" });
    expect(order(ranked, "S")).toEqual(["n0", "a1", "b2", "c3"]);

    const unranked = moveTierItem(items, "a", { zone: "BANK", overId: "n" });
    expect(unranked!.items.find((i) => i.id === "a")).toEqual(item("a", null, 0));
    expect(order(unranked, "S")).toEqual(["b0", "c1"]);
  });

  it("no guarda nada si no cambia de lugar, y no toca la lista original", () => {
    expect(moveTierItem(items, "a", { zone: "S", overId: "a" })).toBeNull();
    expect(moveTierItem(items, "n", { zone: "BANK", overId: "m" })).toBeNull();
    expect(moveTierItem(items, "nadie", { zone: "S", overId: "a" })).toBeNull();
    expect(items[0]).toEqual(item("a", "S", 0));
  });
});
