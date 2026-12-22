import { expect, request as playwrightRequest, test, type APIRequestContext, type Page } from "@playwright/test";

// Foros por usuario. Usuarios de `npm run db:seed:e2e`: tester (dueño), mika (miembro de tester),
// intruso (sin invitación) y e2e-new (sin nombre de usuario).
const PASSWORD = "e2e-password-123";
const EMAILS = {
  tester: "e2e@opinaanime.test",
  mika: "e2e-friend@opinaanime.test",
  intruso: "e2e-outsider@opinaanime.test",
  nuevo: "e2e-new@opinaanime.test",
  admin: "e2e-admin@opinaanime.test",
};
const RATIONALE = "Una recomendación de prueba con suficiente detalle para superar el mínimo exigido.";
const IMAGE = "https://cdn.myanimelist.net/images/anime/1015/138006.jpg";

async function apiAs(baseURL: string, email: string): Promise<APIRequestContext> {
  const api = await playwrightRequest.newContext({ baseURL });
  const { csrfToken } = await (await api.get("/api/auth/csrf")).json();
  await api.post("/api/auth/callback/credentials", { form: { csrfToken, email, password: PASSWORD, json: "true" } });
  const session = await (await api.get("/api/auth/session")).json();
  expect(session.user?.email).toBe(email);
  return api;
}

async function login(page: Page, email: string) {
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator('input[name="password"]').press("Enter");
}

test("un foro privado no se puede ver ni modificar sin invitación", async ({ baseURL }) => {
  const owner = await apiAs(baseURL!, EMAILS.tester);
  const outsider = await apiAs(baseURL!, EMAILS.intruso);
  const ownerId = (await (await owner.get("/api/auth/session")).json()).user.id;
  const title = `Privado ${Date.now()}`;
  const created = await owner.post("/api/recommendations", { data: { title, imageUrl: IMAGE, status: "WATCHING" } });
  expect(created.status()).toBe(201);
  const { id } = await created.json();

  const page = await outsider.get("/foro/tester");
  const html = await page.text();
  expect(html).toContain("Este foro es privado");
  expect(html).not.toContain(title);
  expect(await (await outsider.get(`/anime/${id}`)).text()).not.toContain(title);

  const url = `/api/recommendations/${id}`;
  expect((await outsider.patch(url, { data: { tier: "E" } })).status()).toBe(404);
  expect((await outsider.delete(url)).status()).toBe(404);
  expect((await outsider.post(`${url}/vote`)).status()).toBe(404);
  expect((await outsider.post(`${url}/dislike`, { data: { body: "x".repeat(30) } })).status()).toBe(404);
  expect((await outsider.delete(`${url}/dislike`)).status()).toBe(404);
  expect((await outsider.post(`${url}/comments`, { data: { body: "hola" } })).status()).toBe(404);
  expect((await outsider.get(`/api/recommendations/check?forumId=${ownerId}&title=x`)).status()).toBe(404);
  expect(
    (await outsider.post("/api/recommendations", { data: { forumId: ownerId, title, imageUrl: IMAGE, rationale: RATIONALE } })).status(),
  ).toBe(403);
  expect(
    (await outsider.post("/api/recommendations/reorder-tier", { data: { items: [{ id, tier: "E", tierOrder: 0 }] } })).status(),
  ).toBe(403);

  expect((await owner.delete(url)).status()).toBe(200);
});

test("un miembro recomienda, pero solo el dueño cambia estado, tier y nota", async ({ baseURL }) => {
  const owner = await apiAs(baseURL!, EMAILS.tester);
  const member = await apiAs(baseURL!, EMAILS.mika);
  const ownerId = (await (await owner.get("/api/auth/session")).json()).user.id;
  const mal_id = 900_000_000 + (Date.now() % 90_000_000);
  const data = { forumId: ownerId, title: `Recomendado ${mal_id}`, imageUrl: IMAGE, rationale: RATIONALE, mal_id };

  const created = await member.post("/api/recommendations", { data });
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  const url = `/api/recommendations/${id}`;

  // Repetido en el mismo foro no; en otro foro sí.
  expect((await member.post("/api/recommendations", { data })).status()).toBe(409);
  const own = await member.post("/api/recommendations", { data: { ...data, forumId: undefined, tier: "A", score: 9 } });
  expect(own.status()).toBe(201);
  const ownAnime = await own.json();
  expect(ownAnime).toMatchObject({ status: "COMPLETED", tier: "A", score: 9 });

  expect((await member.patch(url, { data: { tier: "S" } })).status()).toBe(403);
  expect((await owner.patch(url, { data: { score: 11 } })).status()).toBe(400);
  expect((await owner.patch(url, { data: { status: "COMPLETED" } })).status()).toBe(400);
  const done = await owner.patch(url, { data: { status: "COMPLETED", adminReview: "Muy bueno", tier: "S", score: 10 } });
  expect(done.status()).toBe(200);

  // Los correos no llegan a los demás miembros.
  const html = await (await member.get(`/anime/${id}`)).text();
  expect(html).toContain("Muy bueno");
  expect(html).not.toContain(EMAILS.tester);
  expect(await (await member.get("/foro/tester")).text()).not.toContain(EMAILS.tester);

  await owner.delete(url);
  await member.delete(`/api/recommendations/${ownAnime.id}`);
});

test("el link de invitación hace entrar y, al expulsar, deja de servir", async ({ page, baseURL }) => {
  const owner = await apiAs(baseURL!, EMAILS.mika);
  const ownerId = (await (await owner.get("/api/auth/session")).json()).user.id;
  const outsider = await apiAs(baseURL!, EMAILS.intruso);
  const outsiderId = (await (await outsider.get("/api/auth/session")).json()).user.id;
  const { inviteCode } = await (await owner.post("/api/forums/invite")).json();

  // Sin sesión: pasa por el login y termina dentro del foro.
  await page.goto(`/unirse/${inviteCode}`);
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);
  await expect(page.getByText("Te invitaron a un foro")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await login(page, EMAILS.intruso);
  await expect(page).toHaveURL(/\/foro\/mika$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { level: 1, name: /Recomiéndale algo a mika/ })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Foros" }).getByRole("link", { name: /mika/ })).toBeVisible();

  // Un miembro no puede expulsar a otro.
  expect((await outsider.delete(`/api/forums/${ownerId}/members/${ownerId}`)).status()).toBe(403);

  expect((await owner.delete(`/api/forums/${ownerId}/members/${outsiderId}`)).status()).toBe(200);
  expect((await outsider.post("/api/forums/join", { data: { code: inviteCode } })).status()).toBe(404);
  await page.goto("/foro/mika");
  await expect(page.getByRole("heading", { name: "Este foro es privado" })).toBeVisible();
});

test("un invitado nuevo elige nombre de usuario, entra al foro del amigo y puede saltar los animes", async ({ page }) => {
  // El usuario "nuevo" queda con nombre tras la primera pasada: `npm run db:seed:e2e` lo reinicia.
  await page.goto("/unirse/e2e-invite-tester");
  await page.waitForLoadState("networkidle");
  await login(page, EMAILS.nuevo);
  const input = page.getByLabel("Nombre de usuario");
  await expect(input.or(page.getByRole("heading", { level: 1, name: /Recomiéndale algo a tester/ }))).toBeVisible({ timeout: 30_000 });
  test.skip(!(await input.isVisible()), "Ya tiene nombre de usuario; vuelve a sembrar para repetir.");

  await input.fill("tester");
  await input.press("Enter");
  await expect(page.getByText("Marca la casilla para aceptar los términos y condiciones.")).toBeVisible();
  expect((await page.request.patch("/api/profile", { data: { username: "nuevo_e2e" } })).status()).toBe(400);
  await page.getByRole("checkbox", { name: /acepto los términos/ }).check();
  await input.press("Enter");
  await expect(page.getByText("Ese nombre de usuario ya está ocupado.")).toBeVisible();
  await input.fill("nuevo_e2e");
  await input.press("Enter");
  await page.getByRole("button", { name: "Saltar por ahora" }).click();
  await expect(page).toHaveURL(/\/foro\/tester$/, { timeout: 30_000 });
  await page.getByRole("link", { name: /Mi foro/ }).click();
  await expect(page.getByRole("heading", { name: "Invitar a mi foro" })).toBeVisible();
});

test("un comentario reportado le llega solo al admin, que lo descarta o lo elimina", async ({ page, baseURL }) => {
  const owner = await apiAs(baseURL!, EMAILS.tester);
  const member = await apiAs(baseURL!, EMAILS.mika);
  const outsider = await apiAs(baseURL!, EMAILS.intruso);
  const title = `Con reporte ${Date.now()}`;
  const { id } = await (await owner.post("/api/recommendations", { data: { title, imageUrl: IMAGE, status: "WATCHING" } })).json();
  const comment = async (body: string) =>
    (await (await owner.post(`/api/recommendations/${id}/comments`, { data: { body } })).json()).id as string;
  const first = await comment(`Primero ${title}`);
  await comment(`Segundo ${title}`);

  const data = { reason: "abuse" };
  expect((await outsider.post(`/api/comments/${first}/report`, { data })).status()).toBe(404);
  expect((await owner.post(`/api/comments/${first}/report`, { data })).status()).toBe(400);
  expect((await member.post(`/api/comments/${first}/report`, { data: { reason: "nada" } })).status()).toBe(400);
  expect((await member.post(`/api/comments/${first}/report`, { data })).status()).toBe(201);
  expect((await member.post(`/api/comments/${first}/report`, { data })).status()).toBe(409);
  expect((await owner.get("/api/admin/reports")).status()).toBe(403);
  expect((await member.delete(`/api/admin/reports/${first}`)).status()).toBe(403);

  // El segundo se reporta desde la página.
  await page.goto(`/login?callbackUrl=/anime/${id}`);
  await page.waitForLoadState("networkidle");
  await login(page, EMAILS.mika);
  const message = page.getByRole("article").filter({ hasText: `Segundo ${title}` });
  await message.getByRole("button", { name: "Reportar" }).click({ timeout: 30_000 });
  await message.getByLabel("¿Por qué lo reportas?").selectOption({ label: "Spoiler sin avisar" });
  await message.getByLabel("Detalles (opcional)").fill("Cuenta el final");
  await message.getByRole("button", { name: "Enviar reporte" }).click();
  await expect(message.getByText("Reporte enviado.")).toBeVisible();

  await page.context().clearCookies();
  await page.goto("/login?callbackUrl=/admin");
  await page.waitForLoadState("networkidle");
  await login(page, EMAILS.admin);
  const row = (text: string) => page.getByRole("listitem").filter({ hasText: `${text} ${title}` });
  await expect(row("Segundo").first()).toContainText("Cuenta el final", { timeout: 30_000 });
  const menu = page.getByRole("button", { name: /^Menú/ });
  if (await menu.isVisible()) await menu.click();
  await expect(page.getByRole("link", { name: /Panel admin \d+ reporte/ })).toBeVisible();

  await row("Primero").getByRole("button", { name: "Descartar reporte" }).click();
  await expect(page.getByText("Reporte descartado.")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await row("Segundo").getByRole("button", { name: "Eliminar comentario" }).click();
  await expect(page.getByText("Comentario eliminado.")).toBeVisible();

  const html = await (await member.get(`/anime/${id}`)).text();
  expect(html).toContain(`Primero ${title}`);
  expect(html).not.toContain(`Segundo ${title}`);
  await owner.delete(`/api/recommendations/${id}`);
});

test("cada quien ve su rol en el foro y solo el dueño y el admin del sitio lo administran", async ({ page }) => {
  for (const [email, role, controls] of [
    [EMAILS.tester, "Tu foro privado · tú lo administras", true],
    [EMAILS.admin, "Foro de tester · lo administras como admin del sitio", true],
    [EMAILS.mika, "Foro de tester · eres miembro", false],
  ] as const) {
    await page.context().clearCookies();
    await page.goto("/login?callbackUrl=/foro/tester");
    await page.waitForLoadState("networkidle");
    await login(page, email);
    await expect(page.getByText(role)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("link", { name: "Administrar mi foro" })).toHaveCount(email === EMAILS.tester ? 1 : 0);
    await expect(page.getByRole("heading", { name: /^Invitar (a mi foro|al foro de tester)$/ })).toHaveCount(controls ? 1 : 0);
  }
});

test("un miembro de otro foro administra el suyo aunque esté vacío, y el admin del sitio administra ambos", async ({ page, baseURL }) => {
  const mika = await apiAs(baseURL!, EMAILS.mika);
  const tester = await apiAs(baseURL!, EMAILS.tester);
  const admin = await apiAs(baseURL!, EMAILS.admin);
  const outsider = await apiAs(baseURL!, EMAILS.intruso);
  const idOf = async (api: APIRequestContext) => (await (await api.get("/api/auth/session")).json()).user.id as string;

  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await login(page, EMAILS.mika);
  await expect(page.getByText("Tu foro privado · tú lo administras")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Agregar un anime" })).toBeVisible();

  const title = `Propio ${Date.now()}`;
  const { id } = await (await mika.post("/api/recommendations", { data: { title, imageUrl: IMAGE, status: "WATCHING" } })).json();
  const url = `/api/recommendations/${id}`;
  await page.goto(`/anime/${id}`);
  await page.getByRole("combobox", { name: `Cambiar estado de ${title}` }).selectOption("COMPLETED");
  await page.getByRole("combobox", { name: `Cambiar Tier de ${title}` }).selectOption("A");
  await expect.poll(async () => (await (await mika.patch(url, { data: {} })).json()).tier).toBe("A");

  // El dueño de otro foro no puede; el admin del sitio sí.
  expect((await tester.patch(url, { data: { tier: "E" } })).status()).toBe(404);
  expect((await admin.patch(url, { data: { tier: "S", score: 8 } })).status()).toBe(200);
  const order = { data: { items: [{ id, tier: "B", tierOrder: 0 }] } };
  expect((await tester.post("/api/recommendations/reorder-tier", order)).status()).toBe(403);
  expect((await admin.post("/api/recommendations/reorder-tier", order)).status()).toBe(200);

  // El admin expulsa a un miembro de un foro ajeno.
  const { inviteCode } = await (await mika.post("/api/forums/invite")).json();
  expect((await outsider.post("/api/forums/join", { data: { code: inviteCode } })).ok()).toBe(true);
  const membership = `/api/forums/${await idOf(mika)}/members/${await idOf(outsider)}`;
  expect((await tester.delete(membership)).status()).toBe(403);
  expect((await admin.delete(membership)).status()).toBe(200);
  expect((await outsider.get(url.replace("/api/recommendations", "/anime"))).status()).toBe(404);
  expect((await mika.delete(url)).status()).toBe(200);
});

test("la cabecera lleva al inicio y a la lista de foros", async ({ page }) => {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await login(page, EMAILS.mika);
  const nav = page.getByRole("navigation", { name: "Principal" });
  await nav.getByRole("link", { name: "Foros" }).click({ timeout: 30_000 });
  await expect(page.getByRole("heading", { level: 1, name: "Foros" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Los demás foros del sitio" })).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("link", { name: /intruso/ })).toHaveCount(0);
  await page.getByRole("main").getByRole("link", { name: /tester/ }).click();
  await expect(page).toHaveURL(/\/foro\/tester$/);
  await nav.getByRole("link", { name: "Inicio" }).click();
  await expect(page.getByText("Tu foro privado · tú lo administras")).toBeVisible();

  await page.context().clearCookies();
  await page.goto("/login?callbackUrl=/foros");
  await page.waitForLoadState("networkidle");
  await login(page, EMAILS.admin);
  await expect(page.getByRole("heading", { name: /Los demás foros del sitio/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("main").getByRole("link", { name: /intruso/ })).toBeVisible();
});
