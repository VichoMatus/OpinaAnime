"use client";

import { useState } from "react";
import Link from "next/link";
import SiteHeader, { type HeaderUser } from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import Avatar from "@/components/avatar";
import { SearchIcon, TrashIcon } from "@/components/icons";
import { USER_NAME_MAX } from "@/lib/community";

export interface AdminUser {
  id: string;
  name: string | null;
  /** null si todavía no completó la bienvenida: aún no tiene foro. */
  username: string | null;
  email: string;
  role: "ADMIN" | "USER";
  /** Cuenta principal del sitio: protegida, siempre admin. */
  isOwner: boolean;
  bannedAt: string | null;
  createdAt: string;
  recommendations: number;
  /** Animes y miembros de SU foro. */
  forumAnimes: number;
  members: { id: string; name: string }[];
  comments: number;
  votes: number;
}

export interface AdminComment {
  id: string;
  body: string;
  gifUrl: string | null;
  createdAt: string;
  parentId: string | null;
  replies: number;
  author: { id: string; name: string | null; username: string | null; email: string };
  recommendation: { id: string; title: string; authorId: string };
  forum: { ownerId: string; name: string; username: string | null };
}

/** Comentario con reportes sin revisar. */
export interface AdminReport {
  comment: AdminComment;
  items: { id: string; reason: string; details: string | null; createdAt: string; reporter: { id: string; name: string } }[];
}

interface AdminPanelProps {
  currentUser: HeaderUser;
  users: AdminUser[];
  comments: AdminComment[];
  reports: AdminReport[];
  totalComments: number;
  commentsLimit: number;
}

type Notice = { text: string; type: "error" | "success" } | null;

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

async function readError(res: Response, fallback: string) {
  try {
    const data = await res.json();
    return data.error || fallback;
  } catch {
    return fallback;
  }
}

export default function AdminPanel({
  currentUser,
  users: initialUsers,
  comments: initialComments,
  reports: initialReports,
  totalComments,
  commentsLimit,
}: AdminPanelProps) {
  const [tab, setTab] = useState<"users" | "forums" | "comments" | "reports">(
    initialReports.length ? "reports" : "users"
  );
  const [reports, setReports] = useState(initialReports);
  const [users, setUsers] = useState(initialUsers);
  const [comments, setComments] = useState(initialComments);
  const [commentsTotal, setCommentsTotal] = useState(totalComments);
  const [userQuery, setUserQuery] = useState("");
  const [userFilter, setUserFilter] = useState<"all" | "admins" | "banned">("all");
  const [forumQuery, setForumQuery] = useState("");
  const [commentQuery, setCommentQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const bannedCount = users.filter((u) => u.bannedAt).length;

  async function updateUser(user: AdminUser, changes: { name?: string | null; role?: "ADMIN" | "USER"; banned?: boolean }) {
    setBusyId(user.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      if (!res.ok) {
        setNotice({ text: await readError(res, "No se pudo actualizar el usuario."), type: "error" });
        return false;
      }
      const updated = await res.json();
      setUsers((prev) =>
        prev.map((u) =>
          u.id === user.id
            ? {
                ...u,
                name: updated.name,
                role: u.isOwner ? "ADMIN" : updated.role,
                bannedAt: updated.bannedAt ? String(updated.bannedAt) : null,
              }
            : u
        )
      );
      return true;
    } catch {
      setNotice({ text: "Error de conexión al actualizar el usuario.", type: "error" });
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function saveName(user: AdminUser) {
    const ok = await updateUser(user, { name: editName });
    if (ok) {
      setEditingId(null);
      setNotice({ text: "Nombre actualizado.", type: "success" });
    }
  }

  async function toggleBan(user: AdminUser) {
    const label = user.name || user.email;
    if (!user.bannedAt) {
      const confirmed = window.confirm(
        `¿Suspender a ${label}?\n\nNo podrá iniciar sesión ni publicar. Sus recomendaciones y comentarios se mantienen y puedes reactivarla cuando quieras.`
      );
      if (!confirmed) return;
    }
    const ok = await updateUser(user, { banned: !user.bannedAt });
    if (ok) {
      setNotice({ text: user.bannedAt ? `${label} fue reactivado.` : `${label} quedó suspendido.`, type: "success" });
    }
  }

  async function changeRole(user: AdminUser, role: "ADMIN" | "USER") {
    const label = user.name || user.email;
    if (role === "ADMIN" && !window.confirm(`¿Dar rol de administrador a ${label}? Podrá ver y moderar todos los foros.`)) return;
    const ok = await updateUser(user, { role });
    if (ok) {
      setNotice({ text: role === "ADMIN" ? `${label} ahora es admin.` : `${label} ya no es admin.`, type: "success" });
    }
  }

  async function deleteUser(user: AdminUser) {
    const label = user.name || user.email;
    const forumWarning = user.username
      ? `\n\nTambién se borrará su foro completo (@${user.username}, ${plural(user.forumAnimes, "anime", "animes")}), con todo lo que otras personas publicaron ahí.\n\n`
      : "";
    const confirmed = window.confirm(
      `¿Eliminar la cuenta de ${label}?\n\nSe borrarán también ${plural(user.recommendations, "recomendación", "recomendaciones")}, ${plural(user.comments, "comentario", "comentarios")} y ${plural(user.votes, "voto", "votos")}.${forumWarning} Esto no se puede deshacer.\n\nSi solo quieres que no entre, mejor usa "Suspender".`
    );
    if (!confirmed) return;

    setBusyId(user.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, { method: "DELETE" });
      if (!res.ok) {
        setNotice({ text: await readError(res, "No se pudo eliminar el usuario."), type: "error" });
        return;
      }
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      // Con la cuenta se van sus comentarios, sus recomendaciones con su debate y todo su foro.
      const isRemoved = (c: AdminComment) => 
        c.author.id === user.id || c.forum.ownerId === user.id || c.recommendation.authorId === user.id;
      const removed = comments.filter(isRemoved).length;
      setComments((prev) => prev.filter((c) => !isRemoved(c)));
      setCommentsTotal((n) => Math.max(0, n - removed));
      // También se van los reportes que hizo.
      setReports((prev) =>
        prev
          .filter((r) => !isRemoved(r.comment))
          .map((r) => ({ ...r, items: r.items.filter((item) => item.reporter.id !== user.id) }))
          .filter((r) => r.items.length > 0)
      );
      setNotice({ text: `La cuenta de ${label} fue eliminada.`, type: "success" });
    } catch {
      setNotice({ text: "Error de conexión al eliminar el usuario.", type: "error" });
    } finally {
      setBusyId(null);
    }
  }

  async function deleteComment(comment: AdminComment) {
    const message =
      comment.replies > 0
        ? `¿Eliminar este comentario? También se borrarán sus ${plural(comment.replies, "respuesta", "respuestas")}.`
        : "¿Eliminar este comentario?";
    if (!window.confirm(message)) return;

    setBusyId(comment.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/comments/${comment.id}`, { method: "DELETE" });
      if (!res.ok) {
        setNotice({ text: await readError(res, "No se pudo eliminar el comentario."), type: "error" });
        return;
      }
      const removedIds = new Set([comment.id, ...comments.filter((c) => c.parentId === comment.id).map((c) => c.id)]);
      setComments((prev) => prev.filter((c) => !removedIds.has(c.id)));
      setReports((prev) => prev.filter((r) => r.comment.id !== comment.id && r.comment.parentId !== comment.id));
      setCommentsTotal((n) => Math.max(0, n - 1 - comment.replies));
      const author = users.find((u) => u.id === comment.author.id);
      if (author) {
        setUsers((prev) => prev.map((u) => (u.id === author.id ? { ...u, comments: Math.max(0, u.comments - 1) } : u)));
      }
      setNotice({ text: "Comentario eliminado.", type: "success" });
    } catch {
      setNotice({ text: "Error de conexión al eliminar el comentario.", type: "error" });
    } finally {
      setBusyId(null);
    }
  }

  async function dismissReport(comment: AdminComment) {
    setBusyId(comment.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/reports/${comment.id}`, { method: "DELETE" });
      if (!res.ok) {
        setNotice({ text: await readError(res, "No se pudo descartar el reporte."), type: "error" });
        return;
      }
      setReports((prev) => prev.filter((r) => r.comment.id !== comment.id));
      setNotice({ text: "Reporte descartado. El comentario sigue publicado.", type: "success" });
    } catch {
      setNotice({ text: "Error de conexión al descartar el reporte.", type: "error" });
    } finally {
      setBusyId(null);
    }
  }

  async function expelMember(forum: AdminUser, member: { id: string; name: string }) {
    if (!window.confirm(`¿Expulsar a ${member.name} del foro de @${forum.username}? El link de invitación cambiará. Lo que publicó se mantiene.`)) return;
    setBusyId(forum.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/forums/${forum.id}/members/${member.id}`, { method: "DELETE" });
      if (!res.ok) {
        setNotice({ text: await readError(res, "No se pudo expulsar al miembro."), type: "error" });
        return;
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === forum.id ? { ...u, members: u.members.filter((m) => m.id !== member.id) } : u))
      );
      setNotice({ text: `${member.name} ya no está en el foro de @${forum.username}.`, type: "success" });
    } catch {
      setNotice({ text: "Error de conexión al expulsar al miembro.", type: "error" });
    } finally {
      setBusyId(null);
    }
  }

  const q = userQuery.trim().toLowerCase();
  const visibleUsers = users.filter((u) => {
    if (userFilter === "admins" && u.role !== "ADMIN") return false;
    if (userFilter === "banned" && !u.bannedAt) return false;
    if (!q) return true;
    return [u.email, u.name ?? "", `@${u.username ?? ""}`].some((text) => text.toLowerCase().includes(q));
  });

  const userIds = new Set(users.map((u) => u.id));
  const forums = users
    .filter((u) => u.username)
    .map((u) => ({ ...u, members: u.members.filter((m) => userIds.has(m.id)) }));
  const fq = forumQuery.trim().toLowerCase();
  const visibleForums = forums.filter((f) =>
    [`@${f.username}`, f.name ?? "", f.email, ...f.members.map((m) => m.name)].some((text) =>
      text.toLowerCase().includes(fq)
    )
  );

  const cq = commentQuery.trim().toLowerCase();
  const visibleComments = comments.filter((c) => {
    if (!cq) return true;
    return (
      c.body.toLowerCase().includes(cq) ||
      (c.author.name ?? "").toLowerCase().includes(cq) ||
      `@${c.author.username ?? ""}`.includes(cq) ||
      c.author.email.toLowerCase().includes(cq) ||
      c.forum.name.toLowerCase().includes(cq) ||
      c.recommendation.title.toLowerCase().includes(cq)
    );
  });

  return (
    <div className="min-h-screen text-fg flex flex-col">
      <SiteHeader user={currentUser} showBackToForum />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Panel de administración</h1>
            <p className="mt-2 text-sm sm:text-base text-fg-muted">
              Gestiona las cuentas, entra a cualquier foro y modera los comentarios.
            </p>
          </div>
          <dl className="flex flex-wrap gap-3">
            {[
              { label: "Usuarios", value: users.length, color: "text-primary" },
              { label: "Foros", value: forums.length, color: "text-success" },
              { label: "Suspendidos", value: bannedCount, color: "text-danger" },
              { label: "Comentarios", value: commentsTotal, color: "text-info" },
            ].map((stat) => (
              <div key={stat.label} className="card px-4 py-2.5">
                <dt className="text-xs font-medium text-fg-muted">{stat.label}</dt>
                <dd className={`font-display text-2xl font-extrabold ${stat.color}`}>{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-8 mb-5 flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Secciones del panel" className="segmented">
            <button type="button" role="tab" aria-selected={tab === "users"} onClick={() => setTab("users")} className="segmented-item">
              Usuarios
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${tab === "users" ? "bg-brand text-white" : "bg-surface text-fg-subtle"}`}>
                {users.length}
              </span>
            </button>
            <button type="button" role="tab" aria-selected={tab === "forums"} onClick={() => setTab("forums")} className="segmented-item">
              Foros
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${tab === "forums" ? "bg-brand text-white" : "bg-surface text-fg-subtle"}`}>
                {forums.length}
              </span>
            </button>
            <button type="button" role="tab" aria-selected={tab === "comments"} onClick={() => setTab("comments")} className="segmented-item">
              Comentarios
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${tab === "comments" ? "bg-brand text-white" : "bg-surface text-fg-subtle"}`}>
                {commentsTotal}
              </span>
            </button>
            <button type="button" role="tab" aria-selected={tab === "reports"} onClick={() => setTab("reports")} className="segmented-item">
              Reportes
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${tab === "reports" ? "bg-brand text-white" : reports.length ? "bg-danger-soft text-danger" : "bg-surface text-fg-subtle"}`}>
                {reports.length}
              </span>
            </button>
          </div>
        </div>

        {notice && (
          <div role={notice.type === "error" ? "alert" : "status"} className={`mb-5 justify-between ${notice.type === "error" ? "form-error" : "form-notice"}`}>
            <span>{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="text-xs font-semibold underline">
              Cerrar
            </button>
          </div>
        )}

        {tab === "users" && (
          <section>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <input
                  type="search"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Buscar por nombre, usuario o correo..."
                  aria-label="Buscar usuarios"
                  className="field rounded-full py-2.5 pl-10 text-sm"
                />
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle">
                  <SearchIcon className="h-4 w-4" />
                </span>
              </div>
              <div className="flex gap-2">
                {([
                  ["all", "Todos"],
                  ["admins", "Admins"],
                  ["banned", "Suspendidos"],
                ] as const).map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={userFilter === value} onClick={() => setUserFilter(value)} className="chip">
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {visibleUsers.length === 0 ? (
              <div className="card p-10 text-center text-sm text-fg-muted">No hay usuarios que coincidan.</div>
            ) : (
              <ul className="card divide-y divide-border overflow-hidden">
                {visibleUsers.map((user) => {
                  const isSelf = user.id === currentUser.id;
                  const locked = user.isOwner || isSelf;
                  const busy = busyId === user.id;
                  const label = user.name || user.email;

                  return (
                    <li key={user.id} className={`flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center ${user.bannedAt ? "bg-danger-soft/40" : ""}`}>
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <Avatar label={label} />
                        <div className="min-w-0 flex-1">
                          {editingId === user.id ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                saveName(user);
                              }}
                              className="flex flex-wrap items-center gap-2"
                            >
                              <input
                                autoFocus
                                value={editName}
                                maxLength={USER_NAME_MAX}
                                onChange={(e) => setEditName(e.target.value)}
                                aria-label={`Nuevo nombre para ${user.email}`}
                                placeholder="Sin nombre"
                                className="field max-w-xs py-1.5 text-sm"
                              />
                              <button type="submit" disabled={busy} className="btn btn-primary min-h-8 px-3 py-1 text-xs">
                                Guardar
                              </button>
                              <button type="button" onClick={() => setEditingId(null)} className="btn btn-ghost min-h-8 px-3 py-1 text-xs">
                                Cancelar
                              </button>
                            </form>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate font-bold">{user.name || <span className="italic text-fg-muted">Sin nombre</span>}</span>
                              {user.role === "ADMIN" && (
                                <span className="bg-brand rounded-md px-1.5 py-px text-[10px] font-bold tracking-wide text-white">ADMIN</span>
                              )}
                              {user.isOwner && (
                                <span className="rounded-md border border-border px-1.5 py-px text-[10px] font-bold tracking-wide text-fg-muted">PRINCIPAL</span>
                              )}
                              {isSelf && <span className="text-xs text-fg-subtle">(tú)</span>}
                              {user.bannedAt && (
                                <span className="rounded-md border border-danger-border bg-danger-soft px-1.5 py-px text-[10px] font-bold tracking-wide text-danger">
                                  SUSPENDIDO
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(user.id);
                                  setEditName(user.name ?? "");
                                }}
                                className="text-xs font-semibold text-primary hover:underline"
                              >
                                Editar nombre
                              </button>
                            </div>
                          )}
                          <p className="truncate text-sm text-fg-muted">
                            {user.username ? `@${user.username}` : "Sin nombre de usuario"} · {user.email}
                          </p>
                          <p className="mt-1 text-xs text-fg-subtle">
                            Se unió el {formatDate(user.createdAt)} · {plural(user.recommendations, "recomendación", "recomendaciones")} ·{" "}
                            {plural(user.comments, "comentario", "comentarios")} · {plural(user.votes, "voto", "votos")}
                            {user.bannedAt && <> · suspendido el {formatDate(user.bannedAt)}</>}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                        <select
                          aria-label={`Rol de ${label}`}
                          value={user.role}
                          disabled={locked || busy}
                          onChange={(e) => changeRole(user, e.target.value as "ADMIN" | "USER")}
                          title={locked ? "No se puede cambiar el rol de esta cuenta" : "Cambiar rol"}
                          className="select rounded-full py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="USER">Usuario</option>
                          <option value="ADMIN">Admin</option>
                        </select>
                        <button
                          type="button"
                          disabled={locked || busy}
                          onClick={() => toggleBan(user)}
                          className="btn btn-secondary min-h-9 px-3.5 py-1.5 text-xs"
                        >
                          {user.bannedAt ? "Reactivar" : "Suspender"}
                        </button>
                        <button
                          type="button"
                          disabled={locked || busy}
                          onClick={() => deleteUser(user)}
                          aria-label={`Eliminar cuenta de ${label}`}
                          className="btn btn-danger min-h-9 px-3.5 py-1.5 text-xs"
                        >
                          Eliminar
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {tab === "forums" && (
          <section>
            <div className="relative mb-4">
              <input
                type="search"
                value={forumQuery}
                onChange={(e) => setForumQuery(e.target.value)}
                placeholder="Buscar por dueño o miembro..."
                aria-label="Buscar foros"
                className="field rounded-full py-2.5 pl-10 text-sm"
              />
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle">
                <SearchIcon className="h-4 w-4" />
              </span>
            </div>

            {visibleForums.length === 0 ? (
              <div className="card p-10 text-center text-sm text-fg-muted">No hay foros que coincidan.</div>
            ) : (
              <ul className="card divide-y divide-border overflow-hidden">
                {visibleForums.map((forum) => (
                  <li key={forum.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <Avatar label={forum.username ?? "?"} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">@{forum.username}</p>
                        <p className="truncate text-sm text-fg-muted">
                          {forum.name ? `${forum.name} · ` : ""}
                          {forum.email}
                        </p>
                        <p className="mt-1 text-xs text-fg-subtle">
                          {plural(forum.forumAnimes, "anime", "animes")} · {plural(forum.members.length, "miembro", "miembros")} ·
                          cuenta creada el {formatDate(forum.createdAt)}
                        </p>
                        {forum.members.length > 0 && (
                          <details className="mt-2 text-sm">
                            <summary className="w-fit cursor-pointer text-xs font-semibold text-primary">Ver miembros</summary>
                            <ul className="mt-2 max-h-72 divide-y divide-border overflow-y-auto">
                              {forum.members.map((member) => (
                                <li key={member.id} className="flex items-center justify-between gap-3 py-1.5">
                                  <span className="min-w-0 truncate">{member.name}</span>
                                  {member.id !== currentUser.id && (
                                    <button
                                      type="button"
                                      disabled={busyId === forum.id}
                                      onClick={() => expelMember(forum, member)}
                                      aria-label={`Expulsar a ${member.name} del foro de ${forum.username}`}
                                      className="btn btn-danger min-h-8 px-3 py-1 text-xs"
                                    >
                                      Expulsar
                                    </button>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </div>
                    </div>
                    <Link
                      href={`/foro/${forum.username}`}
                      aria-label={`Entrar al foro de ${forum.username}`}
                      className="btn btn-secondary min-h-9 px-3.5 py-1.5 text-xs"
                    >
                      Entrar
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {tab === "comments" && (
          <section>
            <div className="relative mb-4">
              <input
                type="search"
                value={commentQuery}
                onChange={(e) => setCommentQuery(e.target.value)}
                placeholder="Buscar por texto, autor, anime o foro..."
                aria-label="Buscar comentarios"
                className="field rounded-full py-2.5 pl-10 text-sm"
              />
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle">
                <SearchIcon className="h-4 w-4" />
              </span>
            </div>

            {commentsTotal > commentsLimit && (
              <p className="mb-3 text-xs text-fg-subtle">Mostrando los {commentsLimit} comentarios más recientes.</p>
            )}

            {visibleComments.length === 0 ? (
              <div className="card p-10 text-center text-sm text-fg-muted">No hay comentarios que coincidan.</div>
            ) : (
              <ul className="card divide-y divide-border overflow-hidden">
                {visibleComments.map((comment) => {
                  const authorLabel = comment.author.username ? `@${comment.author.username}` : comment.author.name || comment.author.email;
                  return (
                    <li key={comment.id} className="flex gap-3 p-4 sm:p-5">
                      <Avatar label={authorLabel} size="sm" className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
                          <span className="font-bold">{authorLabel}</span>
                          <span className="text-fg-subtle">en</span>
                          <Link href={`/anime/${comment.recommendation.id}`} className="font-semibold text-primary hover:underline">
                            {comment.recommendation.title}
                          </Link>
                          <span className="text-xs text-fg-subtle">
                            foro de{" "}
                            {comment.forum.username ? (
                              <Link href={`/foro/${comment.forum.username}`} className="font-semibold hover:text-primary hover:underline">
                                {comment.forum.name}
                              </Link>
                            ) : (
                              comment.forum.name
                            )}
                            {" · "}
                            {formatDate(comment.createdAt)}
                          </span>
                          {comment.parentId && (
                            <span className="rounded-md border border-border px-1.5 py-px text-[10px] font-bold text-fg-muted">RESPUESTA</span>
                          )}
                        </div>
                        {comment.body && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-fg">{comment.body}</p>}
                        {comment.gifUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={comment.gifUrl} alt="GIF" loading="lazy" className="mt-2 max-h-32 rounded-lg border border-border" />
                        )}
                        {comment.replies > 0 && (
                          <p className="mt-1 text-xs text-fg-subtle">{plural(comment.replies, "respuesta", "respuestas")}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={busyId === comment.id}
                        onClick={() => deleteComment(comment)}
                        title="Eliminar comentario"
                        aria-label={`Eliminar comentario de ${authorLabel}`}
                        className="self-start rounded-full p-2 text-fg-subtle transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {tab === "reports" && (
          <section>
            {reports.length === 0 ? (
              <div className="card p-10 text-center text-sm text-fg-muted">No hay reportes por revisar.</div>
            ) : (
              <ul className="card divide-y divide-border overflow-hidden">
                {reports.map(({ comment, items }) => {
                  const author = users.find((u) => u.id === comment.author.id);
                  const authorLabel = comment.author.username ? `@${comment.author.username}` : comment.author.name || comment.author.email;
                  const busy = busyId === comment.id || (author !== undefined && busyId === author.id);
                  return (
                    <li key={comment.id} className="p-4 sm:p-5">
                      <p className="text-sm">
                        <span className="font-bold">{authorLabel}</span>{" "}
                        <span className="text-fg-subtle">en</span>{" "}
                        <Link href={`/anime/${comment.recommendation.id}`} className="font-semibold text-primary hover:underline">
                          {comment.recommendation.title}
                        </Link>{" "}
                        <span className="text-xs text-fg-subtle">
                          foro de {comment.forum.name} · {formatDate(comment.createdAt)}
                          {author?.bannedAt && " · autor suspendido"}
                        </span>
                      </p>
                      {comment.body && <p className="mt-2 whitespace-pre-wrap break-words text-fg">{comment.body}</p>}
                      {comment.gifUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={comment.gifUrl} alt="GIF" loading="lazy" className="mt-2 max-h-32 rounded-lg border border-border" />
                      )}

                      <ul className="mt-3 space-y-1 text-sm text-fg-muted">
                        {items.map((item) => (
                          <li key={item.id} className="break-words">
                            <strong className="text-danger">{item.reason}</strong>
                            {item.details && <>: {item.details}</>}{" "}
                            <span className="text-xs text-fg-subtle">
                              (reportado por {item.reporter.name}, {formatDate(item.createdAt)})
                            </span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => deleteComment(comment)}
                          className="btn btn-danger min-h-9 px-3.5 py-1.5 text-xs"
                        >
                          Eliminar comentario
                        </button>
                        {author && !author.isOwner && author.id !== currentUser.id && !author.bannedAt && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => toggleBan(author)}
                            className="btn btn-secondary min-h-9 px-3.5 py-1.5 text-xs"
                          >
                            Suspender autor
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => dismissReport(comment)}
                          className="btn btn-ghost min-h-9 px-3.5 py-1.5 text-xs"
                        >
                          Descartar reporte
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
