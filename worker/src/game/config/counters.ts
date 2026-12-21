import type { CounterRule } from "./types";

/**
 * Konter: Der Worker legt fest, welche Angriffe gegen welche Klassen
 * stärker wirken. Die KI erzählt nur, dass es passiert ist.
 *
 * Weitere Konter, die direkt in den Regeln stecken (duel.ts):
 *   - Ausweichen (Schurke, Schattenwandler …) lässt einen ganzen Angriff ins Leere gehen
 *   - Verteidigen halbiert allen Schaden dieser Runde
 *   - Heilung mit Licht oder Natur ("heilig"/"natur") entfernt Gift und Seuche
 */
export const COUNTERS: CounterRule[] = [
  { attackTag: "heilig", targetClassTags: ["untot", "schatten"], multiplier: 1.5, text: "Licht brennt sich in die Finsternis" },
  { attackTag: "feuer", targetClassTags: ["natur"], multiplier: 1.5, text: "Flammen fressen sich durch Rinde und Ranken" },
  { attackTag: "eis", targetClassTags: ["feuer"], multiplier: 1.5, text: "Eis erstickt die Drachenglut" },
  { attackTag: "blitz", targetClassTags: ["physisch"], multiplier: 1.25, text: "Der Blitz fährt in die Rüstung" },
  { attackTag: "rune", targetClassTags: ["blitz"], multiplier: 1.25, text: "Die Bannzeichen erden den Sturm" },
  { attackTag: "natur", targetClassTags: ["rune"], multiplier: 1.25, text: "Wurzeln sprengen die Runensteine" },
];
