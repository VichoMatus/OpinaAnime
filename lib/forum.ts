import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import type { Session } from "next-auth";
import { publicName } from "@/lib/community";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/session";

// Un foro ES su dueño: el id del foro es el id del usuario dueño.

export interface ForumInfo {
  id: string;
  name: string;
  username: string;
  /** El usuario actual es el dueño. */
  isOwner: boolean;
  /** Administra el foro (estados, tiers, notas, reseñas, miembros y borrar): el dueño o un admin del sitio. */
  canModerate: boolean;
}

export interface ForumLink {
  username: string;
  name: string;
  animes: number;
  isOwn: boolean;
}

type Viewer = Session["user"];

/** Campos de un usuario que se pueden leer para mostrarlo a otros (sin correo). */
export const publicUserSelect = { id: true, name: true, username: true } as const;

export function toPublicUser(user: { id: string; name: string | null; username: string | null }) {
  return { id: user.id, name: publicName(user) };
}

export function newInviteCode(): string {
  return randomBytes(12).toString("base64url");
}

export async function isMember(ownerId: string, userId: string): Promise<boolean> {
  const row = await prisma.membership.findUnique({
    where: { ownerId_memberId: { ownerId, memberId: userId } },
    select: { id: true },
  });
  return Boolean(row);
}

/** Ver un foro: su dueño, sus miembros y los admins del sitio (para moderar). */
export async function canViewForum(ownerId: string, viewer: Viewer): Promise<boolean> {
  return ownerId === viewer.id || viewer.role === "ADMIN" || isMember(ownerId, viewer.id);
}

export function forumInfo(owner: { id: string; name: string | null; username: string | null }, viewer: Viewer): ForumInfo {
  const isOwner = owner.id === viewer.id;
  return {
    id: owner.id,
    name: publicName(owner),
    username: owner.username ?? "",
    isOwner,
    canModerate: isOwner || viewer.role === "ADMIN",
  };
}

/**
 * Sesión + anime con acceso comprobado, para las rutas de /api/recommendations/[id].
 * Sin acceso responde 404, igual que si no existiera: un foro privado no se delata.
 */
export async function requireRecommendation(id: string) {
  const session = await getActiveSession();
  if (!session) return { error: NextResponse.json({ error: "No autorizado." }, { status: 401 }) };

  const recommendation = await prisma.recommendation.findUnique({
    where: { id },
    select: {
      id: true,
      ownerId: true,
      authorId: true,
      status: true,
      adminReview: true,
      _count: { select: { comments: true } },
    },
  });
  if (!recommendation || !(await canViewForum(recommendation.ownerId, session.user))) {
    return { error: NextResponse.json({ error: "Recomendación no encontrada." }, { status: 404 }) };
  }
  return { user: session.user, recommendation };
}

/** Foros a los que puede entrar un usuario: el suyo primero y luego los de sus amigos. */
export async function listForums(userId: string): Promise<ForumLink[]> {
  const select = { ...publicUserSelect, _count: { select: { forumItems: true } } } as const;
  const [own, memberships] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select }),
    prisma.membership.findMany({
      where: { memberId: userId },
      orderBy: { createdAt: "asc" },
      select: { owner: { select } },
    }),
  ]);
  return [own, ...memberships.map((m) => m.owner)].flatMap((owner) =>
    owner?.username
      ? [{ username: owner.username, name: publicName(owner), animes: owner._count.forumItems, isOwn: owner.id === userId }]
      : []
  );
}

/** Animes de un foro, con las reacciones del usuario actual. */
export async function listForumItems(ownerId: string, viewerId: string) {
  const items = await prisma.recommendation.findMany({
    where: { ownerId },
    orderBy: [{ votes: { _count: "desc" } }, { createdAt: "desc" }],
    include: {
      author: { select: publicUserSelect },
      _count: { select: { comments: true, votes: true, dislikes: true } },
      votes: { where: { userId: viewerId }, select: { id: true } },
      dislikes: { where: { userId: viewerId }, select: { id: true } },
    },
  });
  return items.map(({ _count, votes, dislikes, author, ...item }) => ({
    ...item,
    author: toPublicUser(author),
    commentsCount: _count.comments,
    votesCount: _count.votes,
    hasVoted: votes.length > 0,
    dislikesCount: _count.dislikes,
    hasDisliked: dislikes.length > 0,
  }));
}
