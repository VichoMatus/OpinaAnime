import LegalPage from "@/components/legal-page";
import { CONTACT_EMAIL, contactLink } from "@/lib/community";

export const metadata = {
  title: "Normas de la comunidad — OpinaAnime",
  description: "Cómo convivir en los foros de OpinaAnime.",
};

export default function RulesPage() {
  return (
    <LegalPage title="Normas de la comunidad" current="/normas">
      <section>
        <p>
          Discutir sobre anime es la gracia del sitio. Estas normas valen en todos los foros, y cada dueño puede sumar las
          suyas en el propio.
        </p>
      </section>

      <section>
        <h2>Critica el anime, no a la persona</h2>
        <p>
          Puedes odiar la serie favorita de alguien y decirlo. Lo que no se acepta son los insultos personales, el acoso,
          las amenazas ni el odio por origen, género, orientación, religión o discapacidad.
        </p>
      </section>

      <section>
        <h2>No arruines la historia</h2>
        <p>Avisa antes de contar un spoiler, sobre todo si el dueño del foro todavía no termina la serie.</p>
      </section>

      <section>
        <h2>Da razones</h2>
        <p>Cuando recomiendes algo o marques que no te gusta, explica por qué. Una razón ayuda más que un “véanlo”.</p>
      </section>

      <section>
        <h2>Lo que se borra siempre</h2>
        <ul className="space-y-1">
          <li>Contenido sexual explícito y cualquier contenido que sexualice a menores, aunque sea dibujado.</li>
          <li>Violencia real explícita o contenido que anime a hacerse daño.</li>
          <li>Datos personales de otras personas publicados sin su permiso.</li>
          <li>Publicidad, engaños y enlaces a copias piratas.</li>
        </ul>
      </section>

      <section>
        <h2>Respeta lo privado</h2>
        <p>
          Los foros son entre amigos. No compartas fuera lo que otros escriben ahí ni pases el link de invitación sin que
          el dueño lo sepa.
        </p>
      </section>

      <section>
        <h2>Si alguien no cumple</h2>
        <p>
          Usa “Reportar” debajo del comentario y lo revisará el administrador del sitio. El dueño del foro también puede
          borrar publicaciones y sacar miembros. Para cualquier otro problema, escribe a <a href={contactLink("Reporte de contenido", "Foro:\nUsuario:\nQué pasó:\n")}>{CONTACT_EMAIL}</a>.
          Según la gravedad, se borra el contenido, se suspende la cuenta o se elimina.
        </p>
      </section>
    </LegalPage>
  );
}
