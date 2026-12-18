import type { GameMaster } from "./client";
import { sanitizeDuelOutput, sanitizeGmOutput, type PrepGmOutput } from "./schema";

/**
 * Ein Spielleiter OHNE KI – nur für lokale Tests (GM_MODE=fake).
 * Er liest denselben Kontext wie Claude und antwortet mit Beispieltexten.
 * Stichwörter in der Aktion lösen Pfad-Punkte aus, damit man auch die
 * Freischaltung versteckter Klassen ohne API-Kosten ausprobieren kann.
 * Die Antwort läuft durch dieselbe Bereinigung und dieselben Obergrenzen.
 */

const PATH_WORDS: Record<string, string[]> = {
  necro: ["tote", "toten", "knochen", "grab", "gruft", "verboten", "seele"],
  holy: ["verschon", "beschütz", "beschuetz", "gnade", "bete", "schwur", "eid"],
  dragon: ["drache", "drachenei", "schuppe"],
  shadow: ["schatten", "unbemerkt", "lautlos", "meuchel"],
  rune: ["rune", "runen", "zeichen", "entziffer", "inschrift"],
  wild: ["wald", "wolf", "tier", "hain", "baum"],
  storm: ["sturm", "blitz", "gewitter", "gipfel"],
};

const SCENES = [
  "Nebel kriecht über das Moor. Zwischen den Weiden schimmert ein Licht – vielleicht eine Laterne, vielleicht etwas anderes.",
  "Eine alte Brücke ächzt unter deinem Gewicht. Auf der anderen Seite wartet ein Händler mit einem Karren voller Kisten.",
  "In der Ruine hallen deine Schritte. Eine Treppe führt hinab in die Dunkelheit, eine andere hinauf zu einem eingestürzten Turm.",
  "Rauch steigt über dem Dorf auf. Jemand ruft um Hilfe, und aus dem Wald antwortet ein tiefes Grollen.",
];

const OUTCOME_TEXT: Record<string, string> = {
  patzer: "Das geht gründlich schief – du stolperst und verletzt dich.",
  misslungen: "Es will nicht recht gelingen.",
  knapp: "Mit Mühe gelingt es dir, wenn auch nicht ganz sauber.",
  erfolg: "Es gelingt dir.",
  triumph: "Ein Meisterstück! Alles fügt sich perfekt.",
};

const XP: Record<string, number> = { patzer: 5, misslungen: 10, knapp: 20, erfolg: 30, triumph: 45 };

interface FakeContext {
  modus: string;
  spielerAktion: string | null;
  wurf: { ergebnis: string } | null;
  moeglichePfade: string[];
  spieler: { quests: { id: string }[] };
}

export class FakeGameMaster implements GameMaster {
  private counter = 0;

  async prepTurn(userContent: string): Promise<PrepGmOutput> {
    await new Promise((r) => setTimeout(r, 600)); // "Spielleiter schreibt…" sichtbar machen
    const ctx = JSON.parse(userContent.slice(userContent.indexOf("{"))) as FakeContext;
    const scene = SCENES[this.counter++ % SCENES.length]!;

    if (ctx.modus === "prolog") {
      return sanitizeGmOutput({
        narration: `[Test-Spielleiter] Dein Abenteuer beginnt. ${scene} Was tust du?`,
        suggestions: ["Dem Licht folgen", "Den Händler ansprechen", "Die Ruine erkunden"],
        location: "Rand des Nebelmoors",
        timeOfDay: "Morgengrauen",
        hpDelta: 0,
        manaDelta: 0,
        xp: 0,
        newItems: [],
        removedItemIds: [],
        newQuests: [{ title: "Das Licht im Moor", description: "Finde heraus, was im Nebel leuchtet." }],
        questUpdates: [],
        npcs: [],
        pathEvents: [],
        summary: "Der Held ist am Rand des Nebelmoors erwacht.",
      });
    }

    const outcome = ctx.wurf?.ergebnis ?? "knapp";
    const action = (ctx.spielerAktion ?? "").toLowerCase();
    const pathEvents = Object.entries(PATH_WORDS)
      .filter(([path, words]) => ctx.moeglichePfade.includes(path) && words.some((w) => action.includes(w)))
      .map(([path]) => ({ path, delta: 1, reason: "Stichwort (Test)" }));
    const good = outcome === "erfolg" || outcome === "triumph";
    const finishQuest = /abschliess|abschließ|erfüll|erfuell|vollend/.test(action) && ctx.spieler.quests[0];

    return sanitizeGmOutput({
      narration: `[Test-Spielleiter] ${OUTCOME_TEXT[outcome] ?? ""} ${scene} Was tust du als Nächstes?`,
      suggestions: ["Weiter erkunden", "Rast einlegen", "Kämpfen"],
      location: null,
      timeOfDay: null,
      hpDelta: outcome === "patzer" ? -8 : outcome === "misslungen" ? -3 : 0,
      manaDelta: 0,
      xp: XP[outcome] ?? 10,
      newItems: good && this.counter % 2 === 0 ? [{ name: "Heiltrank", kind: "trank", rarity: "gewoehnlich", stat: null }] : [],
      removedItemIds: [],
      newQuests: [],
      questUpdates: finishQuest ? [{ id: ctx.spieler.quests[0]!.id, status: "erfuellt" }] : [],
      npcs: this.counter === 2 ? [{ name: "Mira die Händlerin", note: "verkauft Tränke" }] : [],
      pathEvents,
      summary: "Der Held erkundet die Drachenlande (Testmodus).",
    });
  }

  async duelRound(): Promise<{ narration: string }> {
    return sanitizeDuelOutput({ narration: "[Test-Spielleiter] Stahl trifft auf Magie, der Sand der Arena wirbelt auf." });
  }
}
