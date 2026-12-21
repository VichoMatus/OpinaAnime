import { expect, request as playwrightRequest, test, type Page } from "@playwright/test";

// Usuario normal (no admin) sembrado por `npm run db:seed:e2e`; entra con el acceso de prueba.
async function registerAndLogin(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill("e2e-friend@opinaanime.test");
  await page.locator('input[name="password"]').fill("e2e-password-123");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page).toHaveURL("/", { timeout: 30_000 });
  // Mika es miembro del foro de tester.
  await page.goto("/foro/tester");
}

test("un usuario normal ve el título para recomendar y la categoría Recomendaciones por defecto", async ({ page }) => {
  await registerAndLogin(page);
  await expect(
    page.getByRole("heading", { level: 1, name: "Recomiéndale algo a tester y únete al debate" }),
  ).toBeVisible();
  await expect(page.getByText("Ordenadas por más me gusta")).toBeVisible();
  // No quedan emojis decorativos en el diseño (header y portada); el contenido de los usuarios puede tenerlos.
  const chrome = (await page.locator("header").innerText()) + (await page.locator("main > section").first().innerText());
  expect(chrome).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
});

test("la categoría Recientes muestra las recomendaciones de la más nueva a la más antigua", async ({ page }) => {
  await registerAndLogin(page);
  await page.getByRole("button", { name: /^Recientes/ }).click();
  await expect(page.getByText("Ordenadas de la más nueva a la más antigua")).toBeVisible();
  await expect(page.getByRole("link", { name: /entrar al debate/i }).first()).toBeVisible();
});

test("las recomendaciones exigen un mínimo de caracteres", async ({ page, baseURL }) => {
  await registerAndLogin(page);
  // El foro propio no exige motivo; el de otro sí. El id del foro es el de su dueño.
  const owner = await playwrightRequest.newContext({ baseURL });
  const { csrfToken } = await (await owner.get("/api/auth/csrf")).json();
  await owner.post("/api/auth/callback/credentials", {
    form: { csrfToken, email: "e2e@opinaanime.test", password: "e2e-password-123", json: "true" },
  });
  const forumId = (await (await owner.get("/api/auth/session")).json()).user.id;
  const res = await page.request.post("/api/recommendations", {
    data: { forumId, title: "Prueba corta", imageUrl: "https://example.com/x.jpg", rationale: "Muy bueno" },
  });
  expect(res.status()).toBe(400);
  expect((await res.json()).error).toMatch(/al menos 60 caracteres/);
});

test("se puede responder a un comentario dentro del debate", async ({ page }) => {
  await registerAndLogin(page);
  await page.getByRole("link", { name: /entrar al debate/i }).first().click();
  await expect(page).toHaveURL(/\/anime\//);

  // Si el hilo no tiene comentarios, crea uno primero.
  if ((await page.getByRole("button", { name: "Responder", exact: true }).count()) === 0) {
    await page.getByLabel("Suma tu opinión a la conversación").fill("Comentario base para probar respuestas.");
    await page.getByRole("button", { name: "Publicar opinión" }).click();
  }

  await page.getByRole("button", { name: "Responder", exact: true }).first().click();
  const reply = `Respuesta de prueba ${Date.now()}`;
  await page.getByPlaceholder("Escribe tu respuesta...").fill(reply);
  const saved = page.waitForResponse(
    (r) => r.url().includes("/comments") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Enviar respuesta" }).click();
  expect((await saved).status()).toBe(201);
  await expect(page.getByPlaceholder("Escribe tu respuesta...")).toBeHidden();
  const publishedReply = page.locator("div.border-l-2 article p", { hasText: reply });
  await expect(publishedReply).toBeVisible();

  // La respuesta persiste al recargar y queda anidada (dentro del bloque de respuestas).
  await page.reload();
  await expect(publishedReply).toBeVisible();
});
