import { describe, expect, it } from "vitest";
import { corsHeaders, isOriginAllowed, parseAllowedOrigins } from "../src/cors";

describe("CORS", () => {
  const allowed = parseAllowedOrigins("https://dee0-0.github.io, http://localhost:5173/");

  it("liest die erlaubten Origins sauber ein", () => {
    expect(allowed).toEqual(["https://dee0-0.github.io", "http://localhost:5173"]);
  });

  it("erlaubt nur exakt passende Origins", () => {
    expect(isOriginAllowed("https://dee0-0.github.io", allowed)).toBe(true);
    expect(isOriginAllowed("https://evil.github.io", allowed)).toBe(false);
    expect(isOriginAllowed("https://dee0-0.github.io.evil.com", allowed)).toBe(false);
    expect(isOriginAllowed(null, allowed)).toBe(false);
  });

  it("setzt Header nur für erlaubte Origins", () => {
    expect(corsHeaders("https://dee0-0.github.io", allowed)["Access-Control-Allow-Origin"]).toBe(
      "https://dee0-0.github.io",
    );
    expect(corsHeaders("https://evil.example", allowed)).toEqual({});
  });
});
