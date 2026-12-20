import { describe, expect, it } from "vitest";
import { isAllowedGifUrl, mapGiphyResults } from "@/lib/gifs";

describe("isAllowedGifUrl", () => {
  it("acepta GIFs https de GIPHY", () => {
    expect(isAllowedGifUrl("https://media2.giphy.com/media/abc/giphy.gif")).toBe(true);
    expect(isAllowedGifUrl("https://media.giphy.com/media/abc/200w.gif")).toBe(true);
    expect(isAllowedGifUrl("https://i.giphy.com/abc.webp")).toBe(true);
  });

  it("rechaza otros dominios, http y valores raros", () => {
    expect(isAllowedGifUrl("http://media.giphy.com/media/abc/giphy.gif")).toBe(false);
    expect(isAllowedGifUrl("https://evil.com/giphy.gif")).toBe(false);
    expect(isAllowedGifUrl("https://media.giphy.com.evil.com/x.gif")).toBe(false);
    expect(isAllowedGifUrl("javascript:alert(1)")).toBe(false);
    expect(isAllowedGifUrl(null)).toBe(false);
    expect(isAllowedGifUrl(123)).toBe(false);
  });
});

describe("mapGiphyResults", () => {
  it("mapea la respuesta de GIPHY y descarta entradas incompletas", () => {
    const results = mapGiphyResults({
      data: [
        {
          id: "1",
          title: "Naruto run",
          images: {
            fixed_width: { url: "https://media1.giphy.com/media/1/200w.gif" },
            downsized_medium: { url: "https://media1.giphy.com/media/1/giphy.gif", width: "480", height: "270" },
          },
        },
        { id: "2", images: {} },
        {
          id: "3",
          images: {
            fixed_width: { url: "https://media1.giphy.com/media/3/200w.gif" },
            downsized_medium: { url: "https://otro.com/3.gif" },
          },
        },
      ],
    });

    expect(results).toEqual([
      {
        id: "1",
        title: "Naruto run",
        previewUrl: "https://media1.giphy.com/media/1/200w.gif",
        url: "https://media1.giphy.com/media/1/giphy.gif",
        width: 480,
        height: 270,
      },
    ]);
    expect(mapGiphyResults(null)).toEqual([]);
  });
});
