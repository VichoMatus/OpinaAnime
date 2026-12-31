// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/recommendations/route";

const create = vi.hoisted(() => vi.fn());

vi.mock("@prisma/client", () => ({ Prisma: { PrismaClientKnownRequestError: class extends Error {} } }));

vi.mock("@/lib/session", () => ({
  getActiveSession: async () => ({ user: { id: "yo", role: "USER", name: "yo", username: "yo" } }),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    membership: { findUnique: async () => ({ id: "m1" }) },
    recommendation: {
      create,
      findMany: async ({ where }: { where: { ownerId: string } }) => [
        { id: `haikyu-${where.ownerId}`, title: "Haikyu!!", mal_id: 20464 },
        { id: `gintama-${where.ownerId}`, title: "Gintama", mal_id: null },
      ],
    },
  },
}));

const add = (data: object) =>
  POST(
    new Request("http://test", {
      method: "POST",
      body: JSON.stringify({ imageUrl: "https://img/x.jpg", rationale: "Una razón. ".repeat(10), ...data }),
    })
  );

beforeEach(() => {
  create.mockReset();
  create.mockResolvedValue({ id: "nuevo" });
});

describe.each([
  ["propio", undefined, "yo"],
  ["de un amigo", "amigo", "amigo"],
])("POST /api/recommendations en el foro %s", (_name, forumId, ownerId) => {
  it("responde 409 si coincide el título aunque el mal_id sea distinto", async () => {
    const res = await add({ forumId, title: " HAIKYU!! ", mal_id: 20583 });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ recommendationId: `haikyu-${ownerId}`, title: "Haikyu!!" });
    expect(create).not.toHaveBeenCalled();
  });

  it("responde 409 si coincide el mal_id aunque el título sea distinto", async () => {
    expect((await add({ forumId, title: "Haikyuu", mal_id: 20464 })).status).toBe(409);
    expect(create).not.toHaveBeenCalled();
  });

  it("agrega otra temporada que solo cambia en la puntuación, con o sin mal_id", async () => {
    expect((await add({ forumId, title: "Gintama'", mal_id: 9969 })).status).toBe(201);
    expect((await add({ forumId, title: "Gintama°" })).status).toBe(201);
    expect(create).toHaveBeenCalledTimes(2);
  });
});
