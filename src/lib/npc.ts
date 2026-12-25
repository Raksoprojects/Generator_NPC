/**
 * Wartosci koncowe BN liczone z danych zrodlowych (computeNpc) oraz
 * tekstowy blok statystyk do kopiowania.
 *
 * Kolejnosc skladania cechy:
 *   baza (rasowa albo z bestiariusza) + rzut + rozwiniecia + profil bohatera
 *   + talenty dajace +5 + wylosowane Cechy Stworzen + mutacje.
 */

import { creatureArmour, creatureBase, creatureWounds, naturalAttacks, naturalWeaponGroup, SPECIAL_ATTACK, SWARM_GRADES, swarmGradeOf } from "./creatures";
import { armourPoints, getArmourDef, getWeaponDef, LOCATIONS, pieceLocations, type Location } from "./equipment";
import * as gd from "./gameData";
import { castingSummary, type CastingView } from "./magicItems";
import { describeMagicItem, magicEffects, materialApBonus, materialOf } from "./treasures";
import { mutationEffects, mutationEffectText, mutationLabel, mutationRow } from "./mutations";
import { findBloodline } from "./vampires";
import { personaLines } from "./persona";
import { prayersOf } from "./prayers";
import { ATTRIBUTES, characteristicBonus, computeWounds, type Attribute } from "./rules";
import type { Npc, NpcMutation, PrayerDef, Sex, SpellDef } from "./types";

export interface CharView {
  code: Attribute;
  base: number;
  roll: number;
  advances: number;
  hero: number;
  talent: number;
  trait: number;
  total: number;
  bonus: number;
  /** Stworzenie nie posiada tej cechy ("–"). */
  absent: boolean;
  /** Skad biora sie modyfikatory (profil, talent, Cecha Stworzenia, mutacja, Linia Krwi, przedmiot). */
  sources: { label: string; value: number; kind: "hero" | "talent" | "trait" | "mutation" | "item" }[];
}

export interface SkillView {
  name: string;
  attr: string;
  advances: number;
  traitBonus: number;
  total: number;
}

export interface TalentView {
  name: string;
  level: number;
  max: number | null;
  description: string;
  tests: string;
  known: boolean;
}

export interface WeaponView {
  name: string;
  /** Obrazenia koncowe (+X) albo null, gdy bron nie zadaje obrazen. */
  damage: number | null;
  /** Wartosc testu (umiejetnosc albo cecha). */
  skill: number;
  skillName: string;
  qualities: string[];
  flaws: string[];
  reach?: string;
  ranged: boolean;
  range?: string;
  note?: string;
  natural: boolean;
  /** Zalety/Wady wykonania (Wytrzymały, Tandetny...) - pokazywane osobno od Zalet broni. */
  craftQualities: string[];
  craftFlaws: string[];
  /** "gromrilowy", "robota zielonoskórych"... */
  craftLabel?: string;
  /** Przedmiot magiczny, ktorym jest ta bron. */
  magicItem?: string;
}

export interface ArmourPieceView {
  name: string;
  ap: number;
  locations: string[];
  qualities: string[];
  craftQualities: string[];
  craftFlaws: string[];
  craftLabel?: string;
  magicItem?: string;
}

export interface MagicItemView {
  name: string;
  description: string;
}

/** Wartosc na gorze karty: walka, Unik, Odpornosc, Opanowanie, najlepsze umiejetnosci. */
export interface KeyStat {
  name: string;
  value: number;
  /** Umiejetnosc podstawowa bez rozwiniec - test na samej cesze. */
  untrained?: boolean;
}

export interface NpcView {
  chars: Record<Attribute, CharView>;
  /** Najwazniejsze testy BN (walka, obrona, odpornosc) i najlepsze umiejetnosci. */
  keyStats: { defence: KeyStat[]; best: KeyStat[] };
  skills: SkillView[];
  talents: TalentView[];
  weapons: WeaponView[];
  /** Punkty Pancerza i redukcja obrazen (BWt + PP) na lokacjach. */
  armour: Record<Location, { ap: number; total: number; conditional?: number }>;
  /** Skad warunkowa redukcja w nawiasie (Suche Kosci: przeciw czemu). */
  armourConditional: string[];
  armourPenalties: string[];
  armourPieces: ArmourPieceView[];
  magicItems: MagicItemView[];
  spells: SpellDef[];
  /** Najdrozsze zaklecia spoza Magii Prostej - pokazywane na gorze, przy czarowaniu. */
  keySpells: SpellDef[];
  /** Cuda i Blogoslawienstwa. */
  prayers: PrayerDef[];
  mutations: { label: string; effect: string; kind: NpcMutation["kind"] }[];
  /** Cechy ksiazkowe stworzenia (bez zmian w statystykach). */
  creatureTraits: string[];
  /** Cechy wylosowane (npc.traits); "Mistrz" pokazywany jako Czempion. */
  rolledTraits: string[];
  abilities: { name: string; description: string }[];
  wounds: number;
  movement: number;
  heroTraits: string[];
  career: { profession: string; level: number; title: string; status: string; professionName: string; source: string } | null;
  careerPathText: string;
  /** Kolejne poziomy sciezki: tytul, a po najechaniu - profesja i poziom. */
  careerSteps: { title: string; professionName: string; level: number }[];
  /** Czarowanie: Splatanie i Rzucanie z premiami PS, zmiana PZ, reguly tradycji. */
  casting: CastingView | null;
}

/** Ile najwazniejszych zaklec pokazujemy na gorze karty. */
const KEY_SPELLS = 6;

/** Cechy, w ktorych profil bohatera zawsze daje wartosc z Bestiariusza. */
const FIXED_HERO_CHARS: readonly Attribute[] = ["S", "Wt"];

/**
 * Stale modyfikatory profilu bohatera dopasowane do archetypu (heroProfileShape =
 * "archetype"). Sila i Wytrzymalosc dostaja zawsze wartosc z Bestiariusza;
 * pozostale wartosci profilu sortujemy malejaco i przydzielamy cechom w
 * kolejnosci waznosci archetypu. Zlodziej dostaje wiec +45 do Zwinnosci, a nie
 * do Walki Wreczy. Wartosci sa stale - nic tu nie jest losowane.
 */
export function shapedHeroModifiers(profile: string, archetype: string): Record<Attribute, number> {
  const mods = gd.getHeroProfile(profile)?.modifiers ?? {};
  const out = Object.fromEntries(ATTRIBUTES.map((c) => [c, mods[c] ?? 0])) as Record<Attribute, number>;
  const arch = gd.getArchetype(archetype);
  if (gd.getSettings().heroProfileShape !== "archetype" || !arch) return out;
  const movable = ATTRIBUTES.filter((c) => !FIXED_HERO_CHARS.includes(c));
  const order = [
    ...arch.characteristics.filter((c) => movable.includes(c)),
    ...movable.filter((c) => !arch.characteristics.includes(c))
  ];
  const values = movable.map((c) => out[c]).sort((a, b) => b - a);
  order.forEach((c, i) => (out[c] = values[i]));
  return out;
}

/** Premia profili bohaterow dla cechy - stala, niezalezna od rozwiniec. */
function heroModifier(npc: Npc, code: Attribute): number {
  return npc.heroProfiles.reduce((sum, name) => sum + shapedHeroModifiers(name, npc.archetype)[code], 0);
}

/** Tytul (w formie dla plci), nazwa profesji i status poziomu. */
export function careerLevelInfo(
  profession: string,
  level: number,
  sex?: Sex
): { title: string; status: string; professionName: string } {
  const lvl = gd.getProfession(profession)?.levels.find((l) => l.level === level);
  return {
    title: gd.professionTitle(profession, level, sex) ?? profession,
    status: lvl?.status ?? "",
    professionName: gd.professionName(profession, sex)
  };
}

/** Limit poziomow talentu dla danych cech (null = brak limitu). */
export function talentMax(name: string, chars: Record<Attribute, number>): number | null {
  const t = gd.getTalent(name);
  if (!t) return null;
  if (t.max.type === "fixed") return t.max.value ?? 1;
  if (t.max.type === "characteristic" && t.max.attr) {
    return Math.max(1, characteristicBonus(chars[t.max.attr as Attribute] ?? 0));
  }
  if (t.max.type === "special") return 1;
  return null;
}

/** Uzupelnia pola dodane w nowszych wersjach (stare zapisy z biblioteki). */
export function normalizeNpc(npc: Npc): Npc {
  npc.weapons ??= [];
  npc.armour ??= [];
  npc.spells ??= [];
  npc.mutations ??= [];
  npc.traits ??= [];
  // Profile usuniete z danych (Weteran, Doborowy, Legendarny Bohater) nie dzialaja w starych zapisach.
  // Przypisanie tylko przy zmianie - normalizeNpc dziala tez wewnatrz $derived (karta BN), gdzie mutacja stanu jest zabroniona.
  npc.heroProfiles ??= [];
  if (npc.heroProfiles.some((h) => !gd.getHeroProfile(h))) npc.heroProfiles = npc.heroProfiles.filter((h) => gd.getHeroProfile(h));
  npc.archetype ??= "";
  return npc;
}

/** PZ zaklecia z uwzglednieniem kostura (tradycje wlasciciela i wspolne tajemne), min. 0. */
export function effectiveCn(spell: SpellDef, casting: CastingView | null): number {
  if (!casting?.cnMod || !casting.cnLores.includes(spell.lore)) return spell.cn;
  return Math.max(0, spell.cn + casting.cnMod);
}

/** Poziom cechy Twardziel z ksiazki ("Twardziel" = 1, "Twardziel 4" = 4). */
function bookHardy(traits: string[]): number {
  const t = traits.find((x) => /^Twardziel/.test(x));
  return t ? Number(/(\d+)\s*$/.exec(t)?.[1] ?? 1) : 0;
}

/** Wartosc testu broni: umiejetnosc z grupy albo sama cecha (bez szkolenia). */
function weaponSkill(skills: SkillView[], chars: Record<Attribute, CharView>, ranged: boolean, group: string): { value: number; name: string } {
  const base = ranged ? "Broń Zasięgowa" : "Broń Biała";
  const exact = skills.find((s) => s.name === `${base} (${group})`);
  if (exact) return { value: exact.total, name: exact.name };
  const code: Attribute = ranged ? "US" : "WW";
  return { value: chars[code].total, name: code };
}

/** "Mistrz" (inna nazwa z bestiariuszy) -> "Czempion"; [dom] Czempion bez stopni (1 Przewaga za kontre). */
function rankChampion(traits: string[]): string[] {
  return traits.map((t) => (/^(Czempion|Mistrz)( \(\d+\))?$/.test(t) ? "Czempion" : t));
}

export function computeNpc(input: Npc): NpcView {
  const npc = normalizeNpc(input);
  const creature = gd.getCreature(npc.creature);
  const race = gd.getRace(npc.race);
  const bookTraits = creature?.traits ?? [];

  const talentRank = (name: string) => npc.talents.find((t) => t.name === name)?.level ?? 0;
  const talentBonus: Partial<Record<Attribute, number>> = {};
  const talentSources = Object.fromEntries(ATTRIBUTES.map((c) => [c, [] as CharView["sources"]])) as Record<Attribute, CharView["sources"]>;
  let hardy = 0;
  // Premie do cech z talentow bloku stworzenia (np. Urodzony Wojownik) sa juz wliczone w jego statystyki.
  const bookTalents = new Set((creature?.talents ?? []).map((t) => gd.normalize(t.replace(/\s+\d+$/, ""))));
  for (const t of npc.talents) {
    const def = gd.getTalent(t.name);
    const code = def?.adds_characteristic as Attribute | undefined;
    if (code && !bookTalents.has(gd.normalize(t.name))) {
      talentBonus[code] = (talentBonus[code] ?? 0) + 5;
      talentSources[code].push({ label: `talent ${t.name}`, value: 5, kind: "talent" });
    }
    if (def?.wounds_toughness_bonus) hardy += t.level;
  }

  // Wylosowane Cechy Stworzen i mutacje zmieniaja cechy; ksiazkowe juz sa w profilu.
  const traitBonus: Partial<Record<Attribute, number>> = {};
  const traitSkills: Record<string, number> = {};
  // Wampir przemieniony z czlowieka: cechy czlowieka, a Linia Krwi daje premie przemiany.
  const human = npc.turned ? gd.getRace("Człowiek") : undefined;
  const bookProfile = creature && !npc.turned ? creature : undefined;
  let movement = bookProfile ? (bookProfile.stats.Sz ?? 4) : ((human ?? race)?.movement ?? 4);
  // Bardzo Szybki: Szybkosc +1 (w bloku stworzenia juz wliczona).
  if (!bookTalents.has(gd.normalize("Bardzo Szybki"))) movement += Math.min(1, talentRank("Bardzo Szybki"));
  let extraAp = 0;
  let headAp = 0;
  /** Zrodla modyfikatorow kazdej cechy - zeby na karcie bylo widac, skad np. −20 do Ogłady. */
  const sources = Object.fromEntries(ATTRIBUTES.map((c) => [c, [] as CharView["sources"]])) as Record<Attribute, CharView["sources"]>;
  const addMods = (mods: Partial<Record<Attribute, number>> | undefined, label: string, kind: CharView["sources"][number]["kind"]) => {
    for (const [code, v] of Object.entries(mods ?? {})) {
      if (!v) continue;
      traitBonus[code as Attribute] = (traitBonus[code as Attribute] ?? 0) + v;
      sources[code as Attribute]?.push({ label, value: v, kind });
    }
  };
  // Przedmioty magiczne: runy, wlasciwosci Broni Chaosu, pierscienie.
  const magic = magicEffects(npc);
  addMods(magic.chars, "przedmioty magiczne", "item");
  // Roj dodany do BN (Bestiariusz 2.0): +10/20/30/40 do WW, S, Wt, SW i -5/10/15/20 Zw wg stopnia.
  const grade = swarmGradeOf(npc.traits);
  if (grade > 0) {
    const g = SWARM_GRADES[grade - 1];
    addMods({ WW: g.bonus, S: g.bonus, Wt: g.bonus, SW: g.bonus, Zw: g.agility }, `Rój (${g.name})`, "trait");
  }
  for (const name of npc.traits) {
    const tr = gd.findCreatureTrait(name)?.trait;
    if (!tr) continue;
    addMods(tr.modifiers, name, "trait");
    for (const [skill, v] of Object.entries(tr.skills ?? {})) traitSkills[skill] = (traitSkills[skill] ?? 0) + v;
    movement += tr.movement ?? 0;
    if (/^Twardziel/.test(name)) hardy += 1;
  }
  let mutationWounds = 0;
  const charCaps: Partial<Record<Attribute, number>> = {};
  const mutations = npc.mutations.map((m) => {
    const row = mutationRow(m);
    const fx = mutationEffects(m, row);
    const kindLabel = m.kind === "bloodline" ? "Linia Krwi" : m.kind === "blood" ? "Dar Krwi" : m.kind === "gift" ? "Dar Chaosu" : m.kind === "weakness" ? "Słabość" : "mutacja";
    const turning = npc.turned && m.kind === "bloodline" ? findBloodline(m.name)?.turning : undefined;
    if (turning) {
      addMods(turning.modifiers as Partial<Record<Attribute, number>>, `przemiana: ${mutationLabel(m)}`, "mutation");
      movement += turning.movement;
    } else addMods(fx.chars as Partial<Record<Attribute, number>>, `${kindLabel}: ${mutationLabel(m)}`, "mutation");
    for (const [skill, v] of Object.entries(fx.skills)) traitSkills[skill] = (traitSkills[skill] ?? 0) + v;
    for (const [code, cap] of Object.entries(row?.maxChar ?? {})) {
      charCaps[code as Attribute] = Math.min(charCaps[code as Attribute] ?? Infinity, cap ?? Infinity);
    }
    movement += row?.movement ?? 0;
    mutationWounds += row?.wounds ?? 0;
    extraAp += row?.armour ?? 0;
    headAp += row?.headArmour ?? 0;
    return { label: mutationLabel(m), effect: mutationEffectText(m, row), kind: m.kind };
  });

  const chars = {} as Record<Attribute, CharView>;
  const totals = {} as Record<Attribute, number>;
  for (const code of ATTRIBUTES) {
    const cb = bookProfile ? creatureBase(bookProfile, code) : null;
    const absent = !!cb && cb.die === null;
    const base = cb ? cb.base : ((human ?? race)?.characteristics[code] ?? 20);
    const roll = absent ? 0 : (npc.rolls[code] ?? 0);
    const adv = npc.charAdvances[code] ?? 0;
    const hero = heroModifier(npc, code);
    const talent = talentBonus[code] ?? 0;
    const trait = traitBonus[code] ?? 0;
    const uncapped = base + roll + adv + hero + talent + trait;
    const total = absent ? 0 : Math.max(0, Math.min(charCaps[code] ?? Infinity, uncapped));
    totals[code] = total;
    const src: CharView["sources"] = [
      ...npc.heroProfiles
        .map((h) => ({ label: `profil ${h}`, value: shapedHeroModifiers(h, npc.archetype)[code], kind: "hero" as const }))
        .filter((s) => s.value),
      ...talentSources[code],
      ...sources[code]
    ];
    if (!absent && total < uncapped) src.push({ label: `mutacja ogranicza do ${charCaps[code]}`, value: total - uncapped, kind: "mutation" });
    chars[code] = { code, base, roll, advances: adv, hero, talent, trait, total, bonus: characteristicBonus(total), absent, sources: src };
  }

  const skills: SkillView[] = npc.skills.map((s) => {
    const attr = gd.skillAttr(s.name) ?? "Int";
    const bonus = traitSkills[s.name] ?? traitSkills[gd.splitSpec(s.name).base] ?? 0;
    return { name: s.name, attr, advances: s.advances, traitBonus: bonus, total: (totals[attr as Attribute] ?? 0) + s.advances + bonus };
  });
  // [dom] Cecha Latanie daje Umiejetnosc Latanie (Zw), choćby bez rozwinięć.
  if ([...bookTraits, ...npc.traits].some((t) => /^Latanie/.test(t)) && !skills.some((s) => s.name === "Latanie")) {
    skills.push({ name: "Latanie", attr: "Zw", advances: 0, traitBonus: 0, total: totals.Zw ?? 0 });
  }
  for (const [skill, bonus] of Object.entries(traitSkills)) {
    if (skills.some((s) => s.name === skill || gd.splitSpec(s.name).base === skill)) continue;
    const attr = gd.skillAttr(skill) ?? "I";
    skills.push({ name: skill, attr, advances: 0, traitBonus: bonus, total: (totals[attr as Attribute] ?? 0) + bonus });
  }
  skills.sort((a, b) => a.name.localeCompare(b.name, "pl"));

  const talents: TalentView[] = npc.talents.map((t) => {
    const def = gd.getTalent(t.name);
    return { name: t.name, level: t.level, max: talentMax(t.name, totals), description: def?.description ?? "", tests: def?.tests ?? "", known: !!def };
  });

  const heroTraits = [...new Set(npc.heroProfiles.flatMap((h) => gd.getHeroProfile(h)?.traits ?? []))];
  if (heroTraits.includes("Twardziel")) hardy += 1;
  const heroWeapon = heroTraits.reduce((sum, t) => sum + (+(/^\+(\d+) do Broni/.exec(t)?.[1] ?? 0)), 0);
  const heroArmour = heroTraits.reduce((sum, t) => sum + (+(/^\+(\d+) do Pancerza/.exec(t)?.[1] ?? 0)), 0);

  const sb = chars.S.bonus;
  /**
   * Talenty z efektem za kazde wykupienie: Silny Cios (+1 obrazen wrecz), Celny Strzal (+1 obrazen
   * z broni strzeleckiej), Cios Ponizej Pasa (+1 obrazen w Bijatyce).
   */
  const talentDamage = (ranged: boolean, skillName: string) =>
    ranged ? talentRank("Celny Strzał") : talentRank("Silny Cios") + (skillName.includes("Bijatyka") ? talentRank("Cios Poniżej Pasa") : 0);
  const weapons: WeaponView[] = [];
  /** Jakosc wykonania i przedmiot magiczny broni/pancerza o tej nazwie. */
  const craftOf = (name: string) => {
    const c = npc.craft?.[name];
    const mat = materialOf(npc, name);
    const label = [mat?.label, c?.label && !mat ? c.label : undefined].filter(Boolean).join(", ") || undefined;
    return { craftQualities: c?.qualities ?? [], craftFlaws: c?.flaws ?? [], craftLabel: label };
  };
  for (const name of npc.weapons) {
    const w = getWeaponDef(name);
    if (!w) {
      weapons.push({ name, damage: null, skill: totals.WW, skillName: "WW", qualities: [], flaws: [], ranged: false, natural: false, ...craftOf(name) });
      continue;
    }
    const { def, ranged } = w;
    const m = magic.weapon[name];
    const skill = weaponSkill(skills, chars, ranged, def.group);
    const dmg = def.damage == null ? null : def.damage + (def.sb ? sb : 0) + heroWeapon + (m?.damage ?? 0) + talentDamage(ranged, skill.name);
    weapons.push({
      name: w.name,
      damage: dmg,
      skill: skill.value + (m?.skill ?? 0),
      skillName: skill.name,
      qualities: [...new Set([...def.qualities, ...(m?.qualities ?? [])])],
      flaws: def.flaws ?? [],
      reach: def.reach,
      ranged,
      range: ranged ? def.range : undefined,
      note: def.note,
      natural: false,
      ...craftOf(name),
      magicItem: m?.item
    });
  }
  if (creature) {
    const hasCareerWeapon = npc.weapons.length > 0;
    for (const a of naturalAttacks(creature)) {
      if (hasCareerWeapon && a.name === "Broń") continue;
      // Zionięcie i Wymiot: Test Umiejetnosci Strzeleckich przeciw Unikowi (PG s. 340), nie walka wrecz.
      const special = SPECIAL_ATTACK.test(a.name);
      const ranged = special || (!!a.range && a.name !== "Język");
      // Zaklety naturalny oręż (np. goblin z zaklętą bronią zamiast cechy Broń).
      const m = magic.weapon[a.name];
      const skill = special
        ? { value: totals.US, name: "US" }
        : ranged
        ? weaponSkill(skills, chars, true, a.name)
        : (() => {
            // Umiejetnosc o nazwie broni z ksiazki, potem grupa broni (naturalWeaponGroup: Topór dwuręczny - Dwuręczna,
            // czesci ciala - Bijatyka); ogolne "Broń" i profil z ksiazki bez tej grupy - najlepsza Broń Biała
            // (przy remisie Podstawowa); czesc ciala bez Bijatyki - WW.
            const melee = skills
              .filter((s) => s.name.startsWith("Broń Biała"))
              .sort((x, y) => y.total - x.total || Number(y.name === "Broń Biała (Podstawowa)") - Number(x.name === "Broń Biała (Podstawowa)"));
            const group = naturalWeaponGroup(a.name);
            const STANDARD = /\((Podstawowa|Dwuręczna|Drzewcowa|Szermiercza|Bijatyka|Kawaleryjska|Korbacz|Parująca)\)$/;
            // Wlasna umiejetnosc z ksiazki po rdzeniu slowa ("Pokryte gromrilem pazury" - "Zakończone Gromrilem Pazury").
            const stems = a.name.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length >= 5).map((w) => w.slice(0, 5));
            const custom = melee.find((s) => !STANDARD.test(s.name) && stems.some((st) => s.name.toLowerCase().includes(st)));
            const own =
              skills.find((s) => s.name.toLowerCase() === `broń biała (${a.name.toLowerCase()})`) ??
              custom ??
              (group ? skills.find((s) => s.name === `Broń Biała (${group})`) : undefined) ??
              // Czesc ciala: wlasna umiejetnosc z ksiazki ("Zakończone Gromrilem Pazury"), bez niej - WW.
              (group === "Bijatyka" ? melee.find((s) => !STANDARD.test(s.name)) : melee[0]);
            return own ? { value: own.total, name: own.name } : { value: totals.WW, name: "WW" };
          })();
      const dmg = a.base + (a.addsSb ? sb : 0) + heroWeapon + (m?.damage ?? 0) + talentDamage(ranged, skill.name);
      weapons.push({
        name: a.count && a.count > 1 ? `${a.count}× ${a.name}` : a.name,
        damage: dmg,
        skill: skill.value + (m?.skill ?? 0),
        skillName: skill.name,
        qualities: m?.qualities ?? [],
        flaws: [],
        ranged,
        range: a.range,
        natural: true,
        craftQualities: [],
        craftFlaws: [],
        magicItem: m?.item
      });
      // Tarcza z zapisu "bron i tarcza": osobna pozycja (Obrazenia i Cechy z weapons.json, umiejetnosc Podstawowa).
      const sh = a.shield ? getWeaponDef(a.shield) : undefined;
      if (sh) {
        const own = skills.find((s) => s.name === `Broń Biała (${sh.def.group})`);
        weapons.push({
          name: sh.name,
          damage: (sh.def.damage ?? 0) + (sh.def.sb ? sb : 0),
          skill: own?.total ?? totals.WW,
          skillName: own?.name ?? "WW",
          qualities: sh.def.qualities ?? [],
          flaws: sh.def.flaws ?? [],
          ranged: false,
          natural: true,
          craftQualities: [],
          craftFlaws: []
        });
      }
    }
  }

  const ap = armourPoints(npc.armour);
  // Plyty z gromrilu (+1 PP) i zaklete elementy pancerza (Kolczuga Skradzionej Chwały).
  for (const piece of npc.armour) {
    const bonus = materialApBonus(npc, piece) + (magic.apPiece[piece] ?? 0);
    for (const loc of pieceLocations(piece)) ap[loc] += bonus;
  }
  const armoured = new Set(LOCATIONS.filter((l) => ap[l] > 0));
  // Pancerz z ksiazki u stworzen cywilizowanych to ich zwykla zbroja - zastepuje ja pancerz z profesji.
  // Pancerz z ksiazki, a bez niego - z cech BN (czempion: Pancerz rosnacy z poziomem, tierTraits).
  const bookAp = npc.armour.length && npc.archetype ? 0 : creatureArmour([...bookTraits, ...npc.traits]);
  const flatAp = bookAp + extraAp + heroArmour + magic.apAll;
  // Warunkowa redukcja (Suche Kosci: przeciw broni nieobuchowej) - na karcie w nawiasie.
  let conditional = 0;
  const conditionalAgainst: string[] = [];
  for (const name of [...bookTraits, ...npc.traits]) {
    const cr = gd.findCreatureTrait(name)?.trait.conditionalReduction;
    if (!cr) continue;
    const rank = Math.min(cr.maxRank ?? Infinity, Number(/\((\d+)\)/.exec(name)?.[1] ?? 1));
    conditional += cr.perRank * rank;
    conditionalAgainst.push(`${name}: +${cr.perRank * rank} ${cr.against}`);
  }
  const armour = {} as Record<Location, { ap: number; total: number; conditional?: number }>;
  for (const loc of LOCATIONS) {
    const points = ap[loc] + flatAp + (loc === "głowa" ? headAp : 0) + (armoured.has(loc) ? magic.apArmoured : 0);
    // Krzepki: -1 do otrzymywanych obrazen za kazde wykupienie.
    const total = points + chars.Wt.bonus + talentRank("Krzepki");
    armour[loc] = { ap: points, total, ...(conditional ? { conditional: total + conditional } : {}) };
  }
  const armourPenalties = [
    ...new Set(npc.armour.map((a) => gd.getWeapons().armour[a]?.penalty).filter(Boolean) as string[])
  ];
  const armourMagic = (npc.magicItems ?? []).find((m) => m.base === "pancerz")?.name;
  const armourPieces: ArmourPieceView[] = npc.armour.map((name) => {
    const def = getArmourDef(name);
    return {
      name,
      ap: (def?.ap ?? 0) + materialApBonus(npc, name) + (magic.apPiece[name] ?? 0),
      locations: def?.locations ?? [],
      qualities: def?.qualities ?? [],
      ...craftOf(name),
      // Przy pancerzu tylko material (pochodzenie wyrobu widac juz przy broni).
      craftLabel: materialOf(npc, name)?.label,
      magicItem: (npc.magicItems ?? []).find((m) => m.base === name)?.name ?? armourMagic
    };
  });
  const magicItems: MagicItemView[] = (npc.magicItems ?? []).map((m) => ({ name: m.name, description: describeMagicItem(m) }));

  const wounds =
    magic.wounds +
    mutationWounds +
    (creature
      ? // Roj dodany do BN (npc.traits): stopnie z Bestiariusza 2.0; Rozmiar spoza ksiazki (linia wampira) ma pierwszenstwo.
        creatureWounds(totals.S, totals.Wt, chars.SW.absent ? null : totals.SW, [...npc.traits.filter((t) => /^Rozmiar/.test(t)), ...bookTraits, ...npc.traits.filter((t) => t === "Rój (wliczony)")], hardy + bookHardy(bookTraits), swarmGradeOf(npc.traits))
      : computeWounds(totals.S, totals.Wt, totals.SW, race?.woundsIncludeStrength ?? true, hardy));

  const spells = npc.spells.map((n) => gd.getSpell(n)).filter(Boolean) as SpellDef[];
  spells.sort((a, b) => (a.lore === "Prosta" ? -1 : 0) - (b.lore === "Prosta" ? -1 : 0) || a.cn - b.cn || a.name.localeCompare(b.name, "pl"));
  const keySpells = spells
    .filter((s) => !s.lore.startsWith("Prosta"))
    .sort((a, b) => b.cn - a.cn || a.name.localeCompare(b.name, "pl"))
    .slice(0, KEY_SPELLS);

  const keyStats = keyStatsOf(skills, chars);

  const last = npc.careerPath[npc.careerPath.length - 1];
  const career = last ? { ...last, ...careerLevelInfo(last.profession, last.level, npc.sex), source: gd.professionSourceFull(last.profession) } : null;
  const careerSteps = npc.careerPath
    .filter((s) => !s.extra)
    .map((s) => {
      const info = careerLevelInfo(s.profession, s.level, npc.sex);
      return { title: info.title, professionName: info.professionName, level: s.level };
    });

  return {
    chars,
    keyStats,
    skills,
    talents,
    weapons,
    armour,
    armourConditional: conditionalAgainst,
    armourPenalties,
    armourPieces,
    magicItems,
    spells,
    keySpells,
    prayers: prayersOf(npc),
    mutations,
    creatureTraits: rankChampion(bookTraits.map((t) => gd.resolvedBookTrait(npc.specChoices, t))),
    rolledTraits: rankChampion(npc.traits),
    abilities: creature?.abilities ?? [],
    wounds,
    movement: Math.max(0, movement),
    heroTraits,
    career,
    careerPathText: careerPathText(npc),
    careerSteps,
    casting: castingSummary(npc, skills, chars)
  };
}

/**
 * Walka (najlepsza Broń Biała, bez niej WW), Strzelanie (najlepsza Broń Zasięgowa), Unik,
 * Odporność, Opanowanie i Percepcja - umiejetnosci podstawowe bez rozwiniec testuje sie na samej cesze (PG s. 117) -
 * oraz 4 najlepsze pozostale umiejetnosci.
 */
function keyStatsOf(skills: SkillView[], chars: Record<Attribute, CharView>): NpcView["keyStats"] {
  const best = (prefix: string) => skills.filter((s) => s.name.startsWith(prefix)).sort((a, b) => b.total - a.total)[0];
  const defence: KeyStat[] = [];
  const melee = best("Broń Biała");
  if (melee) defence.push({ name: melee.name, value: melee.total });
  else if (!chars.WW.absent) defence.push({ name: "Broń Biała (Podstawowa)", value: chars.WW.total, untrained: true });
  const ranged = best("Broń Zasięgowa");
  if (ranged) defence.push({ name: ranged.name, value: ranged.total });
  for (const [name, code] of [["Unik", "Zw"], ["Odporność", "Wt"], ["Opanowanie", "SW"], ["Percepcja", "I"]] as const) {
    const own = skills.find((s) => s.name === name);
    if (own) defence.push({ name, value: own.total });
    else if (!chars[code].absent) defence.push({ name, value: chars[code].total, untrained: true });
  }
  const shown = new Set(defence.map((d) => d.name));
  const top = skills
    .filter((s) => !shown.has(s.name))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "pl"))
    .slice(0, 4)
    .map((s) => ({ name: s.name, value: s.total }));
  return { defence, best: top };
}

/** "Rekrut → Żołnierz → Giermek" - tytuly kolejnych poziomow sciezki. */
export function careerPathText(npc: Npc): string {
  const real = npc.careerPath.filter((s) => !s.extra);
  const extra = npc.careerPath.length - real.length;
  const path = real.map((s) => careerLevelInfo(s.profession, s.level, npc.sex).title).join(" → ");
  // Poziom BN ponad sciezke profesji - dodatkowe rozwiniecia na przebytych poziomach.
  return extra ? `${path} (+${extra} ${extra === 1 ? "poziom" : extra < 5 ? "poziomy" : "poziomów"} doświadczenia)` : path;
}

/** "Miecz (+8/52)" - bron w formacie bloku statystyk. */
export function weaponLabel(w: WeaponView): string {
  const dmg = w.damage == null ? "–" : `+${w.damage}`;
  const range = w.range ? `, zasięg ${w.range}` : "";
  return `${w.name} (${dmg}/${w.skill}${range})`;
}

const LOCATION_LABELS: Record<Location, string> = { głowa: "Głowa", ręce: "Ręce", korpus: "Korpus", nogi: "Nogi" };

/** "Głowa 5 (7) · …" - w nawiasie redukcja z warunkiem (Suche Kosci przeciw broni nieobuchowej). */
export function armourLine(view: NpcView): string {
  const cell = (l: Location) => `${LOCATION_LABELS[l]} ${view.armour[l].total}${view.armour[l].conditional != null ? ` (${view.armour[l].conditional})` : ""}`;
  return LOCATIONS.map(cell).join(" · ");
}

/** Blok statystyk jako czysty tekst (do notatek sesyjnych). */
export function npcToText(input: Npc, view: NpcView = computeNpc(input)): string {
  const npc = normalizeNpc(input);
  const tier = gd.getTier(npc.tier)?.label ?? npc.tier;
  const lines: string[] = [];
  const title = npc.label ? `${npc.name} (${npc.label})` : npc.name;
  lines.push(`${title} — ${npc.race}${npc.archetype ? `, ${npc.archetype}` : ""} (${tier})`);
  const creature = gd.getCreature(npc.creature);
  if (creature) lines.push(`Źródło: ${creature.source}, s. ${creature.page}`);
  if (view.career) {
    lines.push(`Profesja: ${view.career.title} (${view.career.professionName} ${view.career.level}, ${view.career.status})${view.career.source ? ` — ${view.career.source}` : ""}`);
    if (npc.careerPath.length > 1) lines.push(`Ścieżka: ${view.careerPathText}`);
  }
  const stat = (c: Attribute) => (view.chars[c].absent ? "–" : String(view.chars[c].total));
  lines.push(ATTRIBUTES.map((c) => `${c} ${stat(c)}`).join(" | ") + ` | Żyw ${view.wounds} | Sz ${view.movement}`);
  const key = (k: KeyStat) => `${k.name} ${k.value}`;
  lines.push(`Kluczowe: ${view.keyStats.defence.map(key).join(", ")}`);
  if (view.keyStats.best.length) lines.push(`Najlepsze umiejętności: ${view.keyStats.best.map(key).join(", ")}`);
  for (const w of view.weapons) {
    const extra = [
      w.craftLabel ?? "",
      w.qualities.length || w.craftQualities.length ? `Zalety: ${[...w.qualities, ...w.craftQualities].join(", ")}` : "",
      w.flaws.length || w.craftFlaws.length ? `Wady: ${[...w.flaws, ...w.craftFlaws].join(", ")}` : ""
    ].filter(Boolean);
    lines.push(`Broń: ${w.magicItem ? `✦ ${w.magicItem} — ` : ""}${weaponLabel(w)}${extra.length ? " — " + extra.join("; ") : ""}`);
  }
  lines.push(`Redukcja obrażeń (BWt+PP): ${armourLine(view)}${view.armourConditional.length ? ` (w nawiasie: ${view.armourConditional.join("; ")})` : ""}`);
  if (view.armourPieces.length) {
    const piece = (a: ArmourPieceView) => {
      const q = [...a.qualities, ...a.craftQualities, ...a.craftFlaws];
      return `${a.name} ${a.ap} PP${a.craftLabel ? `, ${a.craftLabel}` : ""}${q.length ? ` (${q.join(", ")})` : ""}`;
    };
    lines.push("Pancerz: " + view.armourPieces.map(piece).join("; "));
  }
  for (const m of view.magicItems) lines.push(`Przedmiot magiczny: ✦ ${m.name} — ${m.description.replace(/\n/g, " · ")}`);
  if (view.skills.length) lines.push("Umiejętności: " + view.skills.map((s) => `${s.name} ${s.total}`).join(", "));
  if (view.talents.length) lines.push("Talenty: " + view.talents.map((t) => (t.level > 1 ? `${t.name} ${t.level}` : t.name)).join(", "));
  if (view.casting) {
    const c = view.casting;
    const sl = (n: number) => (n ? ` (+${n} PS)` : "");
    lines.push(`Czarowanie: ${c.channel.name} ${c.channel.value}${sl(c.channel.sl)}, ${c.cast.name} ${c.cast.value}${sl(c.cast.sl)}${c.cnMod ? `, PZ ${c.cnMod}` : ""}`);
  }
  const spellText = (list: SpellDef[]) => list.map((s) => `${s.name} (PZ ${effectiveCn(s, view.casting)})`).join(", ");
  const otherSpells = view.spells.filter((s) => !view.keySpells.includes(s));
  if (view.keySpells.length) lines.push("Najważniejsze zaklęcia: " + spellText(view.keySpells));
  if (otherSpells.length) lines.push((view.keySpells.length ? "Pozostałe zaklęcia: " : "Zaklęcia: ") + spellText(otherSpells));
  for (const [kind, label] of [["cud", "Cuda"], ["błogosławieństwo", "Błogosławieństwa"]] as const) {
    const list = view.prayers.filter((p) => p.kind === kind).map((p) => (kind === "cud" ? p.name : p.name.replace(/^Błogosławieństwo /, "")));
    if (list.length) lines.push(`${label}: ${list.join(", ")}`);
  }
  const traits = [...view.creatureTraits, ...npc.traits, ...view.heroTraits];
  if (traits.length) lines.push("Cechy Stworzeń: " + traits.join(", "));
  if (view.abilities.length) lines.push("Zdolności: " + view.abilities.map((a) => `${a.name} — ${a.description}`).join(" "));
  if (view.mutations.length) lines.push("Mutacje: " + view.mutations.map((m) => `${m.label} (${m.effect})`).join(", "));
  if (npc.heroProfiles.length) lines.push("Profil: " + npc.heroProfiles.join(", "));
  if (npc.trappings.length) lines.push("Wyposażenie: " + npc.trappings.join(", "));
  if (npc.money) lines.push("Pieniądze: " + npc.money);
  for (const l of personaLines(npc.persona)) lines.push(`${l.label}: ${l.text}`);
  if (npc.notes.trim()) lines.push("Notatki: " + npc.notes.trim());
  return lines.join("\n");
}
