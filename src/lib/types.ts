/** Typy danych gry (public/data/*.json) i modelu BN. */

import type { Attribute } from "./rules";

// ---------------------------------------------------------------------------
// Dane gry przeniesione z karty postaci
// ---------------------------------------------------------------------------

/** Wariant zasad: Pod Bronia (baza) albo Pelne Domowe. */
export type Ruleset = "pod_bronia" | "domowe";

/** Pola nadpisujace baze w wariancie domowym (fallback pole-po-polu). */
export interface EntryVariants<T> {
  domowe?: Partial<T>;
}

export interface ProfessionLevel {
  level: number;
  title: string;
  status: string;
  characteristics: string[];
  skills: string[];
  talents: string[];
  trappings: string[];
}

export interface Profession {
  races: string[];
  characteristics_pending?: boolean;
  levels: ProfessionLevel[];
  class?: string;
  source?: string;
  page?: number | string;
  variants?: EntryVariants<Profession>;
  /** Profesja renegata: moze po niej przyjsc ktos z innej profesji magicznej (np. zbiegly czarodziej). */
  renegade?: boolean;
  /** Profesja zaawansowana (np. elfi kaplani, poziomy 3-5): wchodzi sie po danym poziomie innej profesji. */
  entry?: { from: string; level: number };
  /** Tradycja zaklec profesji, glowna dla BN (np. Magia Vaula u Kaplana-Kowala). */
  spellLore?: string;
  /** Najnizszy poziom BN, na ktorym generator losuje te profesje (elfi kaplani - heroiczny). */
  minTier?: TierId;
}

export interface GameClass {
  description: string;
  careers: string[];
}

export type ClassesData = Record<string, GameClass>;

export type TalentMaxType = "none" | "fixed" | "characteristic" | "special";

export interface TalentMax {
  type: TalentMaxType;
  value?: number;
  attr?: string;
  attr_name?: string;
}

export interface Talent {
  max: TalentMax;
  max_raw?: string | null;
  tests?: string | null;
  description?: string;
  source?: string;
  /** Kod cechy, do ktorej talent dodaje +5 (np. Urodzony Wojownik -> WW). */
  adds_characteristic?: string;
  /** Talent zwieksza Zywotnosc o Bonus z Wytrzymalosci (Twardziel). */
  wounds_toughness_bonus?: boolean;
  /** Najnizszy poziom BN, na ktorym generator daje ten talent (np. Wysoka Magia - heroiczny). */
  minTier?: TierId;
  variants?: EntryVariants<Talent>;
}

export interface SkillDef {
  name: string;
  attr: string;
  grouped: boolean;
}

export type RaceTalent =
  | { type: "fixed"; name: string }
  | { type: "choice"; options: string[] }
  | { type: "random"; count: number };

export interface RaceDef {
  randomMin: number;
  randomMax: number;
  characteristics: Record<string, number>;
  woundsIncludeStrength: boolean;
  fate: number;
  resilience: number;
  extraPoints: number;
  movement: number;
  skills: string[];
  talents: RaceTalent[];
}

export interface RacesData {
  randomTalentsTable: { min: number; max: number; name: string }[];
  races: Record<string, RaceDef>;
}

// ---------------------------------------------------------------------------
// Dane generatora (edytowalne recznie)
// ---------------------------------------------------------------------------

/** Cecha Stworzenia (creature_traits.json). */
export interface CreatureTrait {
  /** Cecha negatywna (Slaby, Chorowity...) - dla stworzen ponizej ich minimalnego poziomu. */
  negative?: boolean;
  /** Modyfikatory cech (kod -> wartosc). */
  modifiers?: Partial<Record<Attribute, number>>;
  /** Premie do umiejetnosci (nazwa -> wartosc), np. Czujny: Percepcja +30. */
  skills?: Record<string, number>;
  /** Zmiana Szybkosci. */
  movement?: number;
  /**
   * Warunkowa redukcja obrazen za kazdy poziom cechy (najwyzej maxRank), np. Suche Kosci: 2 przeciw
   * broni nieobuchowej - na karcie w nawiasie: "Głowa 5 (7)".
   */
  conditionalReduction?: { perRank: number; maxRank?: number; against: string };
  /** Czy cecha bierze udzial w losowaniu cech opcjonalnych. */
  randomPool: boolean;
  description: string;
  /** Pelny tekst zasady z podrecznika (jesli rozni sie od krotkiego opisu). */
  rules?: string;
  source?: string;
  /** Inne nazwy tej cechy (Bestiariusz 2.0, opisy stworzen), np. Czempion: ["Mistrz"]. */
  aliases?: string[];
}

/** Profil Bohatera z Bestiariusza (hero_profiles.json). */
export interface HeroProfile {
  modifiers: Partial<Record<Attribute, number>>;
  traits: string[];
  description: string;
  source?: string;
}

/**
 * Id poziomow (kolejnosc rosnaca). Etykiety w tiers.json; stare id zostaly dla zgodnosci z zapisanymi BN:
 * slaby = Nowicjusz, sredni = Zwykly, obyty = Doswiadczony, zaawansowany = Niezwykly,
 * doswiadczony = Zaawansowany, heroiczny = Ekspert, legendarny = Legenda.
 */
export type TierId =
  | "slaby"
  | "sredni"
  | "obyty"
  | "zaawansowany"
  | "doswiadczony"
  | "weteran"
  | "wybitny"
  | "heroiczny"
  | "mistrz"
  | "arcymistrz"
  | "legendarny"
  | "heros";

export const TIER_IDS: readonly TierId[] = [
  "slaby",
  "sredni",
  "obyty",
  "zaawansowany",
  "doswiadczony",
  "weteran",
  "wybitny",
  "heroiczny",
  "mistrz",
  "arcymistrz",
  "legendarny",
  "heros"
];

/** Poziom zaawansowania BN (tiers.json). */
export interface TierDef {
  label: string;
  description: string;
  /** Waga przy calkowicie losowym wyborze poziomu. */
  randomWeight: number;
  /** Budzet PD [od, do] - PD ponad rozwiniecia z tworzenia postaci (PG s. 47-49). */
  xp: [number, number];
  /** Maksymalna liczba profesji w sciezce. */
  maxCareers: number;
  /** [dom] Wagi poziomu profesji koncowej przy losowej sciezce (ograniczone przez settings.careers.levelMinXp). */
  finalLevel?: Record<string, number>;
  /** [dom] Liczba etapow rozwoju stworzenia (jak poziomy profesji). */
  stages?: number;
  /** Szansa, ze profesja z 5. poziomem (Arcymag) dojdzie do niego (Ekspert 0,5%, Legenda 50%, Heros zawsze). */
  level5Chance?: number;
  /** Mala losowa szansa na profil bohatera (Weteran, Doborowy, Pomniejszy/Wielki Bohater) - wykluczajace sie. */
  heroProfileChances?: { profile: string; chance: number }[];
  /** Zaklecia: najwyzszy PZ oraz odchylenie liczby zaklec tajemnych od Bonusu z Int. */
  /**
   * extraLores: szanse na kolejne tradycje (po kolei) dla ras z settings.multiLoreRaces.
   * topSpells: ile najsilniejszych zaklec glownej tradycji BN zna na pewno.
   */
  /** casterAdvances: rozwiniecia Splatania i Jezyka (Magicznego) stworzen czarujacych z cechy Rzucanie Czarow. */
  spells: { maxCn: number; arcane: [number, number]; extraLores?: number[]; topSpells?: number; casterAdvances?: number };
}

/**
 * Premia archetypu na poziomie BN: losowa premia z zakresu `bonus`, a potem
 * laczne rozwiniecia przyciete do [min, max]. Progi nie nachodza na siebie,
 * wiec wyzszy poziom tego samego BN jest zawsze lepszy w kluczowych rzeczach.
 */
export interface KeyBonus {
  bonus: [number, number];
  min?: number;
  max?: number;
}

export interface GeneratorSettings {
  /** Rozwiniecia za kazdy ukonczony poziom profesji (minimum na poziom). */
  advancePerLevel: number;
  /** Najmniejsze rozwiniecie za obecny, nieukonczony poziom profesji. */
  currentLevelMin: number;
  /** Ile najwazniejszych umiejetnosci archetypu dostaje premie (wysokosc - w poziomie BN). */
  keySkillCount: number;
  /** Ile najwazniejszych cech archetypu dostaje premie (wysokosc - w poziomie BN). */
  keyCharCount: number;
  /** "archetype": S i Wt stale, reszta wg kolejnosci cech archetypu; "bestiary": doslownie. */
  heroProfileShape: "archetype" | "bestiary";
  /** Progi k100 dla liczby cech opcjonalnych. */
  traitRoll: { upTo: number; count: number }[];
  defaultTraitWeight: number;
  /** Limit poziomow talentu bez maksimum (dla czytelnosci BN). */
  unlimitedTalentCap: number;
  /** Rasy, ktorych czarodzieje moga poznac kolejne tradycje tajemne (spells.extraLores). */
  multiLoreRaces?: string[];
  /** Rzadkie talenty rasy (np. Krew Aenariona u Wysokich Elfow: 1%, u szlachty 5%). */
  raceTalents?: { race: string; talent: string; chance: number; archetypes?: Record<string, number> }[];
  /** Rzuty na cechy: przyciecie wyniku, czesc BN z rzutami w kolejnosci, liczba zamian (charRolls.ts). */
  charRolls?: import("./charRolls").CharRollSettings;
  /**
   * Talenty kupowane za PD: stackable - talenty, ktore BN rozwija ponad 1. poziom (reszta najwyzej 1),
   * do sumy poziomow profesji majacych ten talent + stackBonus; freeWeight - waga talentow przy
   * swobodnym wydawaniu PD (ponad 1 talent na poziom profesji, ktory jest zawsze).
   */
  talents?: { stackable: string[]; stackBonus: number; freeWeight: number };
  /**
   * Tworzenie postaci: ile rozwiniec dostaje kazda Cecha (charMin) i kazda z 8 Umiejetnosci (skillMin)
   * 1. poziomu profesji, zanim reszta pojdzie wg priorytetow archetypu (do potegi power).
   */
  /** Tworzenie postaci BN; skillAdvances - darmowe rozwiniecia Umiejetnosci profesji (RAW 40, [dom] BN 25). */
  creation?: { charMin: number; skillMin: number; power: number; skillAdvances?: number };
  /**
   * [dom] Sciezka wielu profesji: levelMinXp - od ilu PD mozliwy 3./4. poziom; previousLevel - wagi poziomu
   * wczesniejszych profesji; outsideArchetype - szansa na wczesniejsza profesje spoza archetypu; incompleteChance -
   * szansa, ze BN zmienia profesje przed ukonczeniem poziomu (+100 PD); prevTalentWeight - waga Talentow z nizszych poziomow.
   */
  careers?: {
    levelMinXp: Record<string, number>;
    previousLevel: Record<string, number>;
    outsideArchetype: number;
    incompleteChance: number;
    prevTalentWeight: number;
  };
}

export interface TiersData {
  settings: GeneratorSettings;
  tiers: Record<TierId, TierDef>;
}

/** Archetyp BN (archetypes.json). */
export interface Archetype {
  description: string;
  /** Kluczowe cechy w kolejnosci waznosci (kody). */
  characteristics: Attribute[];
  /** Profesje -> waga. */
  professions: Record<string, number>;
  /** Kluczowe umiejetnosci (pelna nazwa lub nazwa bazowa, np. "Broń Biała"). */
  keySkills: string[];
  /** Preferowane talenty (nazwa lub nazwa bazowa) -> waga. */
  talents: Record<string, number>;
  /** Wagi cech opcjonalnych (brak = waga domyslna). */
  traits?: Record<string, number>;
  /** Preferowane specjalizacje: nazwa bazowa -> {specjalizacja: waga}. */
  specializations?: Record<string, Record<string, number>>;
  /** Talenty brane zawsze, gdy pojawia sie na poziomie profesji (np. Magia Prosta). */
  requiredTalents?: string[];
  /** Zestaw pancerza (klucz z weapons.json armourSets) wg poziomu BN. */
  armour?: Partial<Record<TierId, string>>;
}

// ---------------------------------------------------------------------------
// Zaklecia, bron, stworzenia, mutacje
// ---------------------------------------------------------------------------

export interface SpellDef {
  name: string;
  /** Klucz tradycji (Prosta, Tajemna, Ognia, Metalu...). */
  lore: string;
  /** Poziom Zaklecia (PZ). */
  cn: number;
  range: string;
  target: string;
  duration: string;
  description: string;
  source: string;
  page: number;
  /** Elfie Zaklecia Tajemne: tradycje, ktore czarujacy musi znac wszystkie. */
  requires?: string[];
  winds?: string[];
}

/** Modlitwa: Blogoslawienstwo albo Cud (prayers.json). */
export interface PrayerDef {
  name: string;
  kind: "błogosławieństwo" | "cud";
  gods: string[];
  /** Aspekt boga, ktorego kaplani znaja ten Cud (Ranald: Nocny Włóczęga...). */
  aspect?: string;
  range: string;
  target: string;
  duration: string;
  description: string;
  /** Cud liczony w symulatorze walk: 1k10 (+ PS) Obrazen w obszarze, bez BWt, z Zatruciem. */
  attack?: { sl?: boolean; ignoreTb?: boolean; poison?: boolean };
  source: string;
  page: number;
}

export interface PrayersData {
  gods: string[];
  prayers: PrayerDef[];
}

export interface SpellsData {
  /** rule = regula tradycji z podrecznika (np. Ognia: +1 poziom Podpalenia). */
  lores: Record<string, { label: string; wind: string | null; rule?: string }>;
  spells: SpellDef[];
}

export interface WeaponDef {
  group: string;
  /** "jednoręczna", "dwuręczna", "druga ręka", "z siodła"... */
  hands?: string;
  twoHanded?: boolean;
  reach?: string;
  range?: string;
  /** Obrazenia broni (bez BS); null = brak obrazen (np. arkan). */
  damage: number | null;
  /** Czy do obrazen dodaje sie Bonus z Sily. */
  sb: boolean;
  /** Zalety ("A albo B" = wybor przed rzutem). */
  qualities: string[];
  /** Wady. */
  flaws?: string[];
  shield?: number;
  note?: string;
  enc?: string;
  availability?: string;
  source?: string;
  page?: number;
}

/** Wagi wyboru broni dla wyposazenia "broń ręczna" / "broń dwuręczna". */
export interface WeaponChoice {
  default: Record<string, number>;
  race?: Record<string, Record<string, number>>;
  archetype?: Record<string, Record<string, number>>;
  creatureGroup?: Record<string, Record<string, number>>;
}

export interface ArmourDef {
  type: string;
  locations: string[];
  ap: number;
  qualities: string[];
  penalty?: string;
}

export interface WeaponsData {
  melee: Record<string, WeaponDef>;
  ranged: Record<string, WeaponDef>;
  armour: Record<string, ArmourDef>;
  armourSets: Record<string, string[]>;
  /** Stare nazwy broni (zapisane BN) -> nazwy z kart. */
  legacy: Record<string, string>;
  handWeapon: WeaponChoice;
  twoHandedWeapon: WeaponChoice;
  qualities: Record<string, string>;
  /** Wlasne odmiany broni rasy (krasnoludzki topor zamiast topora), z szansa. */
  raceVariants?: Record<string, { chance: number; weapons: Record<string, string> }>;
}

/** Warunki dopasowania (rasa, grupa stworzen, archetyp) - wszystkie podane musza pasowac do jednego z wpisow. */
export interface CraftModifier {
  races?: string[];
  groups?: string[];
  archetypes?: string[];
  /** Opis pochodzenia wyrobu ("krasnoludzka robota"). */
  label?: string;
  /** Zalety, ktore przedmiot ma zawsze (np. elfie "Wytrzymały 1", "Wyśmienity 1"). */
  always?: string[];
  flawMult?: number;
  qualityMult?: number;
  flaws?: Record<string, number>;
  qualities?: Record<string, number>;
}

export interface CraftMaterial {
  label: string;
  races: string[];
  chance: Partial<Record<TierId, number>>;
  weapon?: { qualities: string[]; byName?: Record<string, string[]> };
  armour?: { types: string[]; qualities: string[]; apBonus?: Record<string, number> };
  description: string;
  source: string;
  page: number;
}

export interface CraftData {
  qualities: Record<string, string>;
  flaws: Record<string, string>;
  tiers: Record<TierId, { flaw: number; quality: number; maxQualities: number }>;
  defaultFlaws: Record<string, number>;
  defaultQualities: Record<string, number>;
  modifiers: CraftModifier[];
  materials: Record<string, CraftMaterial>;
}

/** Efekty przedmiotu magicznego, runy albo wlasciwosci Broni Chaosu liczone w statystykach. */
export interface ItemEffects {
  damage?: number;
  /** Premia do umiejetnosci broni, na ktorej jest przedmiot. */
  skill?: number;
  chars?: Partial<Record<Attribute, number>>;
  ap?: number;
  wounds?: number;
  qualities?: string[];
}

// ---------------------------------------------------------------------------
// Generator przedmiotow magicznych i lupow (artefacts.json, loot.json)
// ---------------------------------------------------------------------------

/** Wiersz tabeli k100 (min-max) z opcjonalnymi zasadami dla generatora. */
export interface TableRow {
  min: number;
  max: number;
  name: string;
  text?: string;
  cursed?: boolean;
  /** Przeklety wynik: rzuc jeszcze raz w tej tabeli, by ustalic moc. */
  reroll?: boolean;
  /** Wyniki, przy ktorych przeklety przedmiot ma tez dobroczynna moc (mikstury 99-100). */
  rerollOn?: number[];
  /** Dodatkowe rzuty generatora: species, attack, spell, powerStone... */
  rolls?: string[];
  runes?: "weapon" | "armour" | "talisman";
  noWp?: boolean;
  wp?: string | number;
  effects?: ItemEffects;
  duration?: string;
  ingredients?: string;
  noEffect?: boolean;
  twice?: boolean;
  thrice?: boolean;
  flaw?: boolean;
  major?: boolean;
  permanentMinor?: boolean;
  lores?: string[];
  lore?: string;
  count?: number | string;
  wpDice?: string;
  ap?: number;
  qualities?: string[];
  column?: string;
  dice?: string;
  value?: number;
  damage?: number;
  /** Podtabela k10 rodzaju broni: [od, do, nazwa]. */
  d10?: [number, number, string][];
  ranged?: boolean;
  special?: "silver" | "runes" | "chaos" | "daemon";
  klauser?: number;
  regular?: number;
  master?: number;
  death?: boolean;
  melee?: boolean;
  thrown?: boolean;
}

export interface WeaponAbility {
  name: string;
  text: string;
  melee?: [number, number];
  ranged?: [number, number];
  cursed?: boolean;
  rolls?: string[];
  effects?: ItemEffects;
}

export interface RenownedItem {
  name: string;
  wp: number | null;
  value: string;
  enc: number;
  availability: string;
  text: string;
}

export interface ArtefactCategory {
  name: string;
  wp?: string;
  limit?: string;
  intro?: string;
  /** Rzut w ogolnej tabeli Zalet i Wad przedmiotow magicznych. */
  itemQualities?: boolean;
  items?: TableRow[];
  // Amunicja
  kinds?: TableRow[];
  columns?: Record<string, TableRow[]>;
  powers?: Record<string, { text: string; cursed?: boolean; rolls?: string[] }>;
  // Pancerze
  pieces?: TableRow[];
  enchantmentCount?: TableRow[];
  protection?: TableRow[];
  enchantments?: TableRow[];
  wizardry?: TableRow[];
  // Bronie
  types?: TableRow[];
  abilityCount?: TableRow[];
  abilities?: WeaponAbility[];
  might?: TableRow[];
  silver?: string;
  chaos?: string;
  daemon?: string;
  renowned?: RenownedItem[];
}

export interface ArtefactsData {
  note: string;
  source: string;
  categoryTable: TableRow[];
  categories: Record<string, ArtefactCategory>;
  tables: {
    characteristic: string[];
    species: TableRow[];
    attackProtection: TableRow[];
    spellLore: TableRow[];
    powerStones: TableRow[];
    blessings: TableRow[];
    qualities: { qualities: TableRow[]; flaws: TableRow[] };
    weaponQualities: { qualities: TableRow[]; flaws: TableRow[] };
    charArmour: TableRow[];
    charWeapon: TableRow[];
    minorCurses: TableRow[];
    majorCurses: TableRow[];
  };
  klauser: { intro: string; armour: TableRow[]; weapon: TableRow[]; death: TableRow[] };
  runeCount: TableRow[];
}

/** Lokacja w tabeli lupow; pola "szansa:kosci" ("25:1k10") albo same kosci; null = brak. */
export interface LootLocation {
  id: string;
  name: string;
  group: string;
  status: "brąz" | "srebro" | "złoto";
  description: string;
  money: { p: string | null; s: string | null; zk: string | null };
  domestic: string | null;
  gems: string | null;
  art: string | null;
  cloth: string | null;
  scrolls: string | null;
  grimoire: string | null;
  magic: string | null;
  /** Dodatkowe tabele przedmiotow: [klucz tabeli, "szansa:kosci"]; "bron"/"pancerz" - z Wadami. */
  extra: [string, string][];
  added?: boolean;
}

export interface LootTable {
  label: string;
  /** Wartosc sztuki w monetach Statusu lokacji ("2k10", "1k10*5"). */
  valueDice?: string;
  rows?: TableRow[];
  byStatus?: Record<string, TableRow[]>;
}

export interface LootData {
  note: string;
  levels: { level: number; label: string }[];
  coinByStatus: Record<string, "p" | "s" | "zk">;
  locations: LootLocation[];
  tables: Record<string, LootTable>;
  weaponFlaws: TableRow[];
  armourFlaws: TableRow[];
  /** Ceny z listy PG (narzedzia/build_loot_prices.py): p - pensy za sztuke, qty - sztuk w zestawie, q - Zalety z nazwy. */
  prices?: {
    note: string;
    items: Record<string, LootPrice>;
    gear: Record<string, LootPrice>;
  };
}

export interface LootPrice {
  p: number;
  src: string;
  qty?: number;
  q?: number;
}

export interface RuneDef {
  name: string;
  sl: number;
  effect: string;
  page: number;
  master?: boolean;
  effects?: ItemEffects;
}

export interface ChaosPropertyDef {
  name: string;
  god: string;
  effect: string;
  page: number;
  effects?: ItemEffects;
}

/** Szablon przedmiotu magicznego do losowania (treasures.json). */
export interface TreasureDef {
  name: string;
  /** weapon/armour = zaklina bron albo pancerz BN; item = osobny przedmiot; potion = losowa mikstura. */
  kind: "weapon" | "armour" | "item" | "potion";
  description: string;
  source: string;
  page?: number;
  weight: number;
  minTier?: TierId;
  forRaces?: string[];
  forGroups?: string[];
  forTalents?: string[];
  forLores?: string[];
  forCasters?: boolean;
  forBloodlines?: string[];
  /** Umiejetnosc, ktora BN musi miec (np. Broń Zasięgowa (Łuk) dla przekletego luku). */
  needsSkill?: string;
  /** Bron/pancerz tego rodzaju, ktory przedmiot zastepuje (albo dodaje, gdy extra). */
  replaces?: string | null;
  extra?: boolean;
  runes?: "weapon" | "armour" | "talisman";
  chaos?: [number, number];
  /** Bron demoniczna - demon wg boga BN (daemons w treasures.json). */
  daemon?: boolean;
  material?: string;
  cursed?: boolean;
  effects?: ItemEffects;
}

/** Przedmioty runiczne - losowane osobno od pozostalych przedmiotow magicznych. */
export interface RunicData {
  /** Szansa na przedmiot z runa tymczasowa wg poziomu. */
  temporary: Partial<Record<TierId, number>>;
  /** Szansa na trwaly przedmiot runiczny wg poziomu. */
  permanent: Partial<Record<TierId, number>>;
  /** Mnoznik obu szans wg rasy (krasnoludy czesciej, elfy rzadko); stworzenia nie maja run. */
  raceMult: Record<string, number>;
  /** Zwykle runy trwalego przedmiotu (najwyzej 3 - Prawo Trzech). */
  regularCount: Partial<Record<TierId, [number, number]>>;
  /** Szansa na dodatkowa rune mistrzowska (najwyzej 1 - Prawo Zazdrosci). */
  masterChance: Partial<Record<TierId, number>>;
  /** Liczba run tymczasowych (najwyzej 3, bez mistrzowskich). */
  temporaryCount: Partial<Record<TierId, [number, number]>>;
  temporaryNote: string;
}

export interface TreasuresData {
  chances: Record<TierId, number[]>;
  runic: RunicData;
  fitWeight: number;
  /** Mnoznik wagi szablonu wg rodzaju (drobiazgi czesciej niz bron i pancerz). */
  kindWeight?: Partial<Record<TreasureDef["kind"], number>>;
  /** Mnoznik szans na przedmioty magiczne (nie runiczne) wg rasy - krasnoludy rzadziej. */
  itemRaceMult?: Record<string, number>;
  craft: CraftData;
  runes: Record<"weapon" | "armour" | "talisman", RuneDef[]>;
  chaosProperties: ChaosPropertyDef[];
  /** Demony broni demonicznej: bog -> pomniejszy/wiekszy. */
  daemons: Record<string, Record<"lesser" | "greater", { name: string; benefit: string }>>;
  greaterDaemonChance: Partial<Record<TierId, number>>;
  items: TreasureDef[];
}

/** Jakosc wykonania broni/pancerza BN. */
export interface ItemCraft {
  qualities: string[];
  flaws: string[];
  material?: string;
  label?: string;
}

/** Przedmiot magiczny BN. */
export interface NpcMagicItem {
  /** Szablon z treasures.json (albo nazwa mikstury). */
  template: string;
  name: string;
  /** Bron albo "pancerz", na ktorej jest przedmiot. */
  base?: string;
  runes?: string[];
  /** Runa tymczasowa - gasnie po pierwszym zadzialaniu. */
  temporary?: boolean;
  properties?: string[];
  /** Demon uwieziony w broni demonicznej. */
  daemon?: string;
}

/** Stworzenie z bestiariusza (creatures.json). Wartosci cech jak w ksiazce. */
export interface CreatureDef {
  name: string;
  source: string;
  page: number;
  /** Grupa w generatorze (Chaos, Nieumarli, Wampiry...) i opcjonalna podgrupa (Zwierzoludzie...). */
  group: string;
  subgroup?: string;
  family: string;
  unique?: boolean;
  /** Nadpisuje rodzine: istota rozumna, moze miec profesje (wampir, ogr). */
  civilized?: boolean;
  /** Wybierana jak rasa ("Ludzie i rasy"): zawsze z archetypem, dowolny archetyp i profesje ludzi (ogr). */
  asRace?: boolean;
  /** Dozwolone archetypy (z wagami przy losowaniu); brak = wszystkie. */
  archetypes?: Record<string, number>;
  /** Szansa, ze BN tego stworzenia bez wybranego archetypu dostanie profesje (wampir 1, ogr 0,5). */
  archetypeChance?: number;
  /** Sz, WW ... Ogd, Żyw; null = stworzenie nie posiada cechy ("–"). */
  stats: Record<string, number | null>;
  skills: { name: string; value: number }[];
  talents: string[];
  traits: string[];
  optional: string[];
  abilities: { name: string; description: string }[];
  trappings: string[];
  /** Domyslny poziom BN stworzenia - profil z ksiazki (np. Wojownik Chaosu: Niezwykly); brak = Nowicjusz. */
  minTier?: TierId;
  /** Przedzial poziomow wzgledem domyslnego [od, do] (nadpisuje settings.tierSpan), np. szkielet [0, 2]. */
  tierSpan?: [number, number];
  /** Rozwoj za PD liczony od poczatku tego poziomu zamiast domyslnego (czempion rozwija sie dalej jak szkielet). */
  xpFrom?: TierId;
  /** PD "zuzyte" na przemiane (czempion ze szkieletu) - odejmowane od budzetu rozwoju. */
  turningXp?: number;
  /**
   * Cechy rosnace z poziomem BN: nazwa -> wartosc dla kolejnych poziomow od domyslnego; lista
   * wartosci = losowo jedna z nich (np. Pancerz [4, [4, 4, 5], [4, 5, 6]]).
   */
  tierTraits?: Record<string, (number | number[])[]>;
  /** Status z bloku (dodatki, np. "Srebro 4"). */
  status?: string | null;
}

export interface CreatureFamily {
  civilized?: boolean;
  skills: Record<string, number>;
  traits: Record<string, number>;
  /** Domyslna szansa na profesje (gdy stworzenie nie ma wlasnej archetypeChance). */
  archetypeChance?: number;
  /** Domyslne archetypy rodziny z wagami. */
  archetypes?: Record<string, number>;
  /** Jedyne profesje rodziny (profesje ludzi i wlasne, np. Bestigor) z wagami. */
  careers?: Record<string, number>;
  /** Zdziczala rodzina: bez umiejetnosci i talentow z settings.feral (Wiedza, Czytanie/Pisanie...). */
  feral?: boolean;
}

export interface CreatureFamiliesData {
  settings: {
    tierFactor: Record<TierId, number>;
    /** Rozwiniecia ponad umiejetnosci z ksiazki. */
    skillBonus?: Record<TierId, number>;
    /** Rozwiniecia cech z charCodes (tylko cechy, ktore stworzenie ma). */
    charAdvances?: Record<TierId, number>;
    charCodes?: Attribute[];
    /**
     * Rozwoj bestii za PD (jak u ludzi, budzet z tiers.json liczony od minimalnego poziomu
     * stworzenia) zamiast stalych premii skillBonus/charAdvances.
     */
    xpDevelopment?: {
      /** Priorytet cech (waga = priorytet^2 / koszt). */
      chars: Partial<Record<Attribute, number>>;
      /** Priorytet umiejetnosci wg pasowania rodziny: [prog, priorytet] od najwyzszego progu. */
      fitPriority: [number, number][];
      /** Umiejetnosci rozwijane przez kazda bestie (np. Odporność) i ich priorytet. */
      extraSkills: Record<string, number>;
      /** Mnoznik PD bestii (0.5 = 4000 PD czlowieka to 2000 PD na rozwoj bestii). */
      xpScale?: number;
      /**
       * Limit rozwiniec KUPIONYCH za PD (ponad umiejetnosci rodziny i profil z ksiazki) jednej
       * umiejetnosci i cechy wg wpisanych PD: [od PD, umiejetnosc, cecha], rosnaco; brak cechy = bez limitu.
       */
      advanceCap?: [number, number, number?][];
    };
    /** Rozrzut rzutu cech bestii: 11 +- spread zamiast 2k10 (mniejsza roznorodnosc). */
    rollSpread?: number;
    /** Przedzial poziomow stworzenia wzgledem domyslnego (minTier): [-2, 3] = dwa nizej, trzy wyzej. */
    tierSpan?: [number, number];
    /** Zdziczale ludy (orki, zwierzoludzie): umiejetnosci i talenty profesji, ktorych nie rozwijaja. */
    feral?: { skills: string[]; talents: string[]; keep?: string[] };
    traitCount: Record<TierId, number>;
    optionalChance: Record<TierId, number>;
    tierLabels: Record<TierId, string>;
    /** Kolejnosc grup stworzen w generatorze (pozostale na koncu). */
    groupOrder?: string[];
  };
  families: Record<string, CreatureFamily>;
  notCivilized: string[];
}

/** Przedmiot magiczny (Wiatry Magii) z premiami do czarowania. */
export interface MagicItem {
  name: string;
  /** Nazwy w wyposazeniu profesji oznaczajace ten przedmiot. */
  matches: string[];
  description: string;
  channelSL?: number;
  castSL?: number;
  /** Zmiana PZ zaklec tradycji wlasciciela i wspolnych tajemnych. */
  cnMod?: number;
  scroll?: boolean;
  /** Przedmioty z tej samej grupy (np. szaty) nie sumuja sie - liczy sie najlepszy. */
  group?: string;
  source?: string;
  page?: number;
  random?: { weight?: number; lores?: string[] };
}

export interface MagicItemsData {
  talents: Record<string, { castSL?: number; channelSL?: number; note?: string }>;
  items: MagicItem[];
  magicItemTrappings: string[];
}

/** Wampiry (dodatek): Linie Krwi, Dary Krwi i Slabosci w formacie wierszy mutacji. */
export interface VampiresData {
  creatures: string[];
  giftsPerTier: Record<TierId, number>;
  bloodlineGiftWeight: number;
  ageByTier: Record<TierId, number>;
  bloodlines: (MutationRow & {
    gifts: string[];
    weaknesses: string[];
    lores: string;
    /** Archetypy wg Preferowanych Profesji linii (z wagami). */
    archetypes?: Record<string, number>;
    /** Zamilowanie linii do czarow (Nekrarcha 3, Strigoi 0,5). */
    magic?: number;
    casting?: VampireCasting;
    /** Jedyne dozwolone profesje (Strigoi: proste, dzikie). */
    professions?: string[];
    /** Bez pancerza - poza magicznym od heroicznego (Strigoi). */
    noArmour?: boolean;
    /** Cechy Stworzen linii (Strigoi: Regeneracja). */
    traits?: string[];
    /** [dom] Rozmiar linii od domyslnego poziomu stworzenia; oslabiony (ponizej) zostaje Sredni (Strigoi: Duzy). */
    size?: string;
    turning?: VampireTurning;
    /** Tabela k100 Preferowanych Profesji (waga = szerokosc przedzialu); "Wampirzy X" - patrz careerAlternatives. */
    careers?: Record<string, number>;
  })[];
  gifts: (MutationRow & { limit?: string; recommended?: string })[];
  weaknesses: MutationRow[];
  /** Profesje Alternatywne: "Wampirzy Kawalerzysta" -> zwykla profesja "Kawalerzysta". */
  careerAlternatives?: Record<string, string>;
  /** Dary Krwi profesji na poziomach 1-4 (wampirze profesje i Profesje Alternatywne). */
  careerGifts?: Record<string, string[][]>;
  /** Rozwiniecia Splatania i Jezyka (Magicznego) wampira na poziomie, mnozone przez magic / 2. */
  magicAdvances?: Partial<Record<TierId, number>>;
}

/** Przemiana czlowieka w wampira tej Linii Krwi (Krwawy Pocałunek). */
export interface VampireTurning {
  /** Premie do Cech wzgledem czlowieka. */
  modifiers: Partial<Record<"WW" | "US" | "S" | "Wt" | "I" | "Zw" | "Zr" | "Int" | "SW" | "Ogd", number>>;
  movement: number;
  /** 12 Umiejetnosci Rasowych linii: 3 dostaja +5, 3 kolejne +3. */
  skills: string[];
  /** 5 Talentow linii; "A lub B" - jeden z nich, "losowy" - z Tabeli Losowych Talentow. */
  talents: string[];
  trappings: string[];
}

/** Czarowanie wampirow danej Linii Krwi. */
export interface VampireCasting {
  /** Szansa, ze wampir czaruje, wg poziomu (brak poziomu = wcale). */
  chance: Partial<Record<TierId, number>>;
  /** Co najmniej tyle rozwiniec Splatania i Jezyka (Magicznego). */
  minAdvances?: number;
  maxArcane?: number;
  maxPetty?: number;
  /** Tradycje zamiast tradycji linii (np. "Zwierząt albo Nekromancja"). */
  lores?: string;
  /** Tylko zaklecia bezposrednie: zadajace Obrazenia albo rzucane na siebie. */
  direct?: boolean;
}

/** Formy [meska, zenska]: nazwy profesji i tytuly poziomow ("Profesja|poziom"). */
export interface ProfessionTitlesData {
  professions: Record<string, [string, string]>;
  titles: Record<string, [string, string]>;
}

/** Liczba albo kosci rzucane przy losowaniu mutacji, np. "k10", "-2k10". */
export type MutationValue = number | string;

export type MutationSeverity = "trivial" | "minor" | "major";

export interface MutationRow {
  min: number;
  max: number;
  name: string;
  effect?: string;
  modifiers?: Partial<Record<Attribute, MutationValue>>;
  skills?: Record<string, MutationValue>;
  movement?: number;
  wounds?: number;
  armour?: number;
  headArmour?: number;
  /** Gorny limit cechy, np. Ogłada nie wyzej niz 0. */
  maxChar?: Partial<Record<Attribute, number>>;
  trait?: string;
  rollLocation?: boolean;
  /** Wiersz "rzuc na wyzsza tabele". */
  reroll?: MutationSeverity;
}

export interface MutationsData {
  settings: {
    chance: number;
    mentalShare: number;
    /** "handbook" - tabele Mutant's Handbook wg powagi; "core" - tabele z podrecznika. */
    source?: "handbook" | "core";
    severity?: { min: number; max: number; table: MutationSeverity }[];
    severityPerMutation?: number;
    severityMaxBonus?: number;
  };
  physical: MutationRow[];
  mental: MutationRow[];
  handbook?: Record<"physical" | "mental", Record<MutationSeverity, MutationRow[]>>;
  /** Dary Chaosu (Warriors of Chaos): grupy BN i ich szanse wg poziomu oraz tabela k10. */
  chaosGifts?: {
    groups: Record<string, { creatures?: string[]; talents?: string[]; chances: Record<TierId, number[]> }>;
    rows: MutationRow[];
  };
  locations: { min: number; max: number; name: string }[];
}

export interface SpecializationsData {
  options: Record<string, string[]>;
  linked: string[][];
  lores: { lore: string; wind: string }[];
}

export interface NameTable {
  male: string[];
  female: string[];
  surnames: string[];
}

export interface GroupRow {
  count: number;
  /** Archetyp (dla ras i stworzen cywilizowanych); pusty dla bestii. */
  archetype: string;
  /** Stworzenie z bestiariusza (zamiast rasy). */
  creature?: string;
  /** Grupa stworzen - kazdy BN wiersza losowany z niej osobno ("Nieumarli", "Chaos › Zwierzoludzie"). */
  creatureGroup?: string;
  tier: TierId;
  /** Gorna granica losowania poziomu (od tier do tierTo). */
  tierTo?: TierId;
  race?: string;
  commander?: boolean;
  label?: string;
  // Dokladny kreator (jak dla pojedynczego BN); puste = losowo.
  sex?: Sex;
  /** PD: zamiast budzetu poziomu albo dodane do niego (bez poziomu - poziom wg PD). */
  xp?: number;
  /** Gorna granica losowania PD (od xp do xpTo). */
  xpTo?: number;
  xpMode?: "zamiast" | "dodaj";
  /** Sciezka profesji (kroki po kolei, ostatni = obecna). */
  path?: { profession: string; level?: number | null }[];
  heroProfile?: string;
  traits?: string[];
  randomTraits?: boolean;
  bloodline?: string;
  turned?: boolean;
  /** Stworzenie rozumne bez profesji (jak bestia). */
  noArchetype?: boolean;
}

/** Rola w spotkaniu: trzon (zwykli), wsparcie (inni, mniej liczni), strzelec, magia, bestia, lider. */
export type EncounterRole = "trzon" | "wsparcie" | "strzelec" | "magia" | "bestia" | "lider";

/** Kto moze wystapic w motywie: stworzenie albo archetyp (z rasa i profesjami). */
export interface EncounterUnit {
  role: EncounterRole;
  creature?: string;
  /** Archetyp BN; przy stworzeniu rozumnym - jego archetyp (Ork Wojownik). */
  archetype?: string;
  race?: string;
  /** Obecna profesja (jedna losowana z listy), np. ["Doker"]. */
  professions?: string[];
  /** Najnizszy poziom profesji (Nekromanta zna Nekromancje dopiero od 2.). */
  careerLevel?: number;
  /** Stworzenie rozumne bez profesji (jak bestia). */
  noArchetype?: boolean;
  /** Dodatkowe Cechy Stworzen, np. ["Rzucanie Czarów (Nekromancji)"]. */
  traits?: string[];
  /** Waga losowania w swojej roli (domyslnie 1). */
  weight?: number;
  /** Najwiecej takich w grupie (np. jeden szaman). */
  max?: number;
  /** Poziom wzgledem bazowego [od, do] (stworzenie: minTier, archetyp: Nowicjusz); domyslnie [0, 3], lider [1, 6]. */
  tiers?: [number, number];
  /** Etykieta BN w grupie ("Herszt"). */
  label?: string;
  /** Jednostka z nazwy skladu ("Orkowie z szamanem") - zawsze co najmniej jedna. */
  must?: boolean;
}

/** Sklad motywu: "same szkielety", "orkowie i gobliny"... */
export interface EncounterVariant {
  name: string;
  weight?: number;
  /** Szansa na lidera 0-1 (gdy uzytkownik nie wybral); bez jednostki "lider" - nigdy. */
  leader?: number;
  /** Liczebnosc calej grupy [od, do]; domyslnie [1, 16]. */
  size?: [number, number];
  units: EncounterUnit[];
}

/** Motyw spotkania (encounter_themes.json). */
export interface EncounterTheme {
  name: string;
  /** Rodzaj: "Ludzie", "Zielonoskórzy", "Nieumarli"... */
  category: string;
  /** Miejsca z listy EncounterData.places. */
  places: string[];
  description: string;
  weight?: number;
  variants: EncounterVariant[];
}

export interface EncounterData {
  places: string[];
  categories: string[];
  themes: EncounterTheme[];
}
export interface GroupPreset {
  description: string;
  rows: GroupRow[];
}

// ---------------------------------------------------------------------------
// Model BN
// ---------------------------------------------------------------------------

export type Sex = "M" | "K";

/** Jeden przebyty poziom profesji. */
export interface CareerStep {
  profession: string;
  level: number;
  /** Dodatkowe rozwiniecia na poziomie juz przebytym (poziom BN ponad sciezke profesji) - nie pokazywane na sciezce. */
  extra?: boolean;
}

export interface NpcSkill {
  name: string;
  advances: number;
}

export interface NpcTalent {
  name: string;
  level: number;
}

export interface NpcMutation {
  /** gift = Dar Chaosu (tabela Oka Bogow); bloodline/blood/weakness = Linia Krwi, Dar Krwi, Slabosc wampira. */
  kind: "physical" | "mental" | "gift" | "bloodline" | "blood" | "weakness";
  name: string;
  /** Tabela Mutant's Handbook; brak = tabele z podrecznika. */
  table?: MutationSeverity;
  location?: string;
  /** Wyniki kosci z wiersza, np. { "Zw": -7, "skill:Atletyka": 4 }. */
  rolled?: Record<string, number>;
}

/** Sekcje BN, ktore mozna zablokowac przed ponownym losowaniem. */
/** Osobowosc i wyglad BN: Motywacja, potrzeba i powiazanie z BG (EMG), wyglad (PG s. 39-40), reszta [dom]. */
export interface NpcPersona {
  motivation?: string;
  /** Cechy charakteru (forma wg plci). */
  traits?: string[];
  mannerism?: string;
  /** Znak szczegolny wygladu. */
  feature?: string;
  need?: string;
  /** Skad BN zna BG (opcjonalny zaczep fabularny). */
  acquaintance?: string;
  age?: number;
  height?: number;
  eyes?: string;
  hair?: string;
}

export interface PersonalityData {
  motivations: { name: string; hint: string; deity?: boolean }[];
  motivationWeights: Record<string, Record<string, number>>;
  deities: Record<string, string[]>;
  needs: { text: string; dark?: boolean }[];
  acquaintances: string[];
  appearance: Record<
    string,
    {
      age: { base: number; dice: string; tierYears: number };
      height: { base: number; dice: number; explode?: boolean };
      eyesTwice?: boolean;
      eyes: string[];
      hair: string[];
    }
  >;
  colorBands: number[];
  traits: [string, string][];
  mannerisms: PersonaEntry[];
  features: PersonaEntry[];
  accents: string[];
  scarPlaces: string[];
  tattoos: string[];
  birthmarks: string[];
  smells: string[];
  pets: string[];
}

export interface PersonaEntry {
  text: string;
  sex?: Sex;
  races?: string[];
  notRaces?: string[];
}

export type NpcSection = "tozsamosc" | "rzuty" | "rozwoj" | "cechyStworzen";

export const NPC_SECTIONS: readonly NpcSection[] = ["tozsamosc", "rzuty", "rozwoj", "cechyStworzen"];

/** Zapisywalny BN - tylko dane zrodlowe; wartosci koncowe liczy computeNpc(). */
export interface Npc {
  id: string;
  version: 1;
  name: string;
  sex: Sex;
  /** Rasa (dla stworzen: nazwa stworzenia). */
  race: string;
  /** Stworzenie z bestiariusza - baza cech to wartosci z ksiazki minus 10. */
  creature?: string;
  /** Budzet PD BN i ile z niego wydano na rozwoj (ponad tworzenie postaci). */
  xp?: { budget: number; spent: number };
  /** PD podane recznie: budget - zamiast budzetu poziomu, bonus - dodane do niego (ujemne - odjete). */
  xpSpec?: { budget?: number; bonus?: number };
  /** Rzuty bez ograniczen BN (pelne 2k10, najwyzsze do cech kluczowych) - zachowywane przy ponownym rzucie. */
  freeRolls?: boolean;
  /** Wampir przemieniony z czlowieka: cechy czlowieka + premie Linii Krwi zamiast profilu z bestiariusza. */
  turned?: boolean;
  /** Archetyp; pusty dla bestii bez profesji. */
  archetype: string;
  tier: TierId;
  /** Etykieta w grupie (np. "Herszt"). */
  label?: string;
  /** Nazwa grupy/spotkania w bibliotece (np. "Banda z traktu"). */
  group?: string;
  careerPath: CareerStep[];
  /** Wyniki 2k10 na cechy. */
  rolls: Record<Attribute, number>;
  /** Rozwiniecia cech (profesja + premie archetypu). */
  charAdvances: Record<Attribute, number>;
  skills: NpcSkill[];
  talents: NpcTalent[];
  /** Cechy Stworzen. */
  traits: string[];
  /** Profile bohaterow (np. Dowodca Oddzialu). */
  heroProfiles: string[];
  /** Bron (nazwy z weapons.json). */
  weapons: string[];
  /** Elementy pancerza (nazwy z weapons.json). */
  armour: string[];
  /** Jakosc wykonania broni i pancerza (nazwa -> Zalety/Wady, material). */
  craft?: Record<string, ItemCraft>;
  /** Przedmioty magiczne (zaklete bronie, runy, talizmany...). */
  magicItems?: NpcMagicItem[];
  /** Zaklecia (nazwy z spells.json). */
  spells: string[];
  /** Modlitwy (nazwy z prayers.json); brak w starych zapisach - wtedy z talentow i cech. */
  prayers?: string[];
  mutations: NpcMutation[];
  /** Osobowosc i wyglad (personality.json); brak u bestii. */
  persona?: NpcPersona;
  trappings: string[];
  money: string;
  notes: string;
  /** Wybrane specjalizacje (nazwa bazowa -> specjalizacja), dla spojnosci. */
  specChoices: Record<string, string>;
  locks: Partial<Record<NpcSection, boolean>>;
  createdAt: string;
}
