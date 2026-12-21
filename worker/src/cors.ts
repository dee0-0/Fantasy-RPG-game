/**
 * CORS: Der Browser darf unsere API nur von erlaubten Seiten aus aufrufen.
 *
 * Achtung: Für WebSockets gilt CORS NICHT automatisch! Deshalb prüfen wir
 * den Origin-Header beim WebSocket-Upgrade selbst mit `isOriginAllowed`.
 */

export function parseAllowedOrigins(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

export function isOriginAllowed(origin: string | null, allowed: string[]): boolean {
  return origin !== null && allowed.includes(origin);
}

export function corsHeaders(origin: string | null, allowed: string[]): Record<string, string> {
  if (!isOriginAllowed(origin, allowed)) return {};
  return {
    "Access-Control-Allow-Origin": origin as string,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}
