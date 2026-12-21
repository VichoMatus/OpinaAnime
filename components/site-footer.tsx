import Link from "next/link";
import { CONTACT_EMAIL, contactLink } from "@/lib/community";

const LINK = "inline-block py-1 hover:text-fg hover:underline underline-offset-4";

const LEGAL = [
  { href: "/terminos", label: "Términos y condiciones" },
  { href: "/privacidad", label: "Política de privacidad" },
];

const SITE = [
  { href: "/", label: "Inicio" },
  { href: "/normas", label: "Normas de la comunidad" },
  { href: "/contacto", label: "Contacto" },
];

/** Pie de todo el sitio. `flush` quita el margen superior y `note` agrega una aclaración de la página. */
export default function SiteFooter({ note, flush = false }: { note?: string; flush?: boolean }) {
  return (
    <footer className={`${flush ? "" : "mt-16 "}border-t border-border bg-glass text-sm text-fg-muted backdrop-blur-xl`}>
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-[2fr_1fr_1fr_1.4fr]">
        <div>
          <Link href="/" className="flex w-fit items-center gap-2.5">
            <span
              aria-hidden="true"
              className="bg-brand flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold text-white"
            >
              OA
            </span>
            <span className="font-display font-bold text-fg">OpinaAnime</span>
          </Link>
          <p className="mt-3 max-w-xs leading-relaxed">
            Recomendaciones sinceras de anime entre amigos, en foros privados y sin spoilers.
          </p>
        </div>

        <nav aria-label="Sitio">
          <h2 className="mb-2 font-bold text-fg">Sitio</h2>
          <ul>
            {SITE.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={LINK}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Legal">
          <h2 className="mb-2 font-bold text-fg">Legal</h2>
          <ul>
            {LEGAL.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={LINK}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="mb-2 font-bold text-fg">¿Tienes una sugerencia?</h2>
          <p className="leading-relaxed">Ideas, errores o reportes llegan directo al administrador.</p>
          <a href={contactLink("Sugerencia para OpinaAnime")} className="btn btn-secondary mt-3 px-4 py-2 text-sm">
            Enviar sugerencia
          </a>
          <p className="mt-3 break-all text-fg-subtle">{CONTACT_EMAIL}</p>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto max-w-7xl space-y-1 px-4 py-5 text-xs leading-relaxed text-fg-subtle sm:px-6">
          {note && <p>{note}</p>}
          <p>
            Proyecto sin fines de lucro, sin relación con los estudios ni con MyAnimeList, AniList o GIPHY. Las portadas y
            los nombres de los animes pertenecen a sus dueños.
          </p>
          <p>© 2026 OpinaAnime</p>
        </div>
      </div>
    </footer>
  );
}
