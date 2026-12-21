/**
 * Raumcodes: 6 Zeichen, nur gut unterscheidbare Buchstaben/Ziffern
 * (kein 0/O, 1/I/L), damit man sie sich gut vorlesen kann.
 */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 6;

const ROOM_CODE_RE = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`);

/** Normalisiert Benutzereingaben ("ab c-d2e" -> "ABCD2E"). */
export function normalizeRoomCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE_RE.test(code);
}

/**
 * Erzeugt einen zufälligen Raumcode. `randomBytes` ist injizierbar,
 * damit Tests deterministisch sein können.
 */
export function generateRoomCode(
  randomBytes: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n)),
): string {
  const bytes = randomBytes(ROOM_CODE_LENGTH);
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[(bytes[i] ?? 0) % ROOM_CODE_ALPHABET.length];
  }
  return code;
}
