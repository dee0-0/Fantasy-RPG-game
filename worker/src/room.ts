import { DurableObject } from "cloudflare:workers";
import type { Env } from "./env";

/**
 * Ein Durable Object = ein Spielraum.
 * Cloudflare garantiert: Es gibt weltweit genau EINE Instanz pro Raumcode.
 * Dadurch haben beide Spieler denselben Zustand, ohne Datenbank-Konflikte.
 *
 * Schritt 1: nur ein Platzhalter. Die echte Logik (WebSocket, Weltzustand,
 * Spielleiter-Aufruf) kommt in Schritt 2.
 */
export class Room extends DurableObject<Env> {
  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/init" && request.method === "POST") {
      const existing = await this.ctx.storage.get<number>("createdAt");
      if (existing) return Response.json({ ok: false, reason: "exists" }, { status: 409 });
      await this.ctx.storage.put("createdAt", Date.now());
      return Response.json({ ok: true });
    }

    return new Response("Noch nicht implementiert (Schritt 2)", { status: 501 });
  }
}
