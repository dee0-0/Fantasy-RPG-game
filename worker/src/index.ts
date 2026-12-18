import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from "@rpg/shared";
import { corsHeaders, isOriginAllowed, parseAllowedOrigins } from "./cors";
import type { Env } from "./env";

export { Room } from "./room";

/**
 * Einstiegspunkt des Workers. Er ist nur der "Türsteher":
 *   - prüft CORS / Origin
 *   - erzeugt Raumcodes
 *   - leitet alles Raum-Spezifische an das passende Durable Object weiter
 *
 * Routen:
 *   GET  /api/health                 -> Lebenszeichen
 *   POST /api/rooms                  -> neuen Raum anlegen ({ prepMinutes? }), liefert { code }
 *   GET  /api/rooms/:code            -> öffentliche Raum-Infos (Phase, Spielerzahl)
 *   GET  /api/rooms/:code/ws         -> WebSocket zum Raum
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowed = parseAllowedOrigins(env.ALLOWED_ORIGINS);
    const cors = corsHeaders(origin, allowed);

    const json = (data: unknown, status = 200) =>
      Response.json(data, { status, headers: cors });

    if (request.method === "OPTIONS") {
      return new Response(null, { status: isOriginAllowed(origin, allowed) ? 204 : 403, headers: cors });
    }

    if (url.pathname === "/api/health") {
      return json({ ok: true });
    }

    if (url.pathname === "/api/rooms" && request.method === "POST") {
      if (!isOriginAllowed(origin, allowed)) return json({ error: "forbidden_origin" }, 403);
      const body = (await request.json().catch(() => ({}))) as { prepMinutes?: unknown };
      const prepMinutes = typeof body.prepMinutes === "number" ? body.prepMinutes : undefined;
      // Bei einer (sehr seltenen) Kollision einfach neu würfeln.
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = generateRoomCode();
        const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
        const res = await stub.fetch("https://room/init", {
          method: "POST",
          body: JSON.stringify({ code, prepMinutes }),
        });
        if (res.ok) return json({ code }, 201);
      }
      return json({ error: "could_not_create_room" }, 500);
    }

    const infoMatch = url.pathname.match(/^\/api\/rooms\/([^/]+)$/);
    if (infoMatch && request.method === "GET") {
      const code = normalizeRoomCode(decodeURIComponent(infoMatch[1] ?? ""));
      if (!isValidRoomCode(code)) return json({ error: "invalid_room_code" }, 400);
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      const res = await stub.fetch("https://room/info");
      return json(await res.json(), res.status);
    }

    const wsMatch = url.pathname.match(/^\/api\/rooms\/([^/]+)\/ws$/);
    if (wsMatch) {
      const code = normalizeRoomCode(decodeURIComponent(wsMatch[1] ?? ""));
      if (!isValidRoomCode(code)) return json({ error: "invalid_room_code" }, 400);
      // WebSockets unterliegen nicht CORS -> Origin selbst prüfen.
      if (!isOriginAllowed(origin, allowed)) return json({ error: "forbidden_origin" }, 403);
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      return stub.fetch(request);
    }

    return json({ error: "not_found" }, 404);
  },
} satisfies ExportedHandler<Env>;
