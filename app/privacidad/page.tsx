import Link from "next/link";
import LegalPage from "@/components/legal-page";
import { CONTACT_EMAIL, contactLink } from "@/lib/community";

export const metadata = {
  title: "Política de privacidad — OpinaAnime",
  description: "Qué datos guarda OpinaAnime, para qué los usa y cómo pedir que se borren.",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Política de privacidad" current="/privacidad">
      <section>
        <p>
          OpinaAnime es un sitio sin fines de lucro donde cada persona tiene su propio foro para que sus amigos le
          recomienden y comenten anime. Los foros son privados, salvo que su dueño decida hacer público el suyo.
          Esta página explica qué datos guardamos, para qué los usamos y qué puedes hacer con ellos.
        </p>
      </section>

      <section>
        <h2>Qué datos guardamos</h2>
        <ul className="space-y-1">
          <li>
            <strong className="text-fg">Datos de tu cuenta:</strong> tu nombre y tu correo electrónico. Si entras con
            Google, recibimos solo tu nombre, tu correo y tu foto de perfil; nunca tu contraseña de Google ni acceso a
            tu correo, archivos o contactos.
          </li>
          <li>
            <strong className="text-fg">Tu nombre de usuario:</strong> el que eliges al entrar por primera vez y puedes
            cambiar después.
          </li>
          <li>
            <strong className="text-fg">Lo que publicas:</strong> los animes de tu foro con su estado, tier, nota y
            reseña, además de tus recomendaciones, comentarios, respuestas, GIFs y votos.
          </li>
          <li>
            <strong className="text-fg">Tus foros:</strong> a cuáles perteneces, quiénes son miembros del tuyo y si lo
            hiciste público.
          </li>
          <li>
            <strong className="text-fg">Reportes y aceptación:</strong> los comentarios que reportas, con su motivo, y la
            fecha en que aceptaste los términos. Solo el administrador del sitio ve quién hizo un reporte.
          </li>
          <li>
            <strong className="text-fg">Cookies de sesión:</strong> una cookie necesaria para mantener tu sesión
            iniciada. No usamos cookies de publicidad ni de seguimiento.
          </li>
        </ul>
      </section>

      <section>
        <h2>Para qué los usamos</h2>
        <p>
          Solo para que el sitio funcione: identificarte al iniciar sesión, mostrar tu nombre de usuario junto a lo que
          publicas y moderar el contenido. No vendemos, alquilamos ni compartimos tus datos con terceros con fines
          comerciales, y no mostramos publicidad.
        </p>
      </section>

      <section>
        <h2>Servicios que usamos</h2>
        <ul className="space-y-1">
          <li>Vercel, para alojar la página.</li>
          <li>Neon, para la base de datos donde se guardan las cuentas y publicaciones.</li>
          <li>Google, para iniciar sesión con tu cuenta de Google.</li>
          <li>GIPHY, para buscar GIFs: solo recibe el texto que escribes en el buscador de GIFs.</li>
          <li>
            MyAnimeList (a través de Jikan) y AniList, para buscar animes: reciben el texto que escribes en los
            buscadores de animes y los filtros que eliges en Explorar.
          </li>
        </ul>
        <p className="mt-3">
          Las portadas y los GIFs se cargan desde los servidores de esos servicios. Al mostrarlos, tu navegador se conecta
          con ellos y, como en cualquier sitio web, pueden ver tu dirección IP. Estos servicios pueden guardar o procesar
          datos fuera de tu país y cada uno tiene su propia política de privacidad.
        </p>
      </section>

      <section>
        <h2>Quién puede ver tu foro y tus datos</h2>
        <ul className="space-y-1">
          <li>
            <strong className="text-fg">Las personas invitadas:</strong> tu foro empieza siendo privado y solo entra
            quien use tu link de invitación. Ven tu nombre de usuario y lo que se publica ahí. Puedes cambiar el link o
            expulsar a alguien cuando quieras.
          </li>
          <li>
            <strong className="text-fg">Todas las personas con cuenta, si el foro es público:</strong> el dueño puede
            hacerlo público en Ajustes y volver atrás cuando quiera. Mientras lo sea, cualquiera que inicie sesión ve sus
            animes, reseñas, comentarios y los nombres de quienes publicaron, aunque lo hayan hecho cuando era privado.
            Solo las personas invitadas pueden recomendar, comentar o votar.
          </li>
          <li>
            <strong className="text-fg">Lo que publicas en el foro de otra persona:</strong> su dueño decide si es privado
            o público. Si no quieres que algo tuyo se vea ahí, pídele que lo borre o escríbenos.
          </li>
          <li>
            <strong className="text-fg">El administrador del sitio:</strong> puede ver y administrar todos los foros,
            incluidos los privados. También ve los nombres y correos de las cuentas.
          </li>
          <li>
            <strong className="text-fg">Tu correo:</strong> nunca se muestra a otros usuarios. Si todavía no eliges un
            nombre de usuario, en su lugar se muestra el nombre de tu cuenta.
          </li>
        </ul>
      </section>

      <section>
        <h2>Tus derechos sobre tus datos</h2>
        <p>
          Puedes pedir una copia de tus datos, corregirlos, borrarlos u oponerte a que los usemos. Tu nombre de usuario lo
          cambias tú en Ajustes; para lo demás escribe a{" "}
          <a href={contactLink("Solicitud sobre mis datos")}>{CONTACT_EMAIL}</a> desde el correo de tu cuenta, para
          confirmar que eres tú.
        </p>
      </section>

      <section>
        <h2>Cuánto tiempo los guardamos</h2>
        <p>
          Mientras tengas tu cuenta. Si pides borrarla, se elimina de la base de datos del sitio; puede quedar por un
          tiempo en copias de respaldo, que solo se usan para recuperar el sitio si algo falla.
        </p>
      </section>

      <section>
        <h2>Menores de edad</h2>
        <p>
          OpinaAnime es para personas de 14 años o más. Si crees que alguien menor de esa edad creó una cuenta, avísanos y
          la eliminaremos.
        </p>
      </section>

      <section>
        <h2>Cómo borrar tus datos</h2>
        <p>
          Puedes pedir en cualquier momento que eliminemos tu cuenta, escribiendo al correo de contacto. Al eliminarla se
          borran tu cuenta, todo lo que publicaste y tu foro completo, incluido lo que otras personas publicaron en él.
          También puedes quitarle el acceso a OpinaAnime desde{" "}
          <a
            href="https://myaccount.google.com/permissions"
            target="_blank"
            rel="noopener noreferrer"
          >
            los permisos de tu cuenta de Google
          </a>
          .
        </p>
      </section>

      <section>
        <h2>Cambios a esta política</h2>
        <p>
          Si cambiamos esta política actualizaremos la fecha de arriba. Si tienes dudas, escríbenos desde la página de{" "}
          <Link href="/contacto">contacto</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
