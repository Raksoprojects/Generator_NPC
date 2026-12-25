import { beforeAll, describe, expect, it } from "vitest";
import { seedRng } from "../dice";
import { DIFFICULTIES, difficultyOf, generateEncounter, hardness, partyFighters, type Difficulty } from "../encounters";
import * as gd from "../gameData";
import { computeNpc } from "../npc";
import { TIER_IDS } from "../types";
import { loadTestGameData } from "./loadData";

beforeAll(() => loadTestGameData());

const FOUR = { warriors: 2, semi: 1, civil: 1, xp: 1000 };

describe("encounter_themes.json", () => {
  it("motywy: znane miejsca, rodzaje, stworzenia, archetypy i profesje", () => {
    const { places, categories, themes } = gd.getEncounters();
    const problems: string[] = [];
    expect(new Set(themes.map((t) => t.name)).size).toBe(themes.length);
    for (const t of themes) {
      if (!categories.includes(t.category)) problems.push(`${t.name}: rodzaj ${t.category}`);
      for (const p of t.places) if (!places.includes(p)) problems.push(`${t.name}: miejsce ${p}`);
      if (!t.places.length || !t.variants.length) problems.push(`${t.name}: bez miejsc albo składów`);
      for (const v of t.variants) {
        if (!v.units.some((u) => u.role !== "lider")) problems.push(`${t.name} / ${v.name}: sam lider`);
        for (const u of v.units) {
          if (!u.creature && !u.archetype) problems.push(`${t.name} / ${v.name}: pusta jednostka`);
          if (u.creature && !gd.getCreature(u.creature)) problems.push(`${t.name}: stworzenie ${u.creature}`);
          if (u.archetype && !gd.getArchetype(u.archetype)) problems.push(`${t.name}: archetyp ${u.archetype}`);
          for (const p of u.professions ?? []) {
            if (!gd.getProfession(p)) problems.push(`${t.name}: profesja ${p}`);
            else if (!u.creature && !gd.professionAllowsRace(p, u.race ?? "Człowiek")) problems.push(`${t.name}: ${p} niedostępna dla ${u.race ?? "Człowiek"}`);
          }
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it("kazde miejsce i kazdy rodzaj ma motyw", () => {
    const { places, categories, themes } = gd.getEncounters();
    for (const p of places) expect(themes.some((t) => t.places.includes(p)), p).toBe(true);
    for (const c of categories) expect(themes.some((t) => t.category === c), c).toBe(true);
  });
});

describe("szybkie spotkanie", () => {
  it("trudnosci: przedzialy stykaja sie, cel w srodku", () => {
    for (const d of [1, 2, 3, 4, 5] as Difficulty[]) {
      const { target, band } = DIFFICULTIES[d];
      expect(target).toBeGreaterThan(band[0]);
      expect(target).toBeLessThan(band[1]);
      expect(difficultyOf(target)).toBe(d);
      if (d > 1) expect(DIFFICULTIES[(d - 1) as Difficulty].band[1]).toBe(band[0]);
    }
  });

  it("druzyna: tylu walczacych, ilu graczy; wiecej PD - lepiej walcza", () => {
    const [weak] = partyFighters({ ...FOUR, xp: 0 });
    const [strong] = partyFighters({ ...FOUR, xp: 6000 });
    expect(weak).toHaveLength(4);
    expect(strong[0].attack.skill).toBeGreaterThan(weak[0].attack.skill);
  });

  it("grupa z motywu trafia w trudnosc, a wiersze zgadzaja sie z BN", () => {
    let hits = 0;
    let n = 0;
    for (const difficulty of [1, 3, 4, 5] as Difficulty[]) {
      for (let seed = 1; seed <= 3; seed++) {
        const e = generateEncounter({ party: FOUR, difficulty }, seedRng(seed * 10 + difficulty));
        const theme = gd.getEncounters().themes.find((t) => t.name === e.theme)!;
        const units = theme.variants.find((v) => v.name === e.variant)!.units;
        for (const r of e.rows) expect(units.some((u) => (u.creature ?? "") === (r.creature ?? "") && (u.creature || u.archetype === r.archetype)), `${e.theme}: ${r.creature ?? r.archetype}`).toBe(true);
        expect(e.members).toHaveLength(e.rows.reduce((t, r) => t + r.count, 0));
        expect(e.rows.filter((r) => r.commander).length).toBeLessThanOrEqual(1);
        for (const m of e.members) expect(computeNpc(m).wounds).toBeGreaterThan(0);
        expect(e.forecast.difficulty).toBe(difficultyOf(hardness(e.forecast)));
        n++;
        if (!e.miss) hits++;
      }
    }
    expect(hits).toBeGreaterThanOrEqual(n - 2);
  });

  it("miejsce, rodzaj, lider i liczebnosc wedlug wyboru", () => {
    const { themes } = gd.getEncounters();
    const orcs = themes.find((t) => t.category === "Zielonoskórzy")!;
    const place = orcs.places[0];
    for (let seed = 1; seed <= 3; seed++) {
      const e = generateEncounter({ party: FOUR, difficulty: 3, place, category: "Zielonoskórzy", size: [3, 5] }, seedRng(seed));
      const t = themes.find((x) => x.name === e.theme)!;
      expect(t.category).toBe("Zielonoskórzy");
      expect(t.places).toContain(place);
      expect(e.members.length).toBeGreaterThanOrEqual(3);
      expect(e.members.length).toBeLessThanOrEqual(5);
      const led = generateEncounter({ party: FOUR, difficulty: 4, theme: orcs.name, leader: true }, seedRng(seed));
      const lead = led.rows[0];
      expect(lead.label).toBeTruthy();
      expect(lead.count).toBe(1);
      for (const r of led.rows) expect(TIER_IDS.indexOf(lead.tier)).toBeGreaterThanOrEqual(TIER_IDS.indexOf(r.tier));
      const flat = generateEncounter({ party: FOUR, difficulty: 3, theme: orcs.name, leader: false }, seedRng(seed));
      expect(flat.rows.some((r) => r.commander)).toBe(false);
    }
  });

  it("sklad z nazwy: szaman, troll i inne obowiazkowe jednostki zawsze sa; lider nie slabszy od reszty", () => {
    const problems: string[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      const e = generateEncounter({ party: FOUR, difficulty: 4, theme: seed % 2 ? "Orkowie" : "Gobliny" }, seedRng(seed));
      const units = gd.getEncounters().themes.find((t) => t.name === e.theme)!.variants.find((v) => v.name === e.variant)!.units;
      for (const u of units.filter((x) => x.must)) if (!e.rows.some((r) => r.creature === u.creature && (r.label ?? "") === (u.label ?? ""))) problems.push(`${e.variant}: brak ${u.label ?? u.creature}`);
      const lead = e.rows.find((r) => r.commander);
      if (lead && e.rows.some((r) => TIER_IDS.indexOf(r.tier) > TIER_IDS.indexOf(lead.tier))) problems.push(`${e.variant}: slabszy lider`);
    }
    expect(problems).toEqual([]);
  });

  it("narzucona liczebnosc jest dotrzymana takze powyzej 16", () => {
    for (let seed = 1; seed <= 3; seed++) {
      const e = generateEncounter({ party: { ...FOUR, xp: 6000 }, difficulty: 4, size: [20, 20] }, seedRng(seed));
      expect(e.members, `${e.theme} / ${e.variant}`).toHaveLength(20);
      expect(new Set(e.members.filter((m) => m.creature && m.name.startsWith(m.creature)).map((m) => m.name)).size).toBe(e.members.filter((m) => m.creature && m.name.startsWith(m.creature)).length);
    }
  });

  it("nekromanta zna Nekromancje, samotny potwor nie jest przywodca", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const e = generateEncounter({ party: { ...FOUR, xp: seed * 700 }, difficulty: 4, theme: "Nekromanta i ożywieńcy", leader: true }, seedRng(seed));
      const boss = e.members.find((m) => m.label === "Nekromanta")!;
      expect(boss.careerPath.at(-1)?.profession).toBe("Nekromanta");
      expect(boss.spells.some((s) => gd.getSpell(s)?.lore === "Nekromancji"), `${boss.tier}: ${boss.spells.join()}`).toBe(true);
    }
    for (let seed = 1; seed <= 4; seed++) {
      const e = generateEncounter({ party: FOUR, difficulty: 4, theme: "Samotny potwór", leader: true }, seedRng(seed));
      if (e.members.length === 1) expect(e.members[0].label ?? "").not.toBe("Przywódca");
    }
  });
  it("trudniejsze spotkanie - mniejsza szansa wygranej; brak motywu - czytelny blad", () => {
    const at = (difficulty: Difficulty) => generateEncounter({ party: FOUR, difficulty }, seedRng(7)).forecast.win;
    expect(at(1)).toBeGreaterThan(at(5));
    expect(() => generateEncounter({ party: FOUR, difficulty: 3, theme: "Nie ma" })).toThrow(/motywu/);
    expect(() => generateEncounter({ party: { warriors: 0, semi: 0, civil: 0, xp: 0 }, difficulty: 3 })).toThrow(/gracza/);
  });
});