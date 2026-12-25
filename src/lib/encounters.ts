/**
 * Szybkie spotkanie: grupa BN dobrana do druzyny (ilu BG, wydane PD, jak walcza) i trudnosci 1-5.
 * Zamiast tabel - symulator walk (combatSim): kandydat na grupe walczy z druzyna z generatora,
 * a program wzmacnia albo oslabia sklad (liczebnosc, poziomy, lider), az wynik trafi w trudnosc.
 * Szukanie uzywa probek jednostek (pamietanych), prognoza - gotowych BN, ktorych widzi MG.
 */
import { fight, npcFighter, type Fighter, type FightOptions } from "./combatSim";
import { creatureTierRange } from "./creatures";
import { chance, defaultRng, pick, seedRng, shuffle, weightedPick, type Rng } from "./dice";
import * as gd from "./gameData";
import { generateNpc, type GenSpec, type PathStep } from "./generator";
import { TIER_IDS, type EncounterRole, type EncounterTheme, type EncounterUnit, type EncounterVariant, type GroupRow, type Npc } from "./types";

/** Druzyna graczy: ilu wojownikow, srednio walczacych i niewalczacych oraz wydane PD (na BG). */
export interface PartySpec {
  warriors: number;
  semi: number;
  civil: number;
  xp: number;
}

export type Difficulty = 1 | 2 | 3 | 4 | 5;

export interface DifficultyDef {
  label: string;
  hint: string;
  /** Szansa przegranej druzyny (hardness, 0-1): cel i przedzial. */
  target: number;
  band: [number, number];
}

export interface EncounterSpec {
  party: PartySpec;
  difficulty: Difficulty;
  /** Motyw z nazwy; bez niego losowany z miejsca i / albo rodzaju. */
  theme?: string;
  place?: string;
  category?: string;
  /** Lider: tak / nie; bez wyboru - wg motywu. */
  leader?: boolean;
  /** Liczebnosc grupy [od, do]; bez - wg motywu i liczby BG. */
  size?: [number, number];
}

/** Prognoza z symulacji (0-1): wygrana druzyny, utrata Zywotnosci, srednio wylaczonych BG. */
export interface Forecast {
  win: number;
  loss: number;
  downed: number;
  rounds: number;
  /** Trudnosc, w ktorej przedzial wpada wynik. */
  difficulty: Difficulty;
}

export interface Encounter {
  theme: string;
  variant: string;
  description: string;
  rows: GroupRow[];
  members: Npc[];
  forecast: Forecast;
  /** Czego prognoza nie obejmuje (np. Eteryczni bez broni magicznej). */
  warnings: string[];
  /** Skonczyl sie czas liczenia, zanim sklad trafil w trudnosc. */
  timedOut?: boolean;
  /** Nie dalo sie trafic w trudnosc: "za slaba" / "za mocna" najblizsza mozliwa grupa. */
  miss?: "za słaba" | "za mocna";
}

/**
 * [dom] Trudnosc = szansa wygranej druzyny: 85-99 / 73-82 / 54-70 / 30-53 / ponizej 30%.
 * Granice w polowie przerw miedzy przedzialami; miara to szansa przegranej (1 - wygrana).
 */
export const DIFFICULTIES: Record<Difficulty, DifficultyDef> = {
  1: { label: "Łatwe", hint: "rozgrzewka: 85–99% szans na wygraną", target: 0.08, band: [0.01, 0.165] },
  2: { label: "Umiarkowane", hint: "kilka ran: 73–82% szans na wygraną", target: 0.225, band: [0.165, 0.285] },
  3: { label: "Wymagające", hint: "ktoś może paść: 54–70% szans na wygraną", target: 0.38, band: [0.285, 0.465] },
  4: { label: "Wyzwanie", hint: "wygrana niepewna: 30–53% szans", target: 0.585, band: [0.465, 0.7] },
  5: { label: "Zabójcze", hint: "poniżej 30% szans — potrzebny plan albo ucieczka", target: 0.82, band: [0.7, 0.95] }
};

/**
 * Najwiecej BN w spotkaniu. Bez podanej liczebnosci tez najwyzej 2 na BG + 1: premia za przewage
 * liczebna nie ma w symulatorze limitu, wiec prognoza dla hord bylaby zawyzona.
 */
const MAX_SIZE = 16;
/** Druzyny o tym samym opisie: tylu BG kazdego rodzaju, mieszanych w PARTIES roznych druzyn. */
const HEROES = 16;
const PARTIES = 48;
/** Losowych grup na ocene skladu przy szukaniu. */
const SAMPLES = 4;
const QUICK_FIGHTS = 320;
/** Tyle walk wystarcza, zeby odrzucic sklad daleki od celu. */
const ROUGH_FIGHTS = 40;
const FINAL_FIGHTS = 1000;
/** Do tego poziomu BN (Zaawansowany) jednostka dostaje poziom profesji z motywu (careerLevel). */
const CAREER_LEVEL_TIER = TIER_IDS.indexOf("doswiadczony");
/** Limit szukania w ms (bez przygotowania druzyny) - siega go tylko wolny telefon. */
const TIME_LIMIT = 10000;

// ---------------------------------------------------------------------------
// Druzyna
// ---------------------------------------------------------------------------

const SEMI = ["Strażnik", "Oprych", "Zwiadowca"];
const CIVIL = ["Uczony", "Czarodziej", "Kapłan", "Kupiec", "Złodziej"];
const partyCache = new Map<string, Fighter[][]>();

/** Druzyny z generatora (ludzie, bez losowych Cech): te same zalozenia co w symulatorze groznosci. */
export function partyFighters(p: PartySpec): Fighter[][] {
  const key = `${p.warriors}|${p.semi}|${p.civil}|${p.xp}`;
  const known = partyCache.get(key);
  if (known) return known;
  const rng = seedRng(7919);
  const poolOf = (archetypes: string[], count: number) =>
    Array.from({ length: count ? HEROES : 0 }, (_, k): Fighter => {
      const archetype = archetypes[k % archetypes.length];
      const f = npcFighter(generateNpc({ archetype, race: "Człowiek", randomTraits: false, noHeroRoll: true, xp: p.xp }, rng));
      // Punkty Szczescia, ogien na Regeneracje, srodki na roje.
      return { ...f, name: archetype, fortune: 2, fire: 0.2, antiSwarm: true };
    });
  const pools = [
    { count: p.warriors, list: poolOf(["Wojownik"], p.warriors) },
    { count: p.semi, list: poolOf(SEMI, p.semi) },
    { count: p.civil, list: poolOf(CIVIL, p.civil) }
  ];
  const parties = Array.from({ length: PARTIES }, () =>
    pools
      .flatMap(({ count, list }) => shuffle(list, rng).slice(0, count))
      // Jedna bron magiczna w druzynie.
      .map((f, i) => (i === 0 ? { ...f, attack: { ...f.attack, magical: true } } : f))
  );
  if (partyCache.size > 20) partyCache.clear();
  partyCache.set(key, parties);
  return parties;
}

// ---------------------------------------------------------------------------
// Ocena grupy
// ---------------------------------------------------------------------------

interface Score {
  win: number;
  loss: number;
  downed: number;
  rounds: number;
}

/** Rozgrywa walki kazdej grupy z kazda druzyna; wynik usredniony. */
function evaluate(parties: Fighter[][], groups: Fighter[][], fights: number, rng: Rng): Score {
  const out: Score = { win: 0, loss: 0, downed: 0, rounds: 0 };
  for (let i = 0; i < fights; i++) {
    const party = parties[i % parties.length];
    const foes = groups[(i + Math.floor(i / parties.length)) % groups.length];
    // Strzelcy zaczynaja z dystansu, reszta blisko.
    const opts: FightOptions = { distance: foes.some((f) => f.shooter) ? [12, 30] : [2, 5] };
    const r = fight(party, foes, rng, 30, opts);
    out.win += r.winner === "A" ? 1 : r.winner === "remis" ? 0.5 : 0;
    out.loss += Math.min(1, r.dealtByB / party.reduce((t, f) => t + f.wounds, 0));
    out.downed += r.downedA;
    out.rounds += r.rounds;
  }
  return { win: out.win / fights, loss: out.loss / fights, downed: out.downed / fights, rounds: out.rounds / fights };
}

/** Miara trudnosci 0-1 (rosnie z sila grupy): szansa przegranej druzyny. */
export function hardness(s: Pick<Score, "win">): number {
  return 1 - s.win;
}

export function difficultyOf(h: number): Difficulty {
  for (const d of [1, 2, 3, 4] as const) if (h < DIFFICULTIES[d].band[1]) return d;
  return 5;
}

// ---------------------------------------------------------------------------
// Sklad
// ---------------------------------------------------------------------------

/** Czesc grupy: jednakowi BN na jednym poziomie. */
interface Slot {
  unit: EncounterUnit;
  tier: number;
  count: number;
  profession?: string;
}

type Style = "horda" | "jakość" | "lider" | "mieszana";

function tierRange(u: EncounterUnit): [number, number] {
  const c = gd.getCreature(u.creature);
  const base = c ? TIER_IDS.indexOf(c.minTier ?? "slaby") : 0;
  const career = !!c && !u.noArchetype && gd.isCivilized(c.name);
  const [lo, hi] = c ? creatureTierRange(c, career) : [0, TIER_IDS.length - 1];
  const [from, to] = u.tiers ?? (u.role === "lider" ? [1, 6] : [0, 3]);
  const clamp = (x: number) => Math.max(lo, Math.min(hi, x));
  return [clamp(base + from), clamp(base + to)];
}

/** Rozumny przywodca dostaje profil Dowodcy Oddzialu; przewodnik stada nie. */
const isCommander = (u: EncounterUnit) => u.role === "lider" && (!u.creature || gd.isCivilized(u.creature));

/** Profesja jednostki: najnizszy poziom trzeba podac tylko slabszym BN, mocniejsi i tak go przekraczaja. */
function pathOf(s: Slot): PathStep[] | undefined {
  if (!s.profession) return undefined;
  const level = s.unit.careerLevel && s.tier <= CAREER_LEVEL_TIER ? s.unit.careerLevel : undefined;
  return [{ profession: s.profession, ...(level ? { level } : {}) }];
}

function slotSpec(s: Slot): GenSpec {
  const u = s.unit;
  const path = pathOf(s);
  const fixed = path?.some((p) => p.level);
  return {
    creature: u.creature,
    archetype: u.archetype,
    race: u.creature ? undefined : (u.race ?? (s.profession ? "Człowiek" : undefined)),
    noArchetype: u.noArchetype,
    ...(fixed ? { path } : { mainProfession: s.profession }),
    traits: u.traits,
    tier: TIER_IDS[s.tier],
    commander: isCommander(u) || undefined,
    label: u.label
  };
}

function toFighter(u: EncounterUnit, npc: Npc): Fighter {
  const f = npcFighter(npc);
  return (u.role === "strzelec" || npc.archetype === "Strzelec") && f.shot ? { ...f, shooter: true } : f;
}

const slotKey = (s: Slot) => JSON.stringify([s.unit, s.tier, s.profession]);
const total = (slots: Slot[]) => slots.reduce((t, s) => t + s.count, 0);

/** Probki jednostek na danym poziomie - generowane raz na losowanie spotkania. */
class Pool {
  private known = new Map<string, Fighter[]>();
  constructor(private rng: Rng) {}

  /** SAMPLES przykladowych grup o tym skladzie. */
  groups(slots: Slot[]): Fighter[][] {
    return Array.from({ length: SAMPLES }, (_, k) =>
      slots.flatMap((s) => {
        const list = this.sample(s);
        return Array.from({ length: s.count }, (_, i) => list[(k + i) % list.length]);
      })
    );
  }

  private sample(s: Slot): Fighter[] {
    const key = slotKey(s);
    let list = this.known.get(key);
    if (!list) this.known.set(key, (list = Array.from({ length: SAMPLES }, () => toFighter(s.unit, generateNpc(slotSpec(s), this.rng)))));
    return list;
  }
}

const CHIEF = "Przywódca";

/** Szansa roli na dolaczenie do grupy przy skladaniu (trzon jest zawsze). */
const ROLE_CHANCE: Record<EncounterRole, number> = { trzon: 1, wsparcie: 0.55, strzelec: 0.45, bestia: 0.4, magia: 0.35, lider: 0 };

function newSlot(unit: EncounterUnit, rng: Rng, count = 1): Slot {
  return { unit, tier: tierRange(unit)[0], count, profession: pick(unit.professions ?? [], rng) };
}

const pickUnit = (units: EncounterUnit[], rng: Rng) => weightedPick(units, (u) => u.weight ?? 1, rng);
const countOf = (slots: Slot[], u: EncounterUnit) => slots.filter((s) => s.unit === u).reduce((t, s) => t + s.count, 0);
const isFull = (slots: Slot[], u: EncounterUnit) => countOf(slots, u) >= (u.max ?? Infinity);

/** Przywodca z trzonu: poziom wyzej niz pozostali. */
function chiefOf(u: EncounterUnit): EncounterUnit {
  const [from, to] = u.tiers ?? [0, 3];
  return { ...u, role: "lider", tiers: [from + 1, to + 1], max: 1, must: undefined, label: CHIEF };
}

/** Pierwszy sklad: trzon, czasem inne role i lider; wszyscy na najnizszym poziomie z motywu. */
function compose(v: EncounterVariant, size: [number, number], leader: boolean, players: number, style: Style, rng: Rng): Slot[] {
  const slots: Slot[] = [];
  const by = (role: EncounterRole) => v.units.filter((u) => u.role === role);
  const factor = { horda: 1.6, jakość: 0.6, lider: 1, mieszana: 1.1 }[style];
  const n = Math.max(size[0], Math.min(size[1], Math.round(players * factor + (rng() - 0.5) * 2)));
  if (leader) {
    // Bez jednostki "lider" - przywodca z trzonu.
    slots.push(newSlot(pickUnit(by("lider"), rng) ?? chiefOf(pickUnit(by("trzon"), rng) ?? v.units[0]), rng));
  }
  const main = pickUnit(by("trzon"), rng) ?? v.units.find((u) => u.role !== "lider") ?? v.units[0];
  if (total(slots) < n) slots.push(newSlot(main, rng));
  for (const unit of v.units) if (unit.must && unit !== main && total(slots) < size[1]) slots.push(newSlot(unit, rng));
  for (const role of ["magia", "strzelec", "wsparcie", "bestia"] as const) {
    const unit = pickUnit(by(role).filter((u) => !u.must), rng);
    if (unit && total(slots) < n && chance(ROLE_CHANCE[role], rng)) slots.push(newSlot(unit, rng));
  }
  while (total(slots) < n && addMember(slots, v, rng));
  return raiseLeader(slots);
}

/** Dokłada jednego BN: najczesciej do trzonu, rzadziej nowa jednostka motywu. */
function addMember(slots: Slot[], v: EncounterVariant, rng: Rng): boolean {
  const free = slots.filter((s) => s.unit.role !== "lider" && !isFull(slots, s.unit));
  const fresh = v.units.filter((u) => u.role !== "lider" && !slots.some((s) => s.unit === u));
  // Najwyzej 4 rodzaje BN w grupie - wiecej robi zbieranine.
  if (fresh.length && (!free.length || (slots.length < 4 && chance(0.2, rng)))) {
    slots.push(newSlot(weightedPick(fresh, (u) => (u.weight ?? 1) * (u.role === "trzon" ? 1.5 : 0.7), rng)!, rng));
    return true;
  }
  const s = weightedPick(free, (x) => (x.unit.role === "trzon" ? 5 : x.unit.role === "magia" ? 0.4 : 1.5), rng);
  if (!s) return false;
  s.count++;
  return true;
}

/** Przywodca nie jest slabszy od podwladnych (o ile pozwala jego przedzial poziomow). */
function raiseLeader(slots: Slot[]): Slot[] {
  const lead = slots.find((s) => s.unit.role === "lider");
  if (lead) lead.tier = Math.min(Math.max(lead.tier, ...slots.map((s) => s.tier)), tierRange(lead.unit)[1]);
  return slots;
}

/** Laczy jednakowe czesci (ten sam BN na tym samym poziomie). */
function merge(slots: Slot[]): Slot[] {
  const out: Slot[] = [];
  for (const s of slots) {
    if (s.count <= 0) continue;
    const same = out.find((x) => x.unit === s.unit && x.tier === s.tier && x.profession === s.profession);
    if (same) same.count += s.count;
    else out.push({ ...s });
  }
  return out;
}

/** Zmienia poziom czesci grupy o 1; przy kilku BN czasem tylko jednego (weteran wsrod nowicjuszy). */
function shiftTier(slots: Slot[], up: boolean, style: Style, rng: Rng): boolean {
  const d = up ? 1 : -1;
  const lead = slots.find((s) => s.unit.role === "lider");
  const troops = Math.max(-1, ...slots.filter((s) => s !== lead).map((s) => s.tier));
  const can = slots.filter((s) => {
    const [lo, hi] = tierRange(s.unit);
    if (s.tier + d < lo || s.tier + d > hi) return false;
    // Przywodca nie jest slabszy od podwladnych.
    if (!lead) return true;
    return up ? s === lead || s.tier < lead.tier : s !== lead || lead.tier > troops;
  });
  const s = weightedPick(can, (x) => (x === lead ? (style === "lider" ? 6 : 2) : style === "lider" && up ? 0.7 : 1.5), rng);
  if (!s) return false;
  const kinds = slots.filter((x) => x.unit === s.unit).length;
  if (s.count > 1 && kinds < 2 && chance(style === "jakość" ? 0.3 : 0.6, rng)) {
    s.count--;
    slots.push({ ...s, count: 1, tier: s.tier + d });
  } else s.tier += d;
  return true;
}

function removeMember(slots: Slot[], min: number, keepLeader: boolean, rng: Rng): boolean {
  if (total(slots) <= min) return false;
  // Zostaje ostatni BN trzonu i ostatnia jednostka z nazwy skladu.
  const last = (s: Slot) => (s.unit.must ? countOf(slots, s.unit) === 1 : s.unit.role === "trzon" && !slots.some((x) => x !== s && x.unit.role === "trzon") && s.count === 1);
  const can = slots.filter((s) => (s.unit.role === "lider" ? !keepLeader && total(slots) > 1 : !last(s)));
  const s = weightedPick(can, (x) => (x.unit.role === "lider" ? 0.2 : x.count), rng);
  if (!s || (s.unit.role === "lider" && total(slots) === 1)) return false;
  s.count--;
  return true;
}

/** Jeden krok w gore albo w dol; false, gdy grupa jest juz na granicy motywu. */
function step(slots: Slot[], up: boolean, v: EncounterVariant, size: [number, number], keepLeader: boolean, style: Style, rng: Rng): Slot[] | undefined {
  const next = slots.map((s) => ({ ...s }));
  const byCount = chance({ horda: 0.75, jakość: 0.25, lider: 0.3, mieszana: 0.5 }[style], rng);
  const count = () => (up ? total(next) < size[1] && addMember(next, v, rng) : removeMember(next, size[0], keepLeader, rng));
  const tier = () => shiftTier(next, up, style, rng);
  return (byCount ? count() || tier() : tier() || count()) ? raiseLeader(merge(next)) : undefined;
}

// ---------------------------------------------------------------------------
// Szukanie i wynik
// ---------------------------------------------------------------------------

interface Candidate {
  slots: Slot[];
  h: number;
}

/** Wzmacnia / oslabia sklad, az miara trafi w cel; zwraca najblizszy sprawdzony. */
function tune(start: Slot[], v: EncounterVariant, size: [number, number], keepLeader: boolean, style: Style, target: number, tolerance: number, parties: Fighter[][], pool: Pool, rng: Rng, deadline: number): Candidate {
  const seen = new Map<string, number>();
  const measure = (slots: Slot[]) => {
    const key = slots.map((s) => `${slotKey(s)}x${s.count}`).sort().join("|");
    let h = seen.get(key);
    if (h === undefined) {
      const groups = pool.groups(slots);
      h = hardness(evaluate(parties, groups, ROUGH_FIGHTS, rng));
      if (Math.abs(h - target) < 0.25) h = hardness(evaluate(parties, groups, QUICK_FIGHTS, rng));
      seen.set(key, h);
    }
    return h;
  };
  let cur: Candidate = { slots: merge(start), h: 0 };
  cur.h = measure(cur.slots);
  let best = cur;
  // Kroki rosna, dopoki trzeba isc w te sama strone daleko od celu.
  let stride = 1;
  let lastUp: boolean | undefined;
  for (let i = 0; i < 40 && Date.now() < deadline; i++) {
    const diff = target - best.h;
    if (Math.abs(diff) <= tolerance) break;
    const up = target > cur.h;
    stride = Math.abs(target - cur.h) < 0.25 ? 1 : up === lastUp ? Math.min(8, stride * 2) : 2;
    lastUp = up;
    let slots: Slot[] | undefined = cur.slots;
    for (let k = stride; k > 0 && slots; k--) slots = step(slots, up, v, size, keepLeader, style, rng) ?? (slots === cur.slots ? undefined : slots);
    if (!slots) {
      if (cur === best) break;
      cur = best;
      continue;
    }
    cur = { slots, h: measure(slots) };
    if (Math.abs(target - cur.h) < Math.abs(target - best.h)) best = cur;
    // Bladzenie: wroc do najlepszego.
    else if (i % 6 === 5) cur = best;
  }
  return best;
}

function themesFor(spec: EncounterSpec): EncounterTheme[] {
  const all = gd.getEncounters().themes;
  if (spec.theme) return all.filter((t) => t.name === spec.theme);
  return all.filter((t) => (!spec.place || t.places.includes(spec.place)) && (!spec.category || t.category === spec.category));
}

/** Horda (sklad na 10 i wiecej BN) moze urosnac do liczebnosci podanej przez MG. */
const HORDE = 10;

/** Czy sklad pasuje do wyborow MG: liczebnosc (17 kuroliszkow to juz nie samotny potwor), lider. */
function variantFits(v: EncounterVariant, spec: EncounterSpec): boolean {
  const most = v.size?.[1] ?? HORDE;
  if (spec.size && most < HORDE && most < spec.size[0]) return false;
  if (spec.leader === true && most < 2) return false;
  return !(spec.leader === false && v.leader === 1);
}

/** Pasujace sklady motywu; gdy zaden nie pasuje, wybor MG i tak obowiazuje. */
function variantsFor(theme: EncounterTheme, spec: EncounterSpec): EncounterVariant[] {
  const fit = theme.variants.filter((v) => variantFits(v, spec));
  return fit.length ? fit : theme.variants;
}

/** Przywodca chciany przez MG albo z nazwy skladu ("Prorok i trzoda") nie odpada przy oslabianiu grupy. */
const leaderStays = (v: EncounterVariant, spec: EncounterSpec) => spec.leader ?? v.leader === 1;

function sizeFor(v: EncounterVariant, spec: EncounterSpec, players: number): [number, number] {
  const [low, most] = v.size ?? [1, MAX_SIZE];
  if (spec.size) return [spec.size[0], Math.max(spec.size[0], most < HORDE ? Math.min(most, spec.size[1]) : spec.size[1])];
  // Mala druzyna moze trafic na mniejsza grupe, niz zaklada motyw (jeden bohater - jeden zbir).
  const lo = Math.min(low, players);
  return [lo, Math.max(lo, Math.min(most, MAX_SIZE, 2 * players + 1))];
}

/** Kolejnosc BN: lider, magia, wsparcie, trzon..., w roli od najwyzszego poziomu. */
const ORDER: EncounterRole[] = ["lider", "magia", "wsparcie", "trzon", "strzelec", "bestia"];
const sorted = (slots: Slot[]) => [...slots].sort((a, b) => ORDER.indexOf(a.unit.role) - ORDER.indexOf(b.unit.role) || b.tier - a.tier);

function toRow(s: Slot): GroupRow {
  const spec = slotSpec(s);
  return {
    count: s.count,
    archetype: spec.archetype ?? "",
    tier: spec.tier!,
    ...(spec.creature ? { creature: spec.creature } : {}),
    ...(spec.race ? { race: spec.race } : {}),
    ...(spec.noArchetype ? { noArchetype: true } : {}),
    ...(spec.commander ? { commander: true } : {}),
    ...(spec.traits ? { traits: spec.traits } : {}),
    ...(spec.label ? { label: spec.label } : {}),
    ...(s.profession ? { path: pathOf(s) } : {})
  };
}

/** Bestie bez imion numerowane w calej grupie: Wilk 1, Wilk 2... */
export function numberUnnamed(members: Npc[]): void {
  const unnamed = new Map<string, Npc[]>();
  for (const m of members) if (m.creature && m.name === m.creature) unnamed.set(m.creature, [...(unnamed.get(m.creature) ?? []), m]);
  for (const [name, list] of unnamed) if (list.length > 1) list.forEach((m, i) => (m.name = `${name} ${i + 1}`));
}

/** Gotowi BN skladu. */
function build(slots: Slot[], rng: Rng): { members: Npc[]; fighters: Fighter[] } {
  const members: Npc[] = [];
  const fighters: Fighter[] = [];
  for (const s of slots) {
    for (let i = 0; i < s.count; i++) {
      const npc = generateNpc(slotSpec(s), rng);
      members.push(npc);
      fighters.push(toFighter(s.unit, npc));
    }
  }
  numberUnnamed(members);
  return { members, fighters };
}

/** Zalozenia prognozy, o ktorych MG powinien wiedziec przy tej grupie. */
function warningsFor(fighters: Fighter[], members: Npc[], slots: Slot[]): string[] {
  const out: string[] = [];
  if (fighters.some((f) => f.ethereal)) out.push("Eterycznych rani tylko magia. Prognoza zakłada jedną magiczną broń w drużynie; bez niej walka jest nie do wygrania.");
  if (members.some((m) => m.spells.length || m.prayers?.length) || slots.some((x) => x.unit.role === "magia")) out.push("Symulacja liczy tylko zaklęcia i Cuda zadające Obrażenia. Pozostałe mogą podnieść trudność.");
  return out;
}

export function generateEncounter(spec: EncounterSpec, rng: Rng = defaultRng): Encounter {
  const players = spec.party.warriors + spec.party.semi + spec.party.civil;
  if (players < 1) throw new Error("Drużyna musi mieć co najmniej jednego gracza.");
  let themes = themesFor(spec);
  if (!themes.length) throw new Error("Brak motywu dla wybranego miejsca i rodzaju.");
  const fitting = themes.filter((t) => t.variants.some((v) => variantFits(v, spec)));
  if (fitting.length) themes = fitting;
  const parties = partyFighters(spec.party);
  const { target, band } = DIFFICULTIES[spec.difficulty];
  const tolerance = Math.min(0.04, (band[1] - band[0]) / 4);
  const inBand = (h: number) => h >= band[0] && h < band[1];
  const pool = new Pool(rng);
  const deadline = Date.now() + TIME_LIMIT;

  // Losowy motyw: gdy nie da sie trafic w trudnosc, probuje nastepnego; wybrany - kilka skladow.
  type Found = Candidate & { theme: EncounterTheme; variant: EncounterVariant; size: [number, number]; style: Style };
  let best: Found | undefined;
  const tried = new Set<EncounterVariant>();
  for (let attempt = 0; attempt < 14 && Date.now() < deadline; attempt++) {
    const theme = weightedPick(themes, (t) => t.weight ?? 1, rng) ?? themes[0];
    const open = variantsFor(theme, spec);
    // Wybrany motyw: najpierw sklady jeszcze niesprawdzone.
    const fresh = open.filter((v) => !tried.has(v));
    const variant = weightedPick(fresh.length ? fresh : open, (v) => v.weight ?? 1, rng) ?? open[0];
    tried.add(variant);
    const size = sizeFor(variant, spec, players);
    const hasLeader = variant.units.some((u) => u.role === "lider");
    const leader = spec.leader ?? (hasLeader && chance(variant.leader ?? 0.5, rng));
    const style = weightedPick(["horda", "jakość", "lider", "mieszana"] as Style[], (s) => (s === "lider" ? (leader ? 1.2 : 0) : s === "mieszana" ? 1.2 : 1), rng)!;
    const start = compose(variant, size, leader, players, style, rng);
    const found = tune(start, variant, size, leaderStays(variant, spec), style, target, tolerance, parties, pool, rng, deadline);
    if (!best || Math.abs(found.h - target) < Math.abs(best.h - target)) best = { ...found, theme, variant, size, style };
    if (inBand(best.h)) break;
    if (themes.length > 1) themes = themes.filter((t) => t !== theme);
  }
  const { theme, variant, size, style } = best!;

  // Gotowi BN roznia sie od probek: losuje ich ponownie, a co druga nieudana proba poprawia tez sklad.
  let order = sorted(best!.slots);
  let result: { members: Npc[]; fighters: Fighter[]; score: Score; order: Slot[] } | undefined;
  for (let i = 0; i < 8; i++) {
    const { members, fighters } = build(order, rng);
    const score = evaluate(parties, [fighters], FINAL_FIGHTS, rng);
    const h = hardness(score);
    if (!result || Math.abs(h - target) < Math.abs(hardness(result.score) - target)) result = { members, fighters, score, order };
    if (inBand(hardness(result.score)) || Date.now() > deadline + 1500) break;
    if (i % 2) order = sorted(step(order, h < target, variant, size, leaderStays(variant, spec), style, rng) ?? order);
  }
  const { members, fighters, score } = result!;
  order = result!.order;
  const single = members.length === 1;
  if (single && members[0].label === CHIEF) members[0].label = undefined;
  const h = hardness(score);
  return {
    theme: theme.name,
    variant: variant.name,
    description: theme.description,
    // Samotny BN nikomu nie przewodzi.
    rows: order.map(toRow).map((r) => (single && r.label === CHIEF ? { ...r, label: undefined } : r)),
    members,
    forecast: { ...score, difficulty: difficultyOf(h) },
    warnings: warningsFor(fighters, members, order),
    ...(inBand(h) ? {} : { miss: h < band[0] ? "za słaba" : "za mocna", ...(Date.now() >= deadline ? { timedOut: true } : {}) })
  };
}
