import { describe, expect, it } from "vitest";
import {
  RATIONALE_MAX,
  RATIONALE_MIN,
  isAnimeStatus,
  isValidScore,
  normalizeUsername,
  publicName,
  validateRationale,
  validateUsername,
} from "@/lib/community";

describe("validateRationale", () => {
  it("rechaza motivos cortos e indica cuántos caracteres lleva", () => {
    expect(validateRationale("Muy bueno")).toMatch(/al menos 60 caracteres \(llevas 9\)/);
  });
  it("ignora espacios al contar", () => {
    expect(validateRationale(`   ${"a".repeat(RATIONALE_MIN - 1)}   `)).not.toBeNull();
  });
  it("acepta motivos en el rango", () => {
    expect(validateRationale("a".repeat(RATIONALE_MIN))).toBeNull();
    expect(validateRationale("a".repeat(RATIONALE_MAX))).toBeNull();
  });
  it("rechaza motivos demasiado largos", () => {
    expect(validateRationale("a".repeat(RATIONALE_MAX + 1))).toMatch(/demasiado largo/);
  });
});

describe("isAnimeStatus", () => {
  it("acepta la nueva categoría RECOMMENDED y rechaza valores desconocidos", () => {
    expect(isAnimeStatus("RECOMMENDED")).toBe(true);
    expect(isAnimeStatus("PENDING")).toBe(true);
    expect(isAnimeStatus("OTRA")).toBe(false);
  });
});

describe("bloqueo de borrado por estado del anime", () => {
  it("congela el hilo cuando el anime está en Lo veré, Viendo o Terminado", async () => {
    const { isLockedStatus, recommendationDeleteBlock, commentDeleteBlock } = await import("@/lib/community");
    for (const status of ["PENDING", "WATCHING", "COMPLETED"]) {
      expect(isLockedStatus(status)).toBe(true);
      expect(commentDeleteBlock(status)).toMatch(/no se puede borrar/);
      expect(recommendationDeleteBlock({ status, commentsCount: 0 })).toMatch(/no se puede borrar/);
    }
  });

  it("permite borrar en Recomendación o Descartado, salvo recomendaciones con debate", async () => {
    const { recommendationDeleteBlock, commentDeleteBlock } = await import("@/lib/community");
    for (const status of ["RECOMMENDED", "DROPPED"]) {
      expect(commentDeleteBlock(status)).toBeNull();
      expect(recommendationDeleteBlock({ status, commentsCount: 0 })).toBeNull();
      expect(recommendationDeleteBlock({ status, commentsCount: 2 })).toMatch(/comentarios/);
    }
  });
});

describe("validateDislikeReason", () => {
  it("exige un mínimo de caracteres e indica cuántos lleva", async () => {
    const { validateDislikeReason } = await import("@/lib/community");
    expect(validateDislikeReason("No me gustó")).toMatch(/al menos 20 caracteres \(llevas 11\)/);
    expect(validateDislikeReason("")).not.toBeNull();
  });
  it("no cuenta los espacios de los extremos", async () => {
    const { DISLIKE_REASON_MIN, validateDislikeReason } = await import("@/lib/community");
    expect(validateDislikeReason(`   ${"a".repeat(DISLIKE_REASON_MIN - 1)}   `)).not.toBeNull();
    expect(validateDislikeReason(`  ${"a".repeat(DISLIKE_REASON_MIN)}  `)).toBeNull();
  });
  it("rechaza comentarios sobre el máximo", async () => {
    const { COMMENT_MAX, validateDislikeReason } = await import("@/lib/community");
    expect(validateDislikeReason("a".repeat(COMMENT_MAX))).toBeNull();
    expect(validateDislikeReason("a".repeat(COMMENT_MAX + 1))).toMatch(/demasiado largo/);
  });
});

describe("applyReaction (me gusta y No me gusta son excluyentes)", () => {
  it("dar me gusta quita el No me gusta", async () => {
    const { applyReaction } = await import("@/lib/community");
    expect(applyReaction({ hasVoted: false, hasDisliked: true }, "toggleLike")).toEqual({ hasVoted: true, hasDisliked: false });
  });
  it("quitar el me gusta no cambia el No me gusta", async () => {
    const { applyReaction } = await import("@/lib/community");
    expect(applyReaction({ hasVoted: true, hasDisliked: false }, "toggleLike")).toEqual({ hasVoted: false, hasDisliked: false });
  });
  it("dar No me gusta quita el me gusta", async () => {
    const { applyReaction } = await import("@/lib/community");
    expect(applyReaction({ hasVoted: true, hasDisliked: false }, "dislike")).toEqual({ hasVoted: false, hasDisliked: true });
  });
  it("quitar el No me gusta deja el me gusta como estaba", async () => {
    const { applyReaction } = await import("@/lib/community");
    expect(applyReaction({ hasVoted: false, hasDisliked: true }, "removeDislike")).toEqual({ hasVoted: false, hasDisliked: false });
  });
});

describe("nombre de usuario y nota", () => {
  it("normaliza mayúsculas, espacios y la arroba", () => {
    expect(normalizeUsername("  @Vicente_1 ")).toBe("vicente_1");
    expect(normalizeUsername(undefined)).toBe("");
  });
  it("acepta solo letras sin tilde, números y guion bajo, de 3 a 20", () => {
    expect(validateUsername("vicente_1")).toBeNull();
    for (const bad of ["ab", "a".repeat(21), "josé", "a/b/c", "con espacio"]) expect(validateUsername(bad)).not.toBeNull();
  });
  it("el nombre público nunca es el correo", () => {
    expect(publicName({ username: "vice", name: "Vicente" })).toBe("vice");
    expect(publicName({ username: null, name: null })).toBe("Usuario");
  });
  it("la nota es un entero del 1 al 10", () => {
    expect([1, 10].every(isValidScore)).toBe(true);
    expect([0, 11, 7.5, "8", null].some(isValidScore)).toBe(false);
  });
});
