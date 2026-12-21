import { isValidRoomCode, normalizeRoomCode } from "@rpg/shared";

/**
 * Wir nutzen die Adresse nach dem "#", z. B.  …/Fantasy-RPG-game/#/raum/ABCDEF
 * Vorteil: GitHub Pages muss dafür nichts konfigurieren (kein Server-Routing),
 * und man kann den Link einfach an den Mitspieler schicken.
 */

export function roomCodeFromHash(hash: string): string | null {
  const m = hash.match(/^#\/raum\/([A-Za-z0-9-]+)$/);
  if (!m) return null;
  const code = normalizeRoomCode(m[1] ?? "");
  return isValidRoomCode(code) ? code : null;
}

export function hashForRoom(code: string): string {
  return `#/raum/${code}`;
}

/** Vollständiger Link zum Teilen (gleiche Seite, anderer Hash). */
export function shareLink(code: string, location: { origin: string; pathname: string }): string {
  return `${location.origin}${location.pathname}${hashForRoom(code)}`;
}
