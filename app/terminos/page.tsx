import Link from "next/link";
import LegalPage from "@/components/legal-page";
import { CONTACT_EMAIL, contactLink } from "@/lib/community";

export const metadata = {
  title: "Términos y condiciones — OpinaAnime",
  description: "Las condiciones para usar OpinaAnime y tener tu propio foro.",
};

export default function TermsPage() {
  return (
    <LegalPage title="Términos y condiciones" current="/terminos">
      <section>
        <p>
          Al crear una cuenta o usar OpinaAnime aceptas estos términos, las{" "}
          <Link href="/normas">normas de la comunidad</Link> y la <Link href="/privacidad">política de privacidad</Link>.
          Si no estás de acuerdo, no uses el sitio.
        </p>
      </section>

      <section>
        <h2>Qué es OpinaAnime</h2>
        <p>
          Un sitio gratuito y sin fines de lucro donde cada persona tiene un foro, privado o público, para que sus amigos
          le recomienden anime y lo comenten. Aquí no se pueden ver ni descargar animes.
        </p>
      </section>

      <section>
        <h2>Tu cuenta</h2>
        <ul className="space-y-1">
          <li>Debes tener 14 años o más.</li>
          <li>Entras con tu cuenta de Google. Cuídala: lo que se publique desde ella queda a tu nombre.</li>
          <li>No uses un nombre de usuario para hacerte pasar por otra persona ni uno ofensivo.</li>
          <li>Puedes dejar de usar el sitio y pedir que borremos tu cuenta cuando quieras.</li>
        </ul>
      </section>

      <section>
        <h2>Tu foro</h2>
        <ul className="space-y-1">
          <li>Tú decides a quién le das el link de invitación. Cualquiera que lo tenga puede entrar.</li>
          <li>Puedes cambiar el link, sacar miembros y borrar lo que se publique en tu foro.</li>
          <li>
            Tu foro es privado hasta que lo hagas público en Ajustes. Si lo haces, todas las personas con sesión verán sus
            animes, reseñas, comentarios y nombres, incluidos los de tus amigos: avísales antes.
          </li>
          <li>
            Que sea privado no lo deja fuera de estas reglas: el administrador del sitio puede ver y administrar todos
            los foros.
          </li>
        </ul>
      </section>

      <section>
        <h2>Lo que publicas</h2>
        <p>
          Tus recomendaciones, reseñas y comentarios siguen siendo tuyos. Nos das permiso para guardarlos y mostrarlos a
          quienes tienen acceso al foro donde los publicaste, solo para que el sitio funcione. Si su dueño lo hace
          público, son todas las personas con sesión. Tú respondes por lo que
          publicas y debes tener derecho a compartirlo.
        </p>
      </section>

      <section>
        <h2>Lo que no se permite</h2>
        <ul className="space-y-1">
          <li>Publicar contenido ilegal o que incumpla las normas de la comunidad.</li>
          <li>Compartir enlaces a copias piratas, programas maliciosos o engaños.</li>
          <li>Intentar entrar a foros o cuentas ajenas sin permiso.</li>
          <li>Sobrecargar el sitio, extraer datos en masa o usarlo para enviar publicidad.</li>
        </ul>
      </section>

      <section>
        <h2>Moderación</h2>
        <p>
          Podemos borrar contenido y suspender o eliminar cuentas que incumplan estos términos. Si crees que nos
          equivocamos, escríbenos y lo revisamos.
        </p>
      </section>

      <section>
        <h2>Portadas, nombres y derechos de autor</h2>
        <p>
          Los títulos, portadas y personajes pertenecen a sus dueños y se muestran solo para identificar cada anime. La
          información viene de MyAnimeList y AniList. OpinaAnime no está afiliado a ellos ni a ningún estudio. Si eres
          titular de algún derecho y quieres que retiremos algo, escribe a{" "}
          <a href={contactLink("Derechos de autor")}>{CONTACT_EMAIL}</a> indicando qué es y dónde aparece.
        </p>
      </section>

      <section>
        <h2>Disponibilidad y responsabilidad</h2>
        <p>
          Hacemos lo posible por mantener el sitio funcionando, pero se ofrece tal como está: puede fallar, cambiar o
          cerrar, y podría perderse contenido. En la medida que la ley lo permita, no respondemos por daños derivados de
          su uso ni por lo que publiquen otras personas. Nada de esto limita los derechos que la ley te da.
        </p>
      </section>

      <section>
        <h2>Cambios y contacto</h2>
        <p>
          Si cambiamos estos términos actualizaremos la fecha de arriba. Si sigues usando el sitio después, se aplican los
          nuevos. Para cualquier duda está la página de <Link href="/contacto">contacto</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
