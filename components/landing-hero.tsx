"use client";

import Link from "next/link";
import { useId, useState } from "react";
import Avatar from "@/components/avatar";
import GoogleButton from "@/components/google-button";
import { MessageSquareIcon, ThumbsUpIcon } from "@/components/icons";
import { USERNAME_MAX, normalizeUsername } from "@/lib/community";
import { COVERS } from "@/lib/landing-covers";

const POSTS = [
  {
    anime: COVERS.hunter,
    author: "nico",
    text: "Parece un anime de aventuras cualquiera hasta que llega Yorknew. Después no lo sueltas.",
    votes: 6,
    comments: 9,
    reply: { author: "luna", text: "Confirmo. Y espérate a las hormigas." },
  },
  {
    anime: COVERS.bocchi,
    author: "luna",
    text: "Para cuando quieras reírte y sentirte atacado a la vez.",
    votes: 4,
    comments: 3,
  },
  {
    anime: COVERS.cyberpunk,
    author: "diego",
    text: "Son diez capítulos. Te lo ves en un fin de semana y lo piensas un mes.",
    votes: 3,
    comments: 5,
  },
];

const MEMBERS = ["nico", "luna", "diego", "mika"];

/** Escribir el nombre arma un foro de ejemplo al lado, y ese nombre llega puesto al registro. */
export default function LandingHero({ googleEnabled }: { googleEnabled: boolean }) {
  const inputId = useId();
  const [value, setValue] = useState("");
  const [liked, setLiked] = useState<string[]>([]);
  const username = normalizeUsername(value).replace(/[^a-z0-9_]/g, "");
  const callbackUrl = username ? `/bienvenida?nombre=${username}` : "/";

  return (
    <section className="mx-auto grid max-w-7xl items-center gap-14 px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:pb-24">
      <div>
        <h1 className="text-[2.75rem] font-extrabold leading-[1.02] tracking-tight sm:text-6xl xl:text-7xl">
          Crea tu propio foro de anime
        </h1>
        <p className="mt-6 max-w-lg text-lg leading-relaxed text-fg-muted sm:text-xl">
          Un lugar tuyo donde tus amigos te recomiendan qué ver, votan y discuten. Tú decides qué sigue y les cuentas qué te
          pareció.
        </p>

        <div className="mt-8 max-w-md">
          <label htmlFor={inputId} className="text-sm font-bold">
            ¿Cómo se va a llamar?
          </label>
          <div className="mt-2 flex items-center rounded-2xl border-2 border-border-strong bg-surface pl-4 transition-colors focus-within:border-primary">
            <span aria-hidden="true" className="shrink-0 font-display text-lg font-bold text-fg-subtle">
              Foro de
            </span>
            <input
              id={inputId}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={USERNAME_MAX}
              placeholder="tu nombre"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent px-2 py-3.5 font-display text-lg font-bold text-fg outline-none placeholder:text-fg-subtle/60"
            />
          </div>
          <div className="mt-3">
            {googleEnabled ? (
              <GoogleButton label="Crear mi foro con Google" callbackUrl={callbackUrl} />
            ) : (
              <Link href={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`} className="btn btn-primary w-full">
                Crear mi foro
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="relative min-w-0 lg:pb-8">
        <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-modal lg:rotate-1">
          <div className="bg-brand flex items-center gap-3 px-4 py-4 text-white sm:px-6">
            <p className="min-w-0 flex-1 truncate font-display text-xl font-extrabold sm:text-2xl">
              Foro de {username || "tu nombre"}
            </p>
            <div aria-hidden="true" className="flex shrink-0 -space-x-2">
              {MEMBERS.map((name) => (
                <Avatar key={name} label={name} size="sm" className="ring-2 ring-white" />
              ))}
            </div>
          </div>

          <ul className="divide-y divide-border">
            {POSTS.map((post, index) => {
              const hasVoted = liked.includes(post.author);
              return (
                <li key={post.author} className="landing-arrive flex gap-3.5 p-4 sm:gap-5 sm:px-6" style={{ animationDelay: `${0.15 + index * 0.25}s` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={post.anime.image} alt="" className="h-28 w-20 shrink-0 rounded-xl object-cover shadow-card sm:h-32 sm:w-[5.5rem]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-fg-muted sm:text-sm">
                      <strong className="text-fg">{post.author}</strong> te recomienda
                    </p>
                    <h2 className="font-display text-lg font-extrabold leading-tight">{post.anime.title}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-fg-muted">{post.text}</p>
                    {post.reply && (
                      <p className="mt-2 flex items-start gap-2 text-sm">
                        <Avatar label={post.reply.author} size="sm" className="!h-5 !w-5 !text-[9px]" />
                        <span>
                          <strong>{post.reply.author}</strong> {post.reply.text}
                        </span>
                      </p>
                    )}
                    <div className="mt-2.5 flex items-center gap-3 text-sm font-semibold text-fg-muted">
                      <button
                        type="button"
                        aria-pressed={hasVoted}
                        aria-label={`Me gusta la recomendación de ${post.anime.title}`}
                        onClick={() => setLiked((prev) => (hasVoted ? prev.filter((a) => a !== post.author) : [...prev, post.author]))}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                          hasVoted ? "bg-brand text-white" : "bg-surface-subtle hover:text-fg"
                        }`}
                      >
                        <ThumbsUpIcon className="h-4 w-4" />
                        {post.votes + (hasVoted ? 1 : 0)}
                      </button>
                      <span className="inline-flex items-center gap-1.5">
                        <MessageSquareIcon className="h-4 w-4" />
                        {post.comments}
                        <span className="sr-only">comentarios</span>
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <p
          className="landing-arrive absolute -bottom-5 right-3 flex items-center gap-2 rounded-full border border-border bg-surface-elevated py-1.5 pl-1.5 pr-4 text-sm shadow-elevated lg:-right-3 lg:bottom-0"
          style={{ animationDelay: "1.1s" }}
        >
          <Avatar label="mika" size="sm" />
          <span>
            <strong>mika</strong> entró con tu link
          </span>
        </p>
      </div>
    </section>
  );
}
