"use client";

import { useState } from "react";
import { COVERS } from "@/lib/landing-covers";
import { TIER_CONFIGS, getTierBadgeStyle, type Tier } from "@/lib/tier-styles";

interface DemoAnime {
  title: string;
  image: string;
  tier: Tier | null;
}

const START: DemoAnime[] = [
  { ...COVERS.fma, tier: "S" },
  { ...COVERS.steins, tier: "A" },
  { ...COVERS.spy, tier: "B" },
  { ...COVERS.frieren, tier: null },
  { ...COVERS.jujutsu, tier: null },
  { ...COVERS.bebop, tier: null },
  { ...COVERS.shingeki, tier: null },
];

const DEMO_TIERS = TIER_CONFIGS.slice(0, 3);

/** Tier List de prueba: el visitante clasifica unos animes sin crear cuenta. No guarda nada. */
export default function LandingTierDemo() {
  const [animes, setAnimes] = useState(START);
  const current = animes.find((anime) => anime.tier === null);

  function place(tier: Tier) {
    if (!current) return;
    // Pasa al final para que entre a la derecha de su fila.
    setAnimes((prev) => [...prev.filter((a) => a !== current), { ...current, tier }]);
  }

  return (
    <section aria-label="Prueba una Tier List" className="w-full min-w-0">
      <div className="space-y-2">
        {DEMO_TIERS.map(({ name, subtitle }) => (
          <div
            key={name}
            className="tier-row !min-h-0"
            style={{ "--tier-color": `var(--tier-${name.toLowerCase()})` } as React.CSSProperties}
          >
            <div className="tier-label !w-14 sm:!w-24">
              <span className="font-display text-2xl font-extrabold leading-none sm:text-3xl">{name}</span>
              <span className="mt-1 hidden text-[11px] font-semibold leading-tight sm:block">{subtitle}</span>
            </div>
            <ul className="flex h-20 min-w-0 flex-1 items-center gap-1.5 overflow-x-auto px-2 sm:h-24 sm:gap-2 sm:px-3">
              {animes
                .filter((anime) => anime.tier === name)
                .map((anime) => (
                  <li key={anime.title} className="landing-arrive h-16 w-11 shrink-0 sm:h-20 sm:w-14">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={anime.image} alt={anime.title} loading="lazy" className="h-full w-full rounded-lg object-cover shadow-card" />
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-4 flex min-h-28 items-center gap-4">
        {current ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={current.title} src={current.image} alt="" className="landing-arrive h-28 w-20 shrink-0 rounded-xl object-cover shadow-elevated" />
            <div className="min-w-0">
              <p aria-live="polite" className="font-display text-lg font-extrabold leading-tight sm:text-xl">
                ¿Dónde pones {current.title}?
              </p>
              <div className="mt-3 flex gap-2">
                {DEMO_TIERS.map(({ name, subtitle }) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => place(name)}
                    aria-label={`Tier ${name}: ${subtitle}`}
                    style={getTierBadgeStyle(name)}
                    className="h-11 w-11 rounded-xl font-display text-lg font-extrabold transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div>
            <p role="status" className="font-display text-lg font-extrabold leading-tight sm:text-xl">
              Así se arma una Tier List. La tuya va con todo lo que has visto.
            </p>
            <button
              type="button"
              onClick={() => setAnimes(START)}
              className="mt-2 text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
            >
              Volver a probar
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
