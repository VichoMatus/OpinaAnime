"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Avatar from "@/components/avatar";
import InviteLink from "@/components/invite-link";
import SiteFooter from "@/components/site-footer";
import SiteHeader, { type HeaderUser } from "@/components/site-header";
import { USERNAME_MAX, normalizeUsername, validateUsername } from "@/lib/community";

interface Person {
  id: string;
  name: string;
}

interface SettingsPanelProps {
  user: HeaderUser & { username: string };
  initialInviteCode: string | null;
  initialIsPublic: boolean;
  initialMembers: Person[];
  initialForums: (Person & { username: string | null })[];
}

type Notice = { text: string; type: "error" | "success" } | null;

/** Llama a la API y devuelve su JSON; lanza un Error con un mensaje para mostrar si falla. */
async function request(url: string, method: string, body?: unknown) {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      ...(body !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error("Error de conexión. Inténtalo de nuevo.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "No se pudo guardar el cambio.");
  return data;
}

export default function SettingsPanel({
  user,
  initialInviteCode,
  initialIsPublic,
  initialMembers,
  initialForums,
}: SettingsPanelProps) {
  const router = useRouter();
  const usernameId = useId();
  const [savedUsername, setSavedUsername] = useState(user.username);
  const [username, setUsername] = useState(user.username);
  const [usernameError, setUsernameError] = useState("");
  const [inviteCode, setInviteCode] = useState(initialInviteCode);
  const [isPublic, setIsPublic] = useState(initialIsPublic);
  const [members, setMembers] = useState(initialMembers);
  const [forums, setForums] = useState(initialForums);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const normalized = normalizeUsername(username);

  /** Ejecuta una acción de la página mostrando su resultado arriba. */
  async function run(action: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      setNotice({ text: await action(), type: "success" });
      router.refresh();
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : "Algo salió mal.", type: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function saveUsername(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const invalid = validateUsername(normalized);
    setUsernameError(invalid ?? "");
    if (invalid) return;
    setBusy(true);
    setNotice(null);
    try {
      const data = await request("/api/profile", "PATCH", { username: normalized });
      setSavedUsername(data.username);
      setUsername(data.username);
      setNotice({ text: `Listo: tu foro ahora está en /foro/${data.username}.`, type: "success" });
      router.refresh();
    } catch (err) {
      setUsernameError(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  function renewInvite() {
    if (inviteCode && !window.confirm("¿Generar un link nuevo? El link anterior dejará de servir.")) return;
    run(async () => {
      const data = await request("/api/forums/invite", "POST");
      setInviteCode(data.inviteCode);
      return "Link nuevo generado. El anterior ya no sirve.";
    });
  }

  function togglePublic() {
    const warning =
      "¿Hacer público tu foro? Todas las personas con sesión en OpinaAnime verán sus animes, reseñas, comentarios y nombres, incluidos los de tus amigos.";
    if (!isPublic && !window.confirm(warning)) return;
    run(async () => {
      const data = await request("/api/profile", "PATCH", { isPublic: !isPublic });
      setIsPublic(data.isPublic);
      return data.isPublic
        ? "Tu foro ahora es público. Solo tus invitados pueden participar."
        : "Tu foro volvió a ser privado.";
    });
  }

  function expel(member: Person) {
    const effect = isPublic ? "Ya no podrá participar en tu foro, aunque lo seguirá viendo porque es público." : "Dejará de ver tu foro.";
    if (!window.confirm(`¿Expulsar a ${member.name}? ${effect} Lo que publicó se mantiene.`)) return;
    run(async () => {
      const data = await request(`/api/forums/${user.id}/members/${member.id}`, "DELETE");
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      setInviteCode(data.inviteCode);
      return `${member.name} ya no está en tu foro. Cambiamos tu link de invitación para que no pueda volver a entrar con el anterior.`;
    });
  }

  function leave(forum: Person) {
    if (!window.confirm(`¿Salir del foro de ${forum.name}? Para volver necesitarás su link de invitación.`)) return;
    run(async () => {
      await request(`/api/forums/${forum.id}/members/${user.id}`, "DELETE");
      setForums((prev) => prev.filter((f) => f.id !== forum.id));
      return `Saliste del foro de ${forum.name}.`;
    });
  }

  return (
    <div className="flex min-h-screen flex-col text-fg">
      <SiteHeader user={{ ...user, name: savedUsername }} />

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <h1 className="text-3xl font-extrabold tracking-tight">Ajustes</h1>

        {notice && (
          <p role={notice.type === "error" ? "alert" : "status"} className={notice.type === "error" ? "form-error" : "form-notice"}>
            {notice.text}
          </p>
        )}

        <section className="card p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">Nombre de usuario</h2>
          <p className="mt-1 text-sm text-fg-muted">
            Es lo que ven los demás. Si lo cambias, también cambia la dirección de tu foro y la anterior deja de funcionar.
          </p>
          <form onSubmit={saveUsername} noValidate className="mt-4 space-y-2">
            <label htmlFor={usernameId} className="form-label">
              Nombre de usuario
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id={usernameId}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setUsernameError("");
                }}
                maxLength={USERNAME_MAX + 1}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={Boolean(usernameError)}
                aria-describedby={`${usernameId}-hint${usernameError ? ` ${usernameId}-error` : ""}`}
                className="field min-w-0 flex-1 basis-48"
              />
              <button type="submit" disabled={busy || normalized === savedUsername} className="btn btn-primary">
                Guardar
              </button>
            </div>
            <p id={`${usernameId}-hint`} className="break-all text-xs text-fg-muted">
              Tu foro: /foro/{normalized || "tu_nombre"}
            </p>
            {usernameError && (
              <p id={`${usernameId}-error`} role="alert" className="form-error">
                {usernameError}
              </p>
            )}
          </form>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">Tu foro es {isPublic ? "público" : "privado"}</h2>
          <p className="mb-4 mt-1 text-sm text-fg-muted">
            {isPublic
              ? "Todas las personas con sesión en OpinaAnime ven sus animes, reseñas, comentarios y nombres, incluidos los de tus amigos. Solo tus invitados pueden recomendar, comentar y votar."
              : "Solo lo ven tus invitados. Si lo haces público, todas las personas con sesión en OpinaAnime verán sus animes, reseñas, comentarios y nombres, incluidos los de tus amigos: avísales antes. Participar seguirá siendo solo con invitación."}
          </p>
          <button type="button" onClick={togglePublic} disabled={busy} className="btn btn-secondary text-sm">
            {isPublic ? "Volver a hacerlo privado" : "Hacer público mi foro"}
          </button>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">Invitar a tu foro</h2>
          <p className="mb-4 mt-1 text-sm text-fg-muted">
            Quien abra este link e inicie sesión entra directo a tu foro. Compártelo solo con quien quieras dentro.
          </p>
          {inviteCode && <InviteLink code={inviteCode} />}
          <button type="button" onClick={renewInvite} disabled={busy} className="btn btn-secondary mt-3 text-sm">
            Generar link nuevo
          </button>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">Miembros de tu foro ({members.length})</h2>
          {members.length === 0 ? (
            <p className="mt-2 text-sm text-fg-muted">Todavía no hay nadie. Envía tu link de invitación para empezar.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {members.map((member) => (
                <li key={member.id} className="flex items-center gap-3 py-3">
                  <Avatar label={member.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate font-semibold">{member.name}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => expel(member)}
                    aria-label={`Expulsar a ${member.name}`}
                    className="btn btn-danger min-h-9 px-3 py-1 text-xs"
                  >
                    Expulsar
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">Foros en los que estás ({forums.length})</h2>
          {forums.length === 0 ? (
            <p className="mt-2 text-sm text-fg-muted">Cuando un amigo te invite a su foro, aparecerá aquí.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {forums.map((forum) => (
                <li key={forum.id} className="flex items-center gap-3 py-3">
                  <Avatar label={forum.name} size="sm" />
                  {forum.username ? (
                    <Link href={`/foro/${forum.username}`} className="min-w-0 flex-1 truncate font-semibold hover:text-primary">
                      {forum.name}
                    </Link>
                  ) : (
                    <span className="min-w-0 flex-1 truncate font-semibold">{forum.name}</span>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => leave(forum)}
                    aria-label={`Salir del foro de ${forum.name}`}
                    className="btn btn-secondary min-h-9 px-3 py-1 text-xs"
                  >
                    Salir
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
