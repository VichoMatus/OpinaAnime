"use client";

import { useState } from "react";
import Avatar from "@/components/avatar";
import { STATUS_LABELS, getStatusBadgeClass, type AnimeStatus } from "@/lib/community";
import { COVERS } from "@/lib/landing-covers";
import { getTierBadgeStyle } from "@/lib/tier-styles";

const STEPS: { status: AnimeStatus; button: string; text: string }[] = [
  { status: "PENDING", button: "Lo veré", text: "Queda en tu lista, y nico sabe que lo convenciste." },
  { status: "WATCHING", button: "Lo estoy viendo", text: "Aparece destacado en tu foro para que lo comenten contigo." },
  { status: "COMPLETED", button: "Lo terminé", text: "Yorknew me ganó. Las hormigas me destruyeron. Nico, te debo una." },
];

/** Demostración: el dueño responde a una recomendación cambiando su estado. */
export default function LandingAnswer() {
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const done = step.status === "COMPLETED";

  return (
    <div>
      <div className="flex gap-5 sm:gap-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={COVERS.hunter.image}
          alt="Portada de Hunter x Hunter"
          className="h-44 w-32 shrink-0 rounded-2xl object-cover shadow-elevated sm:h-64 sm:w-44"
        />
        <div aria-live="polite" className="min-w-0 self-center">
          <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${getStatusBadgeClass(step.status)}`}>
            {STATUS_LABELS[step.status]}
          </span>
          <h3 className="mt-2 text-xl font-extrabold leading-tight sm:text-3xl">{COVERS.hunter.title}</h3>
          <div key={step.status} className="landing-arrive mt-3">
            {done && (
              <p className="mb-2 flex items-center gap-2 text-sm font-bold">
                <Avatar label="tú" size="sm" /> Tu reseña
                <span style={getTierBadgeStyle("S")} className="rounded-lg px-2 py-0.5">
                  10/10
                </span>
              </p>
            )}
            <p className={`text-sm leading-relaxed sm:text-base ${done ? "" : "text-fg-muted"}`}>{step.text}</p>
          </div>
        </div>
      </div>
      <div role="group" aria-label="Cambia el estado del anime" className="mt-6 flex flex-wrap gap-2">
        {STEPS.map((s, i) => (
          <button
            key={s.status}
            type="button"
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
            className="chip !px-4 !py-2.5 sm:!text-base"
          >
            {s.button}
          </button>
        ))}
      </div>
    </div>
  );
}
