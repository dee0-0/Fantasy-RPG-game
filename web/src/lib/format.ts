import type { DiceRoll, Outcome } from "@rpg/shared";

/** 125000 ms -> "2:05" */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

export const OUTCOME_LABEL: Record<Outcome, string> = {
  patzer: "Patzer",
  misslungen: "Misslungen",
  knapp: "Knapp",
  erfolg: "Erfolg",
  triumph: "Triumph",
};

/** "W20: 14 + 3 = 17 → Erfolg" */
export function formatDice(d: DiceRoll): string {
  const sign = d.modifier >= 0 ? "+" : "−";
  return `W20: ${d.roll} ${sign} ${Math.abs(d.modifier)} = ${d.total} → ${OUTCOME_LABEL[d.outcome]}`;
}

/** Prozent für Balken, sicher gegen 0 und Überlauf */
export function percent(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((value / max) * 100)));
}

/**
 * Wartezeit vor dem n-ten Wiederverbindungsversuch: 1 s, 2 s, 4 s … max. 15 s,
 * plus bis zu 20 % Zufall ("Jitter"), damit nicht alle Browser gleichzeitig anklopfen.
 */
export function reconnectDelay(attempt: number, random: () => number = Math.random): number {
  const base = Math.min(15_000, 1000 * 2 ** Math.max(0, attempt));
  return Math.round(base * (1 + 0.2 * random()));
}
