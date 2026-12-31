// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE as deleteComment } from "@/app/api/comments/[id]/route";
import { POST as reportComment } from "@/app/api/comments/[id]/report/route";
import { DELETE as deleteAnime, PATCH as editAnime } from "@/app/api/recommendations/[id]/route";
import { POST as addComment } from "@/app/api/recommendations/[id]/comments/route";
import { DELETE as removeDislike, POST as addDislike } from "@/app/api/recommendations/[id]/dislike/route";
import { POST as vote } from "@/app/api/recommendations/[id]/vote/route";
import { POST as recommend } from "@/app/api/recommendations/route";
import { canViewForum, forumInfo } from "@/lib/forum";

const state = vi.hoisted(() => ({ isPublic: false, isMember: false }));
/** Cualquier escritura en la base pasa por aquí. */
const write = vi.hoisted(() => vi.fn());
const report = vi.hoisted(() => vi.fn(async () => ({ count: 1 })));

vi.mock("@prisma/client", () => ({ Prisma: { PrismaClientKnownRequestError: class extends Error {} } }));

vi.mock("@/lib/session", () => ({
  getActiveSession: async () => ({ user: { id: "visita", role: "USER", name: "visita", username: "visita" } }),
}));

vi.mock("@/lib/prisma", () => {
  const writes = { create: write, update: write, upsert: write, delete: write, deleteMany: write };
  return {
    prisma: {
      $transaction: write,
      user: { findFirst: async () => (state.isPublic ? { id: "duena" } : null) },
      membership: { findUnique: async () => (state.isMember ? { id: "m1" } : null) },
      // El visitante escribió el anime y el comentario: aun así, sin ser miembro no puede borrarlos.
      recommendation: {
        ...writes,
        findUnique: async () => ({
          id: "r1",
          ownerId: "duena",
          authorId: "visita",
          status: "RECOMMENDED",
          adminReview: null,
          _count: { comments: 0 },
        }),
      },
      comment: {
        ...writes,
        findUnique: async ({ select }: { select?: object }) => ({
          id: "c1",
          authorId: select ? "otra" : "visita",
          recommendation: { ownerId: "duena", status: "RECOMMENDED" },
        }),
      },
      vote: { ...writes, findUnique: async () => null },
      dislike: { ...writes, findUnique: async () => null },
      report: { createMany: report },
    },
  };
});

const visitor = { id: "visita", role: "USER" } as Parameters<typeof canViewForum>[1];
const owner = { id: "duena", name: null, username: "duena" };
const params = { params: Promise.resolve({ id: "r1" }) };
const body = (data: unknown) => new Request("http://test", { method: "POST", body: JSON.stringify(data) });
const sendReport = () => reportComment(body({ reason: "abuse" }), params);

async function expectNoWrites() {
  const responses = await Promise.all([
    addComment(body({ body: "hola" }), params),
    vote(body({}), params),
    addDislike(body({ body: "x".repeat(30) }), params),
    removeDislike(body({}), params),
    editAnime(body({ tier: "S" }), params),
    deleteAnime(body({}), params),
    deleteComment(body({}), params),
  ]);
  expect(responses.map((res) => res.status)).toEqual(Array(7).fill(404));

  const data = { forumId: "duena", title: "X", imageUrl: "https://img/x.jpg", rationale: "x".repeat(80), mal_id: 1 };
  expect((await recommend(body(data))).status).toBe(403);
  expect(write).not.toHaveBeenCalled();
}

beforeEach(() => {
  state.isPublic = false;
  state.isMember = false;
  write.mockReset();
  report.mockClear();
});

describe("acceso a los foros", () => {
  it("un foro público se puede ver y reportar sin ser miembro, pero no escribir en él", async () => {
    state.isPublic = true;
    expect(await canViewForum("duena", visitor)).toBe(true);
    expect(await forumInfo(owner, visitor)).toMatchObject({ canParticipate: false, canModerate: false, isPublic: true });
    expect((await sendReport()).status).toBe(201);
    await expectNoWrites();
  });

  it("un foro privado sigue cerrado para quien no es miembro", async () => {
    expect(await canViewForum("duena", visitor)).toBe(false);
    expect((await sendReport()).status).toBe(404);
    expect(report).not.toHaveBeenCalled();
    await expectNoWrites();
  });

  it("un miembro ve y participa", async () => {
    state.isMember = true;
    write.mockResolvedValue({ id: "c2", body: "hola", author: { id: "visita", name: null, username: "visita" } });
    expect(await canViewForum("duena", visitor)).toBe(true);
    expect(await forumInfo(owner, visitor)).toMatchObject({ canParticipate: true, canModerate: false });
    expect((await addComment(body({ body: "hola" }), params)).status).toBe(201);
    expect(write).toHaveBeenCalledOnce();
  });
});
