import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LoginForm from "@/components/login-form";
import { describeAuthError } from "@/lib/auth-errors";

const mocks = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), signIn: vi.fn() }));
vi.mock("next-auth/react", () => ({ signIn: mocks.signIn }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); });

it("asocia errores de login con los campos de email y contraseña", async () => {
  mocks.signIn.mockResolvedValue({ error: "CredentialsSignin" });
  render(<LoginForm />);
  fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "nami@example.com" } });
  fireEvent.change(document.querySelector('input[name="password"]')!, { target: { value: "wrong-password" } });
  fireEvent.submit(screen.getByRole("button", { name: "Iniciar sesión" }).closest("form")!);
  const error = await screen.findByRole("alert");
  for (const input of [screen.getByLabelText("Correo electrónico"), document.querySelector('input[name="password"]')!]) {
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(error.id);
  }
});

it("muestra un mensaje amable y vuelve a habilitar el botón si falla la conexión al iniciar sesión", async () => {
  mocks.signIn.mockRejectedValue(new Error("network failure"));
  render(<LoginForm />);
  fireEvent.change(screen.getByLabelText("Correo electrónico"), { target: { value: "nami@example.com" } });
  fireEvent.change(document.querySelector('input[name="password"]')!, { target: { value: "password-123" } });
  fireEvent.submit(screen.getByRole("button", { name: "Iniciar sesión" }).closest("form")!);
  expect((await screen.findByRole("alert")).textContent).toBe("No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.");
  expect((screen.getByRole("button", { name: "Iniciar sesión" }) as HTMLButtonElement).disabled).toBe(false);
});

describe("describeAuthError", () => {
  it("explica los errores que llegan en la URL del login", () => {
    expect(describeAuthError(null)).toBe("");
    expect(describeAuthError("AccountSuspended")).toMatch(/suspendida/);
    expect(describeAuthError("GoogleEmailUnverified")).toMatch(/verificado/);
    expect(describeAuthError("OAuthCallback")).toMatch(/Google/);
    expect(describeAuthError("algo-raro")).toMatch(/No pudimos iniciar sesión/);
  });
});
