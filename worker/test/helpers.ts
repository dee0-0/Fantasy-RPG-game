import { createRoomState, type RoomState } from "../src/game/state";
import { joinPlayer, startPrep } from "../src/game/engine";
import type { PrepGmOutput } from "../src/gm/schema";

export const NOW = 1_700_000_000_000;
export const TOKEN_A = "token-aaaaaaaaaaaaaaaa";
export const TOKEN_B = "token-bbbbbbbbbbbbbbbb";

/** Raum mit zwei Spielern (Dee = Magier, Kim = Krieger), optional schon in der Vorbereitung. */
export function makeRoom(opts: { prep?: boolean } = {}): RoomState {
  const state = createRoomState("ABCDEF", 15, NOW);
  joinPlayer(state, { token: TOKEN_A, name: "Dee", classId: "magier" }, "p1");
  joinPlayer(state, { token: TOKEN_B, name: "Kim", classId: "krieger" }, "p2");
  if (opts.prep) startPrep(state, NOW);
  return state;
}

export function gmOutput(overrides: Partial<PrepGmOutput> = {}): PrepGmOutput {
  return {
    narration: "Der Wind heult über die Klippen.",
    suggestions: ["Weitergehen"],
    location: null,
    timeOfDay: null,
    hpDelta: 0,
    manaDelta: 0,
    xp: 0,
    newItems: [],
    removedItemIds: [],
    newQuests: [],
    questUpdates: [],
    npcs: [],
    pathEvents: [],
    summary: "",
    ...overrides,
  };
}
