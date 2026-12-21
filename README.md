# OpinaAnime

Foros privados para recomendar, debatir y ordenar animes entre amigos.

## Cómo funciona

- Quien llega sin sesión ve la portada, con una Tier List de prueba.
- Cada persona entra con Google, elige un nombre de usuario y obtiene **su propio foro** en `/foro/<usuario>`.
- En su foro lleva los animes que vio, ve o verá, con estado, tier, nota (1–10) y reseña. Los agrega uno mismo o los recomiendan sus amigos.
- Los foros son privados: se entra con el link de invitación del dueño (`/unirse/<código>`). El dueño puede renovar el link y expulsar miembros; al expulsar a alguien, el link se renueva solo.
- El dueño administra su foro. Los usuarios con rol `ADMIN` administran el sitio: ven todos los foros desde `/admin`, borran contenido y gestionan cuentas.

## Instalación

```bash
npm install
# Crea .env con las variables de la sección siguiente
docker compose up -d
npm run db:push
npm run dev
```

Abre `http://localhost:3000`. El login es solo con Google (`GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`). La cuenta de `OWNER_EMAILS` (`lib/admin.ts`) es la administradora del sitio: ve y administra todos los foros. Cada usuario administra solo el suyo.

## Despliegue en Vercel

Configura `POSTGRES_PRISMA_URL` y `POSTGRES_URL_NON_POOLING` (conexión con pool y directa a PostgreSQL), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GIPHY_API_KEY` (opcional), `NEXTAUTH_URL` con el dominio de producción y `NEXTAUTH_SECRET` con un secreto seguro. Ejecuta `npm run db:push` contra una base remota vacía antes del primer uso.

## Actualizar una base de datos anterior a los foros por usuario

Ejecuta la migración **antes** de desplegar el código nuevo, y no uses `db:push` directamente sobre una base con datos: fallaría al agregar la columna obligatoria del dueño.

```bash
# Producción (.env): simulación y luego aplicar
node --env-file=.env scripts/migrate-forums.mjs --owner-email <correo>
node --env-file=.env scripts/migrate-forums.mjs --owner-email <correo> --confirm

# Local (.env.local)
node scripts/migrate-forums.mjs --owner-email <correo> --confirm
```

Comprueba el servidor que imprime la simulación antes de usar `--confirm`. Despliega **justo después** de migrar: hasta entonces la versión anterior no podrá publicar recomendaciones, y quien cree su cuenta en ese intervalo tendrá que entrar con el link de invitación.

Todo lo existente pasa a ser el foro de la cuenta indicada en `--owner-email` (no tiene por qué ser la del admin), con el nombre de `--username`, y los demás usuarios quedan como miembros.
