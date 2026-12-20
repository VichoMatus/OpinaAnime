import { describe, expect, it } from "vitest";
import { cannotDeleteReason, isOwnerEmail, validateUserUpdate } from "@/lib/admin";

const ACTOR = "admin-id";
const normal = { id: "u1", email: "amigo@test.com" };
const owner = { id: "owner", email: "vicentematus.games@gmail.com" };

describe("isOwnerEmail", () => {
  it("reconoce las cuentas dueñas sin importar mayúsculas", () => {
    expect(isOwnerEmail("VicenteMatus.Games@gmail.com")).toBe(true);
    expect(isOwnerEmail("amigo@test.com")).toBe(false);
    expect(isOwnerEmail(null)).toBe(false);
  });
});

describe("validateUserUpdate", () => {
  it("limpia el nombre y acepta rol y suspensión", () => {
    expect(validateUserUpdate({ name: "  Mika  ", role: "ADMIN", banned: true }, normal, ACTOR)).toEqual({
      update: { name: "Mika", role: "ADMIN", banned: true },
    });
    expect(validateUserUpdate({ name: "   " }, normal, ACTOR)).toEqual({ update: { name: null } });
  });

  it("rechaza valores inválidos o vacíos", () => {
    expect(validateUserUpdate({ role: "ROOT" }, normal, ACTOR)).toHaveProperty("error");
    expect(validateUserUpdate({ banned: "yes" }, normal, ACTOR)).toHaveProperty("error");
    expect(validateUserUpdate({ name: "a".repeat(61) }, normal, ACTOR)).toHaveProperty("error");
    expect(validateUserUpdate({}, normal, ACTOR)).toHaveProperty("error");
    expect(validateUserUpdate(null, normal, ACTOR)).toHaveProperty("error");
  });

  it("protege a los dueños y al propio admin de perder el acceso", () => {
    expect(validateUserUpdate({ banned: true }, owner, ACTOR)).toHaveProperty("error");
    expect(validateUserUpdate({ role: "USER" }, owner, ACTOR)).toHaveProperty("error");
    expect(validateUserUpdate({ banned: true }, { id: ACTOR, email: "otro@test.com" }, ACTOR)).toHaveProperty("error");
    // Renombrar a un dueño o reactivar sí está permitido.
    expect(validateUserUpdate({ name: "Vicente" }, owner, ACTOR)).toEqual({ update: { name: "Vicente" } });
    expect(validateUserUpdate({ banned: false }, owner, ACTOR)).toEqual({ update: { banned: false } });
  });
});

describe("cannotDeleteReason", () => {
  it("impide borrar dueños y la propia cuenta", () => {
    expect(cannotDeleteReason(owner, ACTOR)).not.toBeNull();
    expect(cannotDeleteReason({ id: ACTOR, email: "x@test.com" }, ACTOR)).not.toBeNull();
    expect(cannotDeleteReason(normal, ACTOR)).toBeNull();
  });
});
