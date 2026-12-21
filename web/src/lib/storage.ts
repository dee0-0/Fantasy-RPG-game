/**
 * Was der Browser sich merkt (localStorage):
 *   - pro Raum ein geheimes Spieler-Token -> damit erkennt der Server dich
 *     nach einem Neuladen wieder
 *   - ob du in diesem Raum schon beigetreten bist
 *   - deinen zuletzt benutzten Namen (Komfort)
 *
 * `store` ist austauschbar, damit man es ohne Browser testen kann.
 */

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const memory = new Map<string, string>();
const memoryStore: KeyValueStore = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, v),
};

function defaultStore(): KeyValueStore {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch {
    // z. B. im privaten Modus gesperrt
  }
  return memoryStore;
}

export function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function getOrCreateToken(roomCode: string, store: KeyValueStore = defaultStore()): string {
  const key = `rpg.token.${roomCode}`;
  let token = store.getItem(key);
  if (!token) {
    token = randomToken();
    store.setItem(key, token);
  }
  return token;
}

export function hasJoined(roomCode: string, store: KeyValueStore = defaultStore()): boolean {
  return store.getItem(`rpg.joined.${roomCode}`) === "1";
}

export function markJoined(roomCode: string, store: KeyValueStore = defaultStore()): void {
  store.setItem(`rpg.joined.${roomCode}`, "1");
}

export function lastName(store: KeyValueStore = defaultStore()): string {
  return store.getItem("rpg.name") ?? "";
}

export function rememberName(name: string, store: KeyValueStore = defaultStore()): void {
  store.setItem("rpg.name", name);
}
