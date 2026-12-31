import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ExplorePanel from "@/components/explore-panel";

const anime = (mal_id: number, title: string) => ({
  externalId: String(mal_id),
  mal_id,
  title,
  imageUrl: "https://img/x.jpg",
  type: "TV",
  year: 2014,
});

const firstPage = [anime(20, "Naruto"), anime(20583, "HAIKYU!!"), anime(9969, "Gintama'")];
const ownAnimes = [
  { mal_id: 20, title: "Naruto (otro título)" },
  { mal_id: 20464, title: " Haikyu!! " },
  { mal_id: null, title: "Gintama" },
  { mal_id: null, title: "One Piece" },
];

const button = (label: string, title: string) =>
  screen.findByRole<HTMLButtonElement>("button", { name: new RegExp(`^${label}.*${title}$`) });

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string) => {
      const { pathname, searchParams } = new URL(input, "http://test");
      if (pathname === "/api/recommendations") return Response.json({ id: "r1" }, { status: 201 });
      if (searchParams.get("genre")) return Response.json({ results: [], hasNextPage: false });
      if (searchParams.get("page") === "2") return Response.json({ results: [anime(21, "One Piece")], hasNextPage: false });
      // Página que quedó vacía al descartar las temporadas siguientes.
      if (searchParams.get("kind")) return Response.json({ results: [], hasNextPage: true });
      return Response.json({ results: firstPage, hasNextPage: true });
    })
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("marca desde el inicio los que ya están en el foro, por mal_id o por título, también al cargar más", async () => {
  render(<ExplorePanel friends={[]} ownAnimes={ownAnimes} />);

  expect((await button("Ya está en tu foro", "Naruto")).disabled).toBe(true);
  expect((await button("Ya está en tu foro", "HAIKYU!!")).disabled).toBe(true);
  expect((await button("Recomendar", "HAIKYU!!")).disabled).toBe(false);
  // Otra temporada: solo cambia la puntuación.
  expect((await button("Ya lo vi", "Gintama'")).disabled).toBe(false);

  fireEvent.click(screen.getByRole("button", { name: "Cargar más" }));
  expect((await button("Ya está en tu foro", "One Piece")).disabled).toBe(true);
});

it.each([
  ["Lo veré", "PENDING"],
  ["Ya lo vi", "COMPLETED"],
])("«%s» lo agrega al foro propio como %s", async (label, status) => {
  render(<ExplorePanel friends={[]} ownAnimes={ownAnimes} />);
  fireEvent.click(await button(label, "Gintama'"));
  expect(screen.getByRole<HTMLButtonElement>("button", { name: /^Lo veré.*Gintama'$/ }).disabled).toBe(true);
  expect(screen.getByRole<HTMLButtonElement>("button", { name: /^Ya lo vi.*Gintama'$/ }).disabled).toBe(true);

  expect((await button("Ya está en tu foro", "Gintama'")).disabled).toBe(true);
  expect(screen.queryByRole("button", { name: /^(Lo veré|Ya lo vi).*Gintama'$/ })).toBeNull();
  const [, init] = vi.mocked(fetch).mock.calls.find(([url]) => url === "/api/recommendations")!;
  const sent = JSON.parse(String(init!.body));
  expect(sent).toMatchObject({ status, mal_id: 9969 });
  expect(sent.forumId).toBeUndefined();
});

it("si una página queda vacía pero hay más, ofrece seguir en vez de decir que no hay animes", async () => {
  render(<ExplorePanel friends={[]} ownAnimes={ownAnimes} />);
  await button("Ya lo vi", "Gintama'");
  fireEvent.click(screen.getByRole("button", { name: "Cortos" }));
  await screen.findByText(/solo salieron temporadas siguientes/);
  expect(screen.queryByText("No encontramos animes con esa búsqueda.")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Cargar más" }));
  await button("Ya está en tu foro", "One Piece");
});

it("uno recién agregado sigue marcado al cambiar de filtro y volver", async () => {
  render(<ExplorePanel friends={[]} ownAnimes={ownAnimes} />);
  fireEvent.click(await button("Ya lo vi", "Gintama'"));
  await button("Ya está en tu foro", "Gintama'");

  fireEvent.click(screen.getByRole("button", { name: "Acción" }));
  await screen.findByText("No encontramos animes con esa búsqueda.");
  fireEvent.click(screen.getByRole("button", { name: "Acción" }));
  expect((await button("Ya está en tu foro", "Gintama'")).disabled).toBe(true);
});
