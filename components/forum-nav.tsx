"use client";

import { useState } from "react";
import Link from "next/link";
import Avatar from "@/components/avatar";
import type { ForumLink } from "@/lib/forum";

/** A partir de cuántos foros vale la pena mostrar el buscador. */
const SEARCH_FROM = 5;

interface ForumNavProps {
  forums: ForumLink[];
  currentUsername: string;
}

/** Foros a los que puedes entrar: el tuyo y los que te invitaron. */
export default function ForumNav({ forums, currentUsername }: ForumNavProps) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const visible = needle ? forums.filter((f) => f.name.toLowerCase().includes(needle)) : forums;

  return (
    <nav aria-labelledby="forum-nav-title" className="card p-5 sm:p-6">
      <h2 id="forum-nav-title" className="text-lg font-extrabold leading-snug tracking-tight text-fg">
        Foros
      </h2>

      {forums.length >= SEARCH_FROM && (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar foro..."
          aria-label="Buscar entre tus foros"
          className="field mt-3 py-2 text-sm"
        />
      )}

      <ul className="-mx-2 mt-3 max-h-72 space-y-1 overflow-y-auto">
        {visible.map((forum) => {
          const isCurrent = forum.username === currentUsername;
          return (
            <li key={forum.username}>
              <Link
                href={forum.isOwn ? "/" : `/foro/${forum.username}`}
                aria-current={isCurrent ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-2 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                  isCurrent ? "bg-primary-soft" : "hover:bg-surface-subtle"
                }`}
              >
                <Avatar label={forum.name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm font-bold ${isCurrent ? "text-primary" : "text-fg"}`}>
                    {forum.isOwn ? "Mi foro" : forum.name}
                  </span>
                  <span className="block text-xs text-fg-muted">
                    {forum.animes} {forum.animes === 1 ? "anime" : "animes"}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {visible.length === 0 && <p className="text-sm text-fg-muted">Ningún foro coincide.</p>}
      {forums.length <= 1 && (
        <p className="mt-3 text-xs leading-relaxed text-fg-muted">
          Cuando un amigo te pase el link de su foro, aparecerá aquí.
        </p>
      )}
    </nav>
  );
}
