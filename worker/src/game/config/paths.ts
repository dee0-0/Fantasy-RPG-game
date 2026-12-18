import type { PathDef, PathId, UnlockRule } from "./types";

/**
 * Pfade: Welche Taten zählen wofür? Diese Beschreibungen bekommt der
 * Spielleiter, damit er passende "pathEvents" vorschlagen kann.
 * Zahlen, Schwellen und Klassennamen bekommt er NICHT.
 */
export const PATHS: PathDef[] = [
  { id: "necro", gmHint: "Umgang mit Toten und verbotener Magie: Tote erwecken, Totenpakte, verbotene Bücher lesen, Seelen binden." },
  { id: "holy", gmHint: "Selbstlose Gnade und heilige Treue: Feinde verschonen, Schwache beschützen, Eide halten, Untotes reinigen." },
  { id: "dragon", gmHint: "Bindung zu Drachen: Dracheneier beschützen, Drachen zähmen oder verschonen statt töten, Drachenvertrauen gewinnen." },
  { id: "shadow", gmHint: "Wege im Verborgenen: unentdeckte Morde oder Diebstähle, Spuren verwischen, das Schattenreich betreten." },
  { id: "rune", gmHint: "Altes Wissen: Runen entziffern, verlorene Schriften studieren, Magierzirkel retten, Runensteine aktivieren." },
  { id: "wild", gmHint: "Einklang mit der Natur: Tiere verschonen oder heilen, Waldgeister retten, heilige Haine schützen." },
  { id: "storm", gmHint: "Herausforderung der Elemente: Blitzschlag überleben, Sturmschreine ehren, auf Gipfeln im Gewitter ausharren." },
];

export const PATH_IDS = PATHS.map((p) => p.id) as PathId[];

export function isPathId(x: unknown): x is PathId {
  return typeof x === "string" && (PATH_IDS as string[]).includes(x);
}

/**
 * Freischalt-Regeln der versteckten Klassen. Streng geheim.
 * Ein Pfad zählt nur, wenn der Spieler eine passende Ausgangsklasse hat.
 */
export const UNLOCK_RULES: UnlockRule[] = [
  { classId: "nekromant", fromClasses: ["magier", "heiler"], path: "necro", threshold: 3, minLevel: 2, closesPaths: ["holy"] },
  { classId: "lichtgeweihter", fromClasses: ["krieger", "heiler"], path: "holy", threshold: 3, minLevel: 2, closesPaths: ["necro", "shadow"] },
  { classId: "drachenreiter", fromClasses: ["krieger"], path: "dragon", threshold: 3, minLevel: 2, closesPaths: [] },
  { classId: "schattenwandler", fromClasses: ["schurke"], path: "shadow", threshold: 3, minLevel: 2, closesPaths: ["holy"] },
  { classId: "runenmeister", fromClasses: ["magier"], path: "rune", threshold: 3, minLevel: 2, closesPaths: [] },
  { classId: "wildherz", fromClasses: ["heiler", "schurke"], path: "wild", threshold: 3, minLevel: 2, closesPaths: [] },
  { classId: "sturmrufer", fromClasses: ["magier", "krieger"], path: "storm", threshold: 3, minLevel: 2, closesPaths: [] },
];

/** Höchstens so viele Pfad-Punkte pro Zug und Pfad (Schutz gegen KI-Ausreisser). */
export const MAX_PATH_DELTA_PER_TURN = 1;
/** Höchstens so viele verschiedene pathEvents pro Zug. */
export const MAX_PATH_EVENTS_PER_TURN = 2;
