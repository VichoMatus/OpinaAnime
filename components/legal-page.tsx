import Link from "next/link";
import type { ReactNode } from "react";
import SiteFooter from "@/components/site-footer";

const UPDATED = "21 de diciembre de 2026";

const PAGES = [
  { href: "/terminos", label: "Términos" },
  { href: "/privacidad", label: "Privacidad" },
  { href: "/normas", label: "Normas" },
  { href: "/contacto", label: "Contacto" },
];

/** Marco común de términos, privacidad, normas y contacto. */
export default function LegalPage({
  title,
  current,
  dated = true,
  children,
}: {
  title: string;
  current: string;
  dated?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col text-fg">
      <main className="flex-1 px-4 pt-10 sm:px-6 sm:pt-16">
        <article className="card mx-auto max-w-3xl p-6 sm:p-10">
          <Link href="/" className="text-sm font-semibold text-primary hover:underline">
            Volver a OpinaAnime
          </Link>
          <nav aria-label="Información del sitio" className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {PAGES.map((page) => (
              <Link
                key={page.href}
                href={page.href}
                aria-current={page.href === current ? "page" : undefined}
                className="text-fg-muted hover:text-fg aria-[current=page]:font-bold aria-[current=page]:text-fg aria-[current=page]:underline underline-offset-8"
              >
                {page.label}
              </Link>
            ))}
          </nav>

          <h1 className="mt-8 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
          {dated && <p className="mt-2 text-sm text-fg-subtle">Última actualización: {UPDATED}</p>}

          <div className="mt-8 space-y-8 text-base leading-relaxed text-fg-muted [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-extrabold [&_h2]:text-fg [&_li]:ml-5 [&_li]:list-disc [&_section_a]:font-semibold [&_section_a]:text-primary [&_section_a]:underline [&_section_a]:underline-offset-4">
            {children}
          </div>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
