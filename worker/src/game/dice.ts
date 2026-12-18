/**
 * Würfel. Der Zufall kommt aus `crypto.getRandomValues` (nicht von der KI!).
 * Für Tests kann man eine eigene Zufallsquelle (Rng) übergeben.
 */

/** Liefert eine Zahl in [0, 1). */
export type Rng = () => number;

export const cryptoRng: Rng = () => {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] ?? 0) / 2 ** 32;
};

/** Wirft einen Würfel mit `sides` Seiten: 1..sides */
export function roll(sides: number, rng: Rng = cryptoRng): number {
  return 1 + Math.floor(rng() * sides);
}

/** Test-Helfer: Rng, der nacheinander bestimmte Würfelergebnisse liefert. */
export function fixedRolls(values: number[], sides = 20): Rng {
  let i = 0;
  return () => {
    const v = values[i++ % values.length] ?? 1;
    return (v - 1) / sides + 1e-9;
  };
}
