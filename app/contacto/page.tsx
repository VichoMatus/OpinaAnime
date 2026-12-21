import CopyEmail from "@/components/copy-email";
import LegalPage from "@/components/legal-page";
import { CONTACT_EMAIL, contactLink } from "@/lib/community";

export const metadata = {
  title: "Contacto y sugerencias — OpinaAnime",
  description: "Envía sugerencias, errores o reportes al administrador de OpinaAnime.",
};

const TOPICS = [
  {
    title: "Tengo una sugerencia",
    text: "Algo que te gustaría que el sitio hiciera, o que hiciera mejor.",
    href: contactLink("Sugerencia para OpinaAnime", "Mi idea:\n"),
  },
  {
    title: "Algo no funciona",
    text: "Cuenta qué estabas haciendo, qué pasó y si fue en el celular o el computador.",
    href: contactLink("Error en OpinaAnime", "Qué estaba haciendo:\nQué pasó:\nCelular o computador:\n"),
  },
  {
    title: "Quiero reportar a alguien o algo",
    text: "Si es un comentario, usa “Reportar” debajo de él. Para lo demás, di en qué foro fue y quién lo publicó. No le contaremos quién lo reportó.",
    href: contactLink("Reporte de contenido", "Foro:\nUsuario:\nQué pasó:\n"),
  },
  {
    title: "Mi cuenta o mis datos",
    text: "Para pedir una copia, corregirlos o borrar tu cuenta. Escribe desde el correo con el que entras.",
    href: contactLink("Solicitud sobre mis datos", "Mi nombre de usuario:\nQué necesito:\n"),
  },
];

export default function ContactPage() {
  return (
    <LegalPage title="Contacto y sugerencias" current="/contacto" dated={false}>
      <section>
        <p>Elige un tema y se abrirá tu correo con el mensaje empezado. Le llega directo al administrador del sitio.</p>
      </section>

      <ul className="divide-y divide-border border-y border-border">
        {TOPICS.map((topic) => (
          <li key={topic.title} className="!ml-0 !list-none">
            <a href={topic.href} className="group block py-4">
              <span className="font-bold text-fg group-hover:text-primary group-hover:underline underline-offset-4">
                {topic.title}
              </span>
              <span className="mt-1 block text-sm">{topic.text}</span>
            </a>
          </li>
        ))}
      </ul>

      <section>
        <h2>¿No se abrió tu correo?</h2>
        <p>Copia la dirección y escríbenos desde donde prefieras.</p>
        <p className="mt-3 flex flex-wrap items-center gap-3">
          <span className="break-all font-semibold text-fg">{CONTACT_EMAIL}</span>
          <CopyEmail />
        </p>
      </section>
    </LegalPage>
  );
}
