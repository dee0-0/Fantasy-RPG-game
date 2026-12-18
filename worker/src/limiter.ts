import { DurableObject } from "cloudflare:workers";
import type { Env } from "./env";
import { takeToken, type Bucket } from "./game/limits";

/**
 * Ein kleines Durable Object, das zählt, wie oft etwas passiert ist
 * (z. B. Räume erstellen pro IP). Ein Objekt pro Schlüssel.
 *
 * Datenschutz: Der Schlüssel ist ein Hash der IP – die IP selbst wird
 * nirgends gespeichert. Gespeichert wird nur { windowStart, count }.
 */
export class Limiter extends DurableObject<Env> {
  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get("limit"));
    const windowMs = Number(url.searchParams.get("windowMs"));
    if (!(limit > 0) || !(windowMs > 0)) return new Response("bad request", { status: 400 });

    const now = Date.now();
    const bucket = (await this.ctx.storage.get<Bucket>("bucket")) ?? null;
    const res = takeToken(bucket, now, limit, windowMs);
    await this.ctx.storage.put("bucket", res.bucket);
    // Aufräumen, wenn das Fenster vorbei ist
    await this.ctx.storage.setAlarm(res.bucket.windowStart + windowMs);
    return Response.json({ allowed: res.allowed, retryAfterMs: res.retryAfterMs });
  }

  override async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}

/** Fragt den Limiter für `key`. Bei technischen Fehlern wird erlaubt (Spiel soll nicht blockieren). */
export async function checkLimit(env: Env, key: string, limit: number, windowMs: number): Promise<boolean> {
  try {
    const stub = env.LIMITER.get(env.LIMITER.idFromName(key));
    const res = await stub.fetch(`https://limiter/?limit=${limit}&windowMs=${windowMs}`);
    const data = (await res.json()) as { allowed: boolean };
    return data.allowed;
  } catch {
    return true;
  }
}

/** SHA-256 einer IP, damit wir sie nicht im Klartext als Schlüssel benutzen. */
export async function hashIp(ip: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`rpg-limiter:${ip}`));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
