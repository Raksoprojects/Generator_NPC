/**
 * Modlitwy BN: Blogoslawienstwa i Cuda (prayers.json).
 *
 * - Talent Błogosławieństwo i cecha Błogosławiony: wszystkie 6 Blogoslawienstw boga.
 * - Talent Inwokacja: jeden Cud, kolejne za PD - tu [dom] wg poziomu BN.
 * - Cecha Cuda (stworzenie): tak samo wg poziomu, ale co najmniej trzy.
 */
import { shuffle, type Rng } from "./dice";
import * as gd from "./gameData";
import { TIER_IDS, type Npc, type PrayerDef } from "./types";

/** Bog z nawiasu talentu albo cechy; "Taal i Rhya" to dwa kulty, "Kurnous [Taal]" - Taal. */
function godsOf(spec: string): string[] {
  return gd.getPrayers().gods.filter((g) => spec.includes(g));
}

/** Komu BN sluzy: bogowie z talentow i cech (ksiazkowych i wylosowanych). */
export function prayerGods(npc: Npc): { blessed: string[]; miracles: string[]; creature: boolean } {
  const blessed = new Set<string>();
  const miracles = new Set<string>();
  let creature = false;
  const read = (text: string, blessing: RegExp, miracle: RegExp): boolean => {
    const spec = /\((.+)\)/.exec(text)?.[1];
    const into = blessing.test(text) ? blessed : miracle.test(text) ? miracles : null;
    if (!spec || !into) return false;
    for (const g of godsOf(spec)) into.add(g);
    return into === miracles;
  };
  for (const t of npc.talents) read(t.name, /^Błogosławieństwo \(/, /^Inwokacja \(/);
  const book = (gd.getCreature(npc.creature)?.traits ?? []).map((t) => gd.resolvedBookTrait(npc.specChoices, t));
  for (const t of [...book, ...npc.traits]) if (read(t, /^Błogosławiony \(/, /^Cuda \(/)) creature = true;
  return { blessed: [...blessed], miracles: [...miracles], creature };
}

/** Modlitwy BN (nazwy z prayers.json). Bez losowania (stare zapisy) - pierwsze z listy. */
export function pickPrayers(npc: Npc, rng?: Rng): string[] {
  const { blessed, miracles, creature } = prayerGods(npc);
  if (!blessed.length && !miracles.length) return [];
  // Kult Taala i Rhyi: kaplan sluzy jednemu z nich, wiec obie listy sa tego samego boga.
  const pool = blessed.length ? blessed : miracles;
  const god = pool[rng ? Math.floor(rng() * pool.length) : 0];
  const all = gd.getPrayers().prayers.filter((p) => p.gods.includes(god));
  const out = blessed.includes(god) ? all.filter((p) => p.kind === "błogosławieństwo") : [];
  if (miracles.includes(god)) {
    const known = 1 + Math.floor(Math.max(0, TIER_IDS.indexOf(npc.tier)) / 2.5);
    const cuda = all.filter((p) => p.kind === "cud");
    out.push(...(rng ? shuffle(cuda, rng) : cuda).slice(0, creature ? Math.max(3, known) : known));
  }
  return out.map((p) => p.name);
}

/** Modlitwy BN z opisami: najpierw Cuda, potem Blogoslawienstwa. */
export function prayersOf(npc: Npc): PrayerDef[] {
  const names = new Set(npc.prayers ?? pickPrayers(npc));
  const list = gd.getPrayers().prayers.filter((p) => names.has(p.name));
  return [...list.filter((p) => p.kind === "cud"), ...list.filter((p) => p.kind !== "cud")].sort(
    (a, b) => Number(a.kind !== "cud") - Number(b.kind !== "cud") || a.name.localeCompare(b.name, "pl")
  );
}
