import { expect, test } from "@playwright/test";

// El login público es solo con Google. Estos tests usan el acceso de prueba
// (ENABLE_TEST_LOGIN=true, solo en desarrollo) con el usuario sembrado por `npm run db:seed:e2e`.
const E2E_EMAIL = "e2e-friend@opinaanime.test";
const E2E_PASSWORD = "e2e-password-123";

test("el registro con contraseña está cerrado y el login ofrece Google", async ({ page, request }) => {
  await page.goto("/login");
  await expect(
    page.getByRole("button", { name: "Continuar con Google" }).or(page.getByText(/no está configurado/)),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /regístrate/i })).toHaveCount(0);

  await page.goto("/registro");
  await expect(page).toHaveURL(/\/login$/);

  const res = await request.post("/api/register", { data: { email: "x@test.com", password: "12345678" } });
  expect(res.status()).toBe(404);
});

test("el acceso de prueba inicia y cierra sesión, y permite ver la contraseña", async ({ page }) => {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  const loginPassword = page.locator('input[name="password"]');
  await expect(loginPassword).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Mostrar contraseña" }).click();
  await expect(loginPassword).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ocultar contraseña" }).click();
  await expect(loginPassword).toHaveAttribute("type", "password");

  await page.getByLabel("Correo electrónico").fill(E2E_EMAIL);
  await loginPassword.fill(E2E_PASSWORD);
  await loginPassword.press("Enter");
  await expect(page).toHaveURL("/", { timeout: 30_000 });
  await expect(page.getByRole("button", { name: /cerrar sesión/i })).toBeVisible();

  await page.getByRole("button", { name: /cerrar sesión/i }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

test("signout devuelve una URL del mismo origen para un callbackUrl con barras normalizadas", async ({ request, baseURL }) => {
  const csrfResponse = await request.get("/api/auth/csrf");
  expect(csrfResponse.ok()).toBeTruthy();
  const { csrfToken } = await csrfResponse.json() as { csrfToken: string };
  const response = await request.post("/api/auth/signout", {
    form: { csrfToken, callbackUrl: "/.//evil.com", json: "true" },
  });
  expect(response.ok()).toBeTruthy();
  const { url } = await response.json() as { url: string };
  expect(new URL(url, baseURL).origin).toBe(new URL(baseURL!).origin);
});
