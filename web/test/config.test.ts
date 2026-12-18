import { describe, expect, it } from "vitest";
import { WORKER_URL, workerWsUrl } from "../src/config";

describe("Worker-Adresse", () => {
  it("wandelt http(s) in ws(s) um", () => {
    const expected = WORKER_URL.startsWith("https") ? "wss" : "ws";
    expect(workerWsUrl("/api/rooms/ABCDEF/ws").startsWith(`${expected}://`)).toBe(true);
    expect(workerWsUrl("/x").endsWith("/x")).toBe(true);
  });
});
