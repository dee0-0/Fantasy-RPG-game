import type { DiceRoll, Outcome, StatKey } from "@rpg/shared";
import { OUTCOME_THRESHOLDS } from "./config/rules";
import { roll, type Rng } from "./dice";

/**
 * Proben in der Vorbereitungsphase.
 *
 * Wer entscheidet, welcher Wert zählt? NICHT die KI (sie könnte sonst das
 * Ergebnis beeinflussen), sondern der Worker – nach einfachen Regeln:
 *   1. Wird ein Skill eingesetzt, zählt dessen Wert.
 *   2. Sonst Schlüsselwörter im Text (z. B. "schleichen" -> Geschick).
 *   3. Sonst der Hauptwert der Klasse.
 */

const KEYWORDS: Record<StatKey, string[]> = {
  str: ["angreif", "greif", "schlag", "kämpf", "kaempf", "heb", "stemm", "brech", "ramm", "stoss", "stoß", "trag", "zertrümmer", "haue", "drück", "drueck", "tret"],
  dex: ["schleich", "kletter", "spring", "stehl", "stiehl", "versteck", "ausweich", "weich", "renn", "lauf", "werf", "wirf", "schiess", "schieß", "bogen", "dietrich", "knack", "balancier", "flieh", "duck"],
  int: ["les", "untersuch", "studier", "entziffer", "zauber", "beschwör", "erinner", "analysier", "überleg", "ueberleg", "rätsel", "raetsel", "rune", "heil", "bete", "überred", "ueberred", "verhandel", "frag", "erforsch"],
};

export const STAT_LABEL: Record<StatKey, string> = { str: "Stärke", dex: "Geschick", int: "Intellekt" };

export function pickStat(text: string, fallback: StatKey, skillStat?: StatKey): StatKey {
  if (skillStat) return skillStat;
  // In Wörter zerlegen; ein Schlüsselwort muss am Wortanfang stehen.
  const words = text.toLowerCase().split(/[^a-zäöüß]+/).filter(Boolean);
  let best: StatKey | null = null;
  let bestHits = 0;
  for (const stat of ["str", "dex", "int"] as StatKey[]) {
    const hits = words.filter((w) => KEYWORDS[stat].some((k) => w.startsWith(k))).length;
    if (hits > bestHits) {
      best = stat;
      bestHits = hits;
    }
  }
  return best ?? fallback;
}

export function outcomeFor(natural: number, total: number): Outcome {
  if (natural === 1) return "patzer";
  if (natural === 20) return "triumph";
  if (total >= OUTCOME_THRESHOLDS.triumph) return "triumph";
  if (total >= OUTCOME_THRESHOLDS.erfolg) return "erfolg";
  if (total >= OUTCOME_THRESHOLDS.knapp) return "knapp";
  return "misslungen";
}

export function makeCheck(stat: StatKey, modifier: number, rng?: Rng): DiceRoll {
  const natural = roll(20, rng);
  const total = natural + modifier;
  return {
    label: `${STAT_LABEL[stat]}-Probe`,
    die: 20,
    roll: natural,
    modifier,
    total,
    outcome: outcomeFor(natural, total),
  };
}
