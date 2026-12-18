import type { StartClassId } from "@rpg/shared";

/**
 * Öffentliche Infos zu den vier Startklassen für die Lobby.
 * Versteckte Klassen stehen hier absichtlich NICHT – die kennt nur der Server.
 */
export const START_CLASS_INFO: Record<StartClassId, { name: string; icon: string; tagline: string; strengths: string }> = {
  krieger: {
    name: "Krieger",
    icon: "⚔️",
    tagline: "Stahl, Schild und unerschütterlicher Wille.",
    strengths: "Viele LP · Stärke · harte Nahkampf-Schläge",
  },
  magier: {
    name: "Magier",
    icon: "🔮",
    tagline: "Feuer, Eis und das Wissen alter Bücher.",
    strengths: "Viel Mana · Intellekt · starke Zauber",
  },
  schurke: {
    name: "Schurke",
    icon: "🗡️",
    tagline: "Schnell, leise und immer einen Schritt voraus.",
    strengths: "Geschick · Ausweichen · Gift",
  },
  heiler: {
    name: "Heiler",
    icon: "✨",
    tagline: "Licht, das Wunden schliesst – und blendet.",
    strengths: "Heilung · Schutz · ausdauernd",
  },
};
