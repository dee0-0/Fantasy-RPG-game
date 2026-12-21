import type { ClassDef } from "./types";

/**
 * Alle Klassen und ihre Skills.
 * Startklassen: hidden = false. Versteckte Klassen: hidden = true
 * (werden nie an das Frontend geschickt, solange nicht freigeschaltet).
 *
 * Skill-Freischaltung: Stufe 1 (2 Skills), Stufe 2, 3, 4 – oder früher
 * durch eine erfüllte Quest.
 */
export const CLASSES: ClassDef[] = [
  /* ============================ STARTKLASSEN ============================ */
  {
    id: "krieger",
    name: "Krieger",
    hidden: false,
    unlockFlavor: "",
    mainStat: "str",
    tags: ["physisch"],
    base: { hp: 40, mana: 10, str: 3, dex: 1, int: 0 },
    perLevel: { hp: 8, mana: 2 },
    skills: [
      { id: "krieger_hieb", name: "Wuchtiger Hieb", description: "Ein schwerer Schlag mit voller Kraft.", unlockLevel: 1, manaCost: 0, hpCost: 0, cooldown: 1, check: "str", tags: ["physisch"], effects: [{ kind: "damage", base: 4, die: 8, stat: "str" }], narration: "roher, schwerer Schlag; Funken, splitterndes Holz" },
      { id: "krieger_schildwall", name: "Schildwall", description: "Deckung hoch – fängt Schaden ab.", unlockLevel: 1, manaCost: 2, hpCost: 0, cooldown: 3, check: "str", tags: ["physisch"], effects: [{ kind: "shield", amount: 10, turns: 2 }], narration: "Schild fest gestemmt, unerschütterlich" },
      { id: "krieger_kriegsschrei", name: "Kriegsschrei", description: "Ein Schrei, der Mut gibt und Gegner lähmt.", unlockLevel: 2, manaCost: 3, hpCost: 0, cooldown: 4, check: "str", tags: ["physisch"], effects: [{ kind: "buff", stat: "str", amount: 2, turns: 3 }, { kind: "debuff", stat: "dex", amount: 1, turns: 2 }], narration: "donnernder Schrei, der Boden bebt" },
      { id: "krieger_wirbel", name: "Klingenwirbel", description: "Eine schnelle Drehung mit mehreren Treffern.", unlockLevel: 3, manaCost: 4, hpCost: 0, cooldown: 3, check: "dex", tags: ["physisch"], effects: [{ kind: "damage", base: 6, die: 10, stat: "str" }], narration: "Stahl wirbelt in einem Kreis aus Licht" },
      { id: "krieger_letztesgefecht", name: "Letztes Gefecht", description: "Opfert Lebenskraft für einen vernichtenden Schlag.", unlockLevel: 4, manaCost: 0, hpCost: 8, cooldown: 5, check: "str", tags: ["physisch"], effects: [{ kind: "damage", base: 12, die: 12, stat: "str" }], narration: "alles auf eine Karte, Blut und Entschlossenheit" },
    ],
  },
  {
    id: "magier",
    name: "Magier",
    hidden: false,
    unlockFlavor: "",
    mainStat: "int",
    tags: [],
    base: { hp: 34, mana: 30, str: 0, dex: 1, int: 3 },
    perLevel: { hp: 6, mana: 6 },
    skills: [
      { id: "magier_feuerball", name: "Feuerball", description: "Eine Kugel aus reinem Feuer.", unlockLevel: 1, manaCost: 5, hpCost: 0, cooldown: 1, check: "int", tags: ["feuer"], effects: [{ kind: "damage", base: 6, die: 8, stat: "int" }], narration: "brüllende Flammenkugel, Hitze, Rauch" },
      { id: "magier_arkanschild", name: "Arkaner Schild", description: "Eine schimmernde Barriere aus Mana.", unlockLevel: 1, manaCost: 4, hpCost: 0, cooldown: 3, check: "int", tags: ["rune"], effects: [{ kind: "shield", amount: 9, turns: 2 }], narration: "violett flirrende Kuppel" },
      { id: "magier_frostlanze", name: "Frostlanze", description: "Ein Eisspeer, der verlangsamt.", unlockLevel: 2, manaCost: 6, hpCost: 0, cooldown: 2, check: "int", tags: ["eis"], effects: [{ kind: "damage", base: 5, die: 6, stat: "int" }, { kind: "debuff", stat: "dex", amount: 2, turns: 2 }], narration: "klirrende Kälte, Raureif auf der Haut" },
      { id: "magier_manafluss", name: "Manafluss", description: "Sammelt Kraft aus der Umgebung.", unlockLevel: 3, manaCost: 0, hpCost: 0, cooldown: 4, check: "int", tags: ["rune"], effects: [{ kind: "manaRestore", amount: 12 }], narration: "Lichtfäden strömen in die Hände" },
      { id: "magier_meteor", name: "Meteor", description: "Ruft einen glühenden Stein vom Himmel.", unlockLevel: 4, manaCost: 14, hpCost: 0, cooldown: 5, check: "int", tags: ["feuer"], effects: [{ kind: "damage", base: 12, die: 12, stat: "int" }], narration: "der Himmel reisst auf, Glut regnet herab" },
    ],
  },
  {
    id: "schurke",
    name: "Schurke",
    hidden: false,
    unlockFlavor: "",
    mainStat: "dex",
    tags: [],
    base: { hp: 32, mana: 15, str: 1, dex: 3, int: 1 },
    perLevel: { hp: 6, mana: 3 },
    skills: [
      { id: "schurke_meucheln", name: "Meucheln", description: "Ein präziser Stich in eine Schwachstelle.", unlockLevel: 1, manaCost: 2, hpCost: 0, cooldown: 1, check: "dex", tags: ["physisch"], effects: [{ kind: "damage", base: 5, die: 8, stat: "dex" }], narration: "lautlos, schnell, die Klinge findet die Lücke" },
      { id: "schurke_ausweichen", name: "Ausweichen", description: "Weicht dem nächsten Angriff aus.", unlockLevel: 1, manaCost: 3, hpCost: 0, cooldown: 3, check: "dex", tags: ["physisch"], effects: [{ kind: "dodge", turns: 1 }], narration: "ein Schatten, der sich zur Seite dreht" },
      { id: "schurke_gift", name: "Giftklinge", description: "Vergiftet die Waffe für anhaltenden Schaden.", unlockLevel: 2, manaCost: 4, hpCost: 0, cooldown: 3, check: "dex", tags: ["gift"], effects: [{ kind: "damage", base: 2, die: 4, stat: "dex" }, { kind: "dot", perTurn: 3, turns: 3 }], narration: "grünlich glänzende Klinge, brennendes Gift" },
      { id: "schurke_rauch", name: "Rauchbombe", description: "Blendet den Gegner.", unlockLevel: 3, manaCost: 5, hpCost: 0, cooldown: 4, check: "dex", tags: ["physisch"], effects: [{ kind: "debuff", stat: "dex", amount: 3, turns: 2 }, { kind: "stun", chance: 30 }], narration: "beissender grauer Rauch, Husten" },
      { id: "schurke_todesstoss", name: "Todesstoss", description: "Ein tödlicher Angriff aus dem Verborgenen.", unlockLevel: 4, manaCost: 8, hpCost: 0, cooldown: 5, check: "dex", tags: ["physisch"], effects: [{ kind: "damage", base: 10, die: 12, stat: "dex" }], narration: "ein einziger, kalter Moment" },
    ],
  },
  {
    id: "heiler",
    name: "Heiler",
    hidden: false,
    unlockFlavor: "",
    mainStat: "int",
    tags: ["heilig"],
    base: { hp: 36, mana: 25, str: 1, dex: 1, int: 2 },
    perLevel: { hp: 7, mana: 5 },
    skills: [
      { id: "heiler_handauflegen", name: "Handauflegen", description: "Heilt eigene Wunden.", unlockLevel: 1, manaCost: 5, hpCost: 0, cooldown: 2, check: "int", tags: ["heilig"], effects: [{ kind: "heal", base: 6, die: 8 }], narration: "warmes Licht schliesst Wunden" },
      { id: "heiler_lichtstrahl", name: "Lichtstrahl", description: "Ein gebündelter Strahl aus Licht.", unlockLevel: 1, manaCost: 4, hpCost: 0, cooldown: 1, check: "int", tags: ["heilig"], effects: [{ kind: "damage", base: 4, die: 8, stat: "int" }], narration: "goldener Strahl, blendend hell" },
      { id: "heiler_segen", name: "Segen", description: "Stärkt Körper und Geist.", unlockLevel: 2, manaCost: 5, hpCost: 0, cooldown: 4, check: "int", tags: ["heilig"], effects: [{ kind: "buff", stat: "int", amount: 2, turns: 3 }, { kind: "shield", amount: 5, turns: 2 }], narration: "leises Gebet, sanftes Leuchten" },
      { id: "heiler_reinigung", name: "Reinigung", description: "Heilt und stellt Mana wieder her.", unlockLevel: 3, manaCost: 0, hpCost: 0, cooldown: 4, check: "int", tags: ["heilig"], effects: [{ kind: "heal", base: 4, die: 6 }, { kind: "manaRestore", amount: 8 }], narration: "klares Wasser, das Gift und Müdigkeit fortspült" },
      { id: "heiler_wunder", name: "Wunder", description: "Eine grosse Heilung im letzten Moment.", unlockLevel: 4, manaCost: 14, hpCost: 0, cooldown: 6, check: "int", tags: ["heilig"], effects: [{ kind: "heal", base: 15, die: 12 }], narration: "Glocken, die niemand läutet; ein Moment der Gnade" },
    ],
  },

  /* ========================== VERSTECKTE KLASSEN ========================= */
  {
    id: "nekromant",
    name: "Nekromant",
    hidden: true,
    unlockFlavor: "Die Toten flüstern deinen Namen. Du hast ihnen zugehört – und sie gehorchen.",
    mainStat: "int",
    tags: ["untot", "schatten"],
    base: { hp: 34, mana: 35, str: 0, dex: 1, int: 4 },
    perLevel: { hp: 6, mana: 6 },
    skills: [
      { id: "nekro_knochendiener", name: "Knochendiener beschwören", description: "Ein Skelett kämpft einige Runden für dich.", unlockLevel: 1, manaCost: 8, hpCost: 0, cooldown: 4, check: "int", tags: ["untot"], effects: [{ kind: "summon", damagePerTurn: 5, turns: 3 }], narration: "Knochen kriechen aus der Erde und fügen sich zusammen" },
      { id: "nekro_lebensentzug", name: "Lebensentzug", description: "Stiehlt Leben und heilt dich damit.", unlockLevel: 1, manaCost: 6, hpCost: 0, cooldown: 2, check: "int", tags: ["untot", "schatten"], effects: [{ kind: "damage", base: 4, die: 8, stat: "int", lifesteal: 0.5 }], narration: "fahler Nebel, der Wärme aus dem Gegner saugt" },
      { id: "nekro_seuche", name: "Seuchenhauch", description: "Ein fauliger Atem, der lange schadet.", unlockLevel: 2, manaCost: 6, hpCost: 0, cooldown: 3, check: "int", tags: ["gift", "untot"], effects: [{ kind: "dot", perTurn: 4, turns: 4 }], narration: "grüner, süsslicher Dunst" },
      { id: "nekro_knochenpanzer", name: "Knochenpanzer", description: "Knochen umschliessen dich als Rüstung.", unlockLevel: 3, manaCost: 6, hpCost: 0, cooldown: 4, check: "int", tags: ["untot"], effects: [{ kind: "shield", amount: 14, turns: 2 }], narration: "Rippen und Schädel klappern zu einem Panzer" },
      { id: "nekro_totenpakt", name: "Totenpakt", description: "Opfert eigenes Blut für gewaltige Macht.", unlockLevel: 4, manaCost: 6, hpCost: 10, cooldown: 5, check: "int", tags: ["untot", "schatten"], effects: [{ kind: "damage", base: 14, die: 12, stat: "int", lifesteal: 0.3 }], narration: "ein Schwur in einer Sprache, die nicht für Lebende gemacht ist" },
    ],
  },
  {
    id: "drachenreiter",
    name: "Drachenreiter",
    hidden: true,
    unlockFlavor: "Ein Brüllen antwortet auf deinen Ruf. Schuppen glänzen über den Wolken – ein Drache hat dich erwählt.",
    mainStat: "str",
    tags: ["feuer", "physisch"],
    base: { hp: 42, mana: 15, str: 3, dex: 2, int: 0 },
    perLevel: { hp: 7, mana: 2 },
    skills: [
      { id: "drache_drachenruf", name: "Drachenruf", description: "Dein Drache stösst herab und greift an.", unlockLevel: 1, manaCost: 6, hpCost: 0, cooldown: 3, check: "str", tags: ["feuer", "physisch"], effects: [{ kind: "summon", damagePerTurn: 4, turns: 2 }, { kind: "damage", base: 2, die: 6, stat: "str" }], narration: "Schatten grosser Schwingen, Windstoss" },
      { id: "drache_flammenatem", name: "Flammenatem", description: "Drachenfeuer hüllt den Gegner ein.", unlockLevel: 1, manaCost: 5, hpCost: 0, cooldown: 2, check: "str", tags: ["feuer"], effects: [{ kind: "damage", base: 3, die: 8, stat: "str" }, { kind: "dot", perTurn: 2, turns: 2 }], narration: "eine Wand aus Feuer, schmelzender Stein" },
      { id: "drache_schuppenhaut", name: "Schuppenhaut", description: "Drachenschuppen schützen dich.", unlockLevel: 2, manaCost: 4, hpCost: 0, cooldown: 4, check: "str", tags: ["physisch"], effects: [{ kind: "shield", amount: 10, turns: 2 }], narration: "Haut verhärtet zu glänzenden Schuppen" },
      { id: "drache_sturzflug", name: "Sturzflug", description: "Ein Angriff aus der Luft, der betäuben kann.", unlockLevel: 3, manaCost: 6, hpCost: 0, cooldown: 3, check: "dex", tags: ["physisch"], effects: [{ kind: "damage", base: 7, die: 10, stat: "str" }, { kind: "stun", chance: 30 }], narration: "aus den Wolken, wie ein fallender Stern" },
      { id: "drache_drachenzorn", name: "Drachenzorn", description: "Ihr beide entfesselt eure ganze Wut.", unlockLevel: 4, manaCost: 10, hpCost: 0, cooldown: 5, check: "str", tags: ["feuer", "physisch"], effects: [{ kind: "damage", base: 14, die: 12, stat: "str" }], narration: "Brüllen, Feuer und Stahl in einem Atemzug" },
    ],
  },
  {
    id: "schattenwandler",
    name: "Schattenwandler",
    hidden: true,
    unlockFlavor: "Niemand hat dich gesehen. Niemand wird dich je sehen. Die Schatten öffnen dir ihre Tür.",
    mainStat: "dex",
    tags: ["schatten"],
    base: { hp: 34, mana: 20, str: 1, dex: 4, int: 1 },
    perLevel: { hp: 6, mana: 3 },
    skills: [
      { id: "schatten_schritt", name: "Schattenschritt", description: "Verschwindet und taucht hinter dem Gegner auf.", unlockLevel: 1, manaCost: 5, hpCost: 0, cooldown: 3, check: "dex", tags: ["schatten"], effects: [{ kind: "dodge", turns: 1 }, { kind: "damage", base: 3, die: 6, stat: "dex" }], narration: "ein Flackern, dann ein Atem im Nacken" },
      { id: "schatten_klinge", name: "Schattenklinge", description: "Eine Klinge aus reiner Dunkelheit.", unlockLevel: 1, manaCost: 3, hpCost: 0, cooldown: 1, check: "dex", tags: ["schatten"], effects: [{ kind: "damage", base: 3, die: 8, stat: "dex" }], narration: "schwarzes Glas, das kein Licht spiegelt" },
      { id: "schatten_mantel", name: "Mantel der Nacht", description: "Unsichtbar für zwei Angriffe.", unlockLevel: 2, manaCost: 7, hpCost: 0, cooldown: 5, check: "dex", tags: ["schatten"], effects: [{ kind: "dodge", turns: 2 }], narration: "die Umrisse lösen sich auf" },
      { id: "schatten_furcht", name: "Albtraum", description: "Flösst lähmende Angst ein.", unlockLevel: 3, manaCost: 6, hpCost: 0, cooldown: 4, check: "int", tags: ["schatten"], effects: [{ kind: "stun", chance: 45 }, { kind: "debuff", stat: "str", amount: 2, turns: 2 }], narration: "Stimmen aus der Kindheit, kalte Finger" },
      { id: "schatten_hinrichtung", name: "Hinrichtung", description: "Aus dem Nichts – ein einziger tödlicher Stoss.", unlockLevel: 4, manaCost: 10, hpCost: 0, cooldown: 5, check: "dex", tags: ["schatten", "physisch"], effects: [{ kind: "damage", base: 14, die: 12, stat: "dex" }], narration: "Stille. Dann nur noch Stille." },
    ],
  },
  {
    id: "runenmeister",
    name: "Runenmeister",
    hidden: true,
    unlockFlavor: "Die alten Zeichen glühen unter deinen Fingern. Du sprichst die Sprache, in der die Welt geschrieben wurde.",
    mainStat: "int",
    tags: ["rune"],
    base: { hp: 36, mana: 40, str: 0, dex: 1, int: 5 },
    perLevel: { hp: 6, mana: 7 },
    skills: [
      { id: "rune_explosion", name: "Explosionsrune", description: "Eine Rune, die beim Gegner detoniert.", unlockLevel: 1, manaCost: 6, hpCost: 0, cooldown: 1, check: "int", tags: ["rune", "feuer"], effects: [{ kind: "damage", base: 6, die: 8, stat: "int" }], narration: "glühende Linien, dann ein Donnerschlag" },
      { id: "rune_schutz", name: "Schutzrune", description: "Eine Rune, die Angriffe abfängt.", unlockLevel: 1, manaCost: 5, hpCost: 0, cooldown: 3, check: "int", tags: ["rune"], effects: [{ kind: "shield", amount: 12, turns: 2 }], narration: "kreisende Zeichen in der Luft" },
      { id: "rune_bann", name: "Bannrune", description: "Bindet den Gegner an Ort und Stelle.", unlockLevel: 2, manaCost: 7, hpCost: 0, cooldown: 4, check: "int", tags: ["rune"], effects: [{ kind: "stun", chance: 50 }], narration: "Ketten aus Licht schliessen sich" },
      { id: "rune_quelle", name: "Quellrune", description: "Zapft eine uralte Kraftquelle an.", unlockLevel: 3, manaCost: 0, hpCost: 0, cooldown: 4, check: "int", tags: ["rune"], effects: [{ kind: "manaRestore", amount: 16 }, { kind: "buff", stat: "int", amount: 2, turns: 2 }], narration: "der Boden summt, Runen erwachen" },
      { id: "rune_urwort", name: "Urwort", description: "Ein Wort aus der Schöpfung selbst.", unlockLevel: 4, manaCost: 16, hpCost: 0, cooldown: 6, check: "int", tags: ["rune"], effects: [{ kind: "damage", base: 16, die: 12, stat: "int" }], narration: "ein Laut, der die Wirklichkeit kurz zerreisst" },
    ],
  },
  {
    id: "lichtgeweihter",
    name: "Lichtgeweihter",
    hidden: true,
    unlockFlavor: "Ein Schwur, gesprochen im richtigen Moment. Licht durchströmt dich – du bist ein Schild für die Schwachen.",
    mainStat: "str",
    tags: ["heilig", "physisch"],
    base: { hp: 40, mana: 25, str: 3, dex: 1, int: 2 },
    perLevel: { hp: 8, mana: 4 },
    skills: [
      { id: "licht_heiligerschlag", name: "Heiliger Schlag", description: "Ein Hieb, getragen von Licht.", unlockLevel: 1, manaCost: 4, hpCost: 0, cooldown: 1, check: "str", tags: ["heilig", "physisch"], effects: [{ kind: "damage", base: 5, die: 8, stat: "str" }], narration: "die Klinge leuchtet weiss auf" },
      { id: "licht_aegis", name: "Ägide", description: "Ein Schild aus Licht.", unlockLevel: 1, manaCost: 5, hpCost: 0, cooldown: 3, check: "str", tags: ["heilig"], effects: [{ kind: "shield", amount: 12, turns: 2 }], narration: "goldener Schild aus Licht" },
      { id: "licht_gebet", name: "Kampfgebet", description: "Heilt und stärkt.", unlockLevel: 2, manaCost: 6, hpCost: 0, cooldown: 3, check: "int", tags: ["heilig"], effects: [{ kind: "heal", base: 5, die: 8 }, { kind: "buff", stat: "str", amount: 1, turns: 3 }], narration: "kurzes Gebet mitten im Kampf" },
      { id: "licht_urteil", name: "Urteil", description: "Licht richtet den Gegner; betäubt vielleicht.", unlockLevel: 3, manaCost: 7, hpCost: 0, cooldown: 4, check: "str", tags: ["heilig"], effects: [{ kind: "damage", base: 6, die: 8, stat: "str" }, { kind: "stun", chance: 30 }], narration: "eine Säule aus Licht fällt vom Himmel" },
      { id: "licht_erloesung", name: "Erlösung", description: "Grosser Lichtschlag, der dich heilt.", unlockLevel: 4, manaCost: 12, hpCost: 0, cooldown: 5, check: "str", tags: ["heilig"], effects: [{ kind: "damage", base: 12, die: 10, stat: "str", lifesteal: 0.4 }], narration: "Morgenröte im Kampfgetümmel" },
    ],
  },
  {
    id: "wildherz",
    name: "Wildherz",
    hidden: true,
    unlockFlavor: "Der Wald atmet mit dir. Wurzeln, Wölfe und Wind – sie alle erkennen dich als einen der Ihren.",
    mainStat: "int",
    tags: ["natur"],
    base: { hp: 38, mana: 28, str: 1, dex: 2, int: 3 },
    perLevel: { hp: 7, mana: 5 },
    skills: [
      { id: "wild_dornen", name: "Dornenranken", description: "Ranken umschlingen und verletzen.", unlockLevel: 1, manaCost: 5, hpCost: 0, cooldown: 2, check: "int", tags: ["natur"], effects: [{ kind: "damage", base: 3, die: 6, stat: "int" }, { kind: "dot", perTurn: 2, turns: 3 }], narration: "Dornen brechen aus dem Boden" },
      { id: "wild_rudel", name: "Ruf des Rudels", description: "Wölfe kämpfen an deiner Seite.", unlockLevel: 1, manaCost: 7, hpCost: 0, cooldown: 4, check: "int", tags: ["natur"], effects: [{ kind: "summon", damagePerTurn: 5, turns: 3 }], narration: "Heulen aus dem Unterholz" },
      { id: "wild_borke", name: "Borkenhaut", description: "Haut wie Eichenrinde.", unlockLevel: 2, manaCost: 5, hpCost: 0, cooldown: 4, check: "int", tags: ["natur"], effects: [{ kind: "shield", amount: 10, turns: 3 }], narration: "Rinde wächst über Arme und Brust" },
      { id: "wild_lebensbluete", name: "Lebensblüte", description: "Eine Blüte, die Wunden heilt.", unlockLevel: 3, manaCost: 7, hpCost: 0, cooldown: 3, check: "int", tags: ["natur"], effects: [{ kind: "heal", base: 8, die: 8 }], narration: "eine weisse Blüte öffnet sich, Duft nach Regen" },
      { id: "wild_urgewalt", name: "Urgewalt", description: "Die Wut des Waldes in Bärengestalt.", unlockLevel: 4, manaCost: 10, hpCost: 0, cooldown: 5, check: "str", tags: ["natur", "physisch"], effects: [{ kind: "damage", base: 12, die: 12, stat: "int" }, { kind: "buff", stat: "str", amount: 2, turns: 2 }], narration: "Fell, Krallen, ein Brüllen aus alter Zeit" },
    ],
  },
  {
    id: "sturmrufer",
    name: "Sturmrufer",
    hidden: true,
    unlockFlavor: "Der Blitz hat dich gefunden und nicht getötet. Seitdem singt der Sturm in deinen Adern.",
    mainStat: "int",
    tags: ["blitz"],
    base: { hp: 34, mana: 32, str: 1, dex: 2, int: 4 },
    perLevel: { hp: 6, mana: 6 },
    skills: [
      { id: "sturm_blitz", name: "Kettenblitz", description: "Ein Blitz, der vielleicht betäubt.", unlockLevel: 1, manaCost: 5, hpCost: 0, cooldown: 1, check: "int", tags: ["blitz"], effects: [{ kind: "damage", base: 4, die: 8, stat: "int" }, { kind: "stun", chance: 15 }], narration: "grelles Zucken, Ozongeruch" },
      { id: "sturm_rueckenwind", name: "Rückenwind", description: "Der Wind trägt dich – schneller und schwerer zu treffen.", unlockLevel: 1, manaCost: 4, hpCost: 0, cooldown: 3, check: "dex", tags: ["blitz"], effects: [{ kind: "buff", stat: "dex", amount: 3, turns: 2 }, { kind: "dodge", turns: 1 }], narration: "Böen heben dich fast vom Boden" },
      { id: "sturm_donner", name: "Donnerschlag", description: "Eine Schockwelle, die schwächt.", unlockLevel: 2, manaCost: 6, hpCost: 0, cooldown: 3, check: "int", tags: ["blitz"], effects: [{ kind: "damage", base: 4, die: 6, stat: "int" }, { kind: "debuff", stat: "str", amount: 2, turns: 2 }], narration: "ein Knall, der durch Knochen geht" },
      { id: "sturm_auge", name: "Auge des Sturms", description: "Ruhe in dir, Chaos um dich.", unlockLevel: 3, manaCost: 0, hpCost: 0, cooldown: 4, check: "int", tags: ["blitz"], effects: [{ kind: "manaRestore", amount: 12 }, { kind: "shield", amount: 6, turns: 1 }], narration: "plötzliche Stille, während der Sturm kreist" },
      { id: "sturm_gewitter", name: "Himmelszorn", description: "Ein ganzes Gewitter entlädt sich.", unlockLevel: 4, manaCost: 14, hpCost: 0, cooldown: 5, check: "int", tags: ["blitz"], effects: [{ kind: "damage", base: 13, die: 12, stat: "int" }, { kind: "stun", chance: 25 }], narration: "zehn Blitze auf einmal, Nacht wird Tag" },
    ],
  },
];

const CLASS_BY_ID = new Map(CLASSES.map((c) => [c.id, c]));
const SKILL_BY_ID = new Map(CLASSES.flatMap((c) => c.skills.map((s) => [s.id, s] as const)));

export function getClass(id: string): ClassDef {
  const c = CLASS_BY_ID.get(id);
  if (!c) throw new Error(`Unbekannte Klasse: ${id}`);
  return c;
}

export function findClass(id: string): ClassDef | undefined {
  return CLASS_BY_ID.get(id);
}

export function findSkill(id: string) {
  return SKILL_BY_ID.get(id);
}
