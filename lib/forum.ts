import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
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
  /** Puede recomendar, comentar y votar. En un foro público, quien no es miembro solo mira. */
  canParticipate: boolean;
  isPublic: boolean;
}

export interface ForumLink {
  id: string;
  username: string;
  name: string;
  animes: number;
  isOwn: boolean;
  /** Portadas de los últimos animes agregados. */
  covers: string[];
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

/** Participar en un foro (todo lo que escribe o borra): su dueño, sus miembros y los admins del sitio. */
export async function canParticipate(ownerId: string, viewer: Viewer): Promise<boolean> {
  return ownerId === viewer.id || viewer.role === "ADMIN" || isMember(ownerId, viewer.id);
}

/** Si suspenden al dueño, su foro deja de ser público. */
const publicForum = { isPublic: true, bannedAt: null } satisfies Prisma.UserWhereInput;

async function isPublicForum(ownerId: string): Promise<boolean> {
  return Boolean(await prisma.user.findFirst({ where: { id: ownerId, ...publicForum }, select: { id: true } }));
}

/** Solo ver un foro: quienes participan y, si es público, cualquiera con sesión. No autoriza a escribir. */
export async function canViewForum(ownerId: string, viewer: Viewer): Promise<boolean> {
  return (await canParticipate(ownerId, viewer)) || isPublicForum(ownerId);
}

export async function forumInfo(
  owner: { id: string; name: string | null; username: string | null },
  viewer: Viewer
): Promise<ForumInfo> {
  const isOwner = owner.id === viewer.id;
  const [participates, isPublic] = await Promise.all([canParticipate(owner.id, viewer), isPublicForum(owner.id)]);
  return {
    id: owner.id,
    name: publicName(owner),
    username: owner.username ?? "",
    isOwner,
    canModerate: isOwner || viewer.role === "ADMIN",
    canParticipate: participates,
    isPublic,
  };
}

/**
 * Sesión + anime con permiso para participar, para las rutas de /api/recommendations/[id] (todas escriben).
 * Sin permiso responde 404, igual que si no existiera: un foro privado no se delata.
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
  if (!recommendation || !(await canParticipate(recommendation.ownerId, session.user))) {
    return { error: NextResponse.json({ error: "Recomendación no encontrada." }, { status: 404 }) };
  }
  return { user: session.user, recommendation };
}

const forumLinkSelect = {
  ...publicUserSelect,
  _count: { select: { forumItems: true } },
  forumItems: { orderBy: { createdAt: "desc" }, take: 3, select: { imageUrl: true } },
} satisfies Prisma.UserSelect;

function toForumLink(owner: Prisma.UserGetPayload<{ select: typeof forumLinkSelect }>, viewerId: string): ForumLink[] {
  if (!owner.username) return [];
  return [
    {
      id: owner.id,
      username: owner.username,
      name: publicName(owner),
      animes: owner._count.forumItems,
      isOwn: owner.id === viewerId,
      covers: [...new Set(owner.forumItems.map((item) => item.imageUrl))],
    },
  ];
}

/** Foros a los que puede entrar un usuario: el suyo primero y luego los de sus amigos. */
export async function listForums(userId: string): Promise<ForumLink[]> {
  const [own, memberships] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: forumLinkSelect }),
    prisma.membership.findMany({
      where: { memberId: userId },
      orderBy: { createdAt: "asc" },
      select: { owner: { select: forumLinkSelect } },
    }),
  ]);
  return [...(own ? [own] : []), ...memberships.map((m) => m.owner)].flatMap((owner) => toForumLink(owner, userId));
}

/** Foros en los que el usuario no está. Sin `onlyPublic` incluye los privados: solo para admins del sitio. */
export async function listOtherForums(userId: string, onlyPublic = false): Promise<ForumLink[]> {
  const owners = await prisma.user.findMany({
    where: {
      id: { not: userId },
      username: { not: null },
      members: { none: { memberId: userId } },
      ...(onlyPublic && publicForum),
    },
    orderBy: { username: "asc" },
    select: forumLinkSelect,
  });
  return owners.flatMap((owner) => toForumLink(owner, userId));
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
      comments: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true, author: { select: publicUserSelect } } },
    },
  });
  return items.map(({ _count, votes, dislikes, comments, author, ...item }) => ({
    ...item,
    author: toPublicUser(author),
    commentsCount: _count.comments,
    votesCount: _count.votes,
    hasVoted: votes.length > 0,
    dislikesCount: _count.dislikes,
    hasDisliked: dislikes.length > 0,
    lastComment: comments[0] ? { author: toPublicUser(comments[0].author).name, body: comments[0].body } : null,
  }));
}
