// Migración de "un solo foro" a "un foro por usuario".
// Todo lo que existe pasa al foro del dueño y los demás usuarios quedan como miembros.
//
//   node scripts/migrate-forums.mjs --owner-email <correo>                          → simulación (no escribe nada)
//   node scripts/migrate-forums.mjs --owner-email <correo> --confirm                → aplica en la BD de .env.local
//   node --env-file=.env scripts/migrate-forums.mjs --owner-email <correo>          → simulación contra la BD de .env (PRODUCCIÓN)
//   node --env-file=.env scripts/migrate-forums.mjs --owner-email <correo> --confirm
//
// Opciones: --owner-email <correo> (obligatorio: dueño del foro existente, que no tiene por qué ser el admin),
//           --username <nombre> (por defecto "vixomatu").
// Se puede repetir sin riesgo: si la BD ya tiene foros por usuario, no hace nada.
// Úsalo EN LUGAR de `prisma db push` en una BD con datos, y antes de desplegar el código nuevo.
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";

const { values: options } = parseArgs({
  options: {
    "owner-email": { type: "string" },
    username: { type: "string", default: "vixomatu" },
    confirm: { type: "boolean", default: false },
  },
});

// Lo ya exportado (o --env-file) tiene prioridad. .env.local se carga antes que @prisma/client,
// que al importarse carga .env (producción) para las variables que falten.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { PrismaClient } = await import("@prisma/client");

const url = process.env.POSTGRES_URL_NON_POOLING;
const clean = (value) => (value ?? "").trim().replace(/^["']|["']$/g, "").trim().toLowerCase();
const ownerEmail = clean(options["owner-email"]);
const username = options.username.trim().toLowerCase();

function fail(message) {
  console.error(`[migrar-foros] ${message}`);
  process.exit(1);
}
if (!url) fail("Falta POSTGRES_URL_NON_POOLING.");
if (!ownerEmail) fail("Falta --owner-email: el correo de la cuenta que se queda con el foro existente.");
if (!/^[a-z0-9_]{3,20}$/.test(username)) fail("--username debe tener de 3 a 20 letras sin tilde, números o guion bajo.");

// Mismo SQL que genera Prisma para prisma/schema.prisma; ownerId se vuelve obligatorio tras rellenarlo.
const PREPARE = [
  `ALTER TABLE "User" ADD COLUMN "inviteCode" TEXT, ADD COLUMN "username" TEXT`,
  `ALTER TABLE "Recommendation" ADD COLUMN "ownerId" TEXT, ADD COLUMN "score" INTEGER`,
  `CREATE TABLE "Membership" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ownerId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
  )`,
];
const FINISH = [
  `ALTER TABLE "Recommendation" ALTER COLUMN "ownerId" SET NOT NULL`,
  `DROP INDEX "Recommendation_mal_id_key"`,
  `CREATE INDEX "Membership_memberId_idx" ON "Membership"("memberId")`,
  `CREATE UNIQUE INDEX "Membership_ownerId_memberId_key" ON "Membership"("ownerId", "memberId")`,
  `CREATE UNIQUE INDEX "User_username_key" ON "User"("username")`,
  `CREATE UNIQUE INDEX "User_inviteCode_key" ON "User"("inviteCode")`,
  `CREATE UNIQUE INDEX "Recommendation_ownerId_mal_id_key" ON "Recommendation"("ownerId", "mal_id")`,
  `ALTER TABLE "Membership" ADD CONSTRAINT "Membership_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
  `ALTER TABLE "Membership" ADD CONSTRAINT "Membership_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
  `ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
];

const prisma = new PrismaClient({ datasourceUrl: url });

async function main() {
  const { host, pathname } = new URL(url);
  console.log(`[migrar-foros] Base de datos: ${host}${pathname}`);

  // Marcas del esquema nuevo. Como todo va en una transacción, o están todas o ninguna.
  const [{ found }] = await prisma.$queryRaw`
    SELECT (
      (SELECT count(*) FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND (table_name, column_name) IN (('User', 'username'), ('User', 'inviteCode'), ('Recommendation', 'ownerId')))
      + (SELECT count(*) FROM information_schema.tables
        WHERE table_schema = current_schema() AND table_name = 'Membership')
    )::int AS found`;
  if (found === 4) {
    console.log("[migrar-foros] Esta base ya tiene foros por usuario. No hay nada que hacer.");
    return;
  }
  if (found > 0) throw new Error("El esquema está a medio migrar (¿un `db push` parcial?). Revísalo a mano; no se cambió nada.");

  const [owner] = await prisma.$queryRaw`SELECT "id" FROM "User" WHERE lower("email") = ${ownerEmail}`;
  if (!owner) throw new Error(`No existe un usuario con el correo ${ownerEmail}. No se cambió nada.`);

  const [counts] = await prisma.$queryRaw`
    SELECT (SELECT count(*) FROM "User")::int AS users, (SELECT count(*) FROM "Recommendation")::int AS items`;
  console.log(`[migrar-foros] Dueño: ${ownerEmail} → /foro/${username}`);
  console.log(`[migrar-foros] Animes que pasan a su foro: ${counts.items}`);
  console.log(`[migrar-foros] Usuarios que quedan como miembros: ${counts.users - 1}`);

  if (!options.confirm) {
    console.log("[migrar-foros] Simulación: no se escribió nada. Repite con --confirm para aplicar.");
    return;
  }

  const result = await prisma.$transaction(
    async (tx) => {
      for (const sql of PREPARE) await tx.$executeRawUnsafe(sql);
      const items = await tx.$executeRaw`UPDATE "Recommendation" SET "ownerId" = ${owner.id}`;
      const inviteCode = randomBytes(12).toString("base64url");
      await tx.$executeRaw`UPDATE "User" SET "username" = ${username}, "inviteCode" = ${inviteCode} WHERE "id" = ${owner.id}`;
      const members = await tx.$executeRaw`
        INSERT INTO "Membership" ("id", "ownerId", "memberId")
        SELECT gen_random_uuid()::text, ${owner.id}, "id" FROM "User" WHERE "id" <> ${owner.id}`;
      for (const sql of FINISH) await tx.$executeRawUnsafe(sql);
      return { items, members };
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
  console.log(`[migrar-foros] Listo: ${result.items} animes en el foro y ${result.members} miembros.`);
}

main()
  .catch((error) => {
    console.error(`[migrar-foros] ERROR: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
