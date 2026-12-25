import { beforeAll, describe, expect, it } from "vitest";
import { fight, npcFighter } from "../combatSim";
import { seedRng } from "../dice";
import * as gd from "../gameData";
import { generateNpc } from "../generator";
import { computeNpc, npcToText } from "../npc";
import { prayerGods } from "../prayers";
import { TIER_IDS, type Npc, type TierId } from "../types";
import { loadTestGameData } from "./loadData";

beforeAll(() => loadTestGameData());

const kinds = (npc: Npc, kind: string) => computeNpc(npc).prayers.filter((p) => p.kind === kind);

describe("modlitwy", () => {
  it("kazdy bog ma 6 Blogoslawienstw i Cuda, nazwy sie nie powtarzaja", () => {
    const { gods, prayers } = gd.getPrayers();
    expect(new Set(prayers.map((p) => p.name)).size).toBe(prayers.length);
    for (const g of gods) {
      expect(prayers.filter((p) => p.kind === "błogosławieństwo" && p.gods.includes(g)), g).toHaveLength(6);
      expect(prayers.filter((p) => p.kind === "cud" && p.gods.includes(g)).length, g).toBeGreaterThanOrEqual(3);
    }
    for (const p of prayers) {
      expect(p.gods.every((g) => gods.includes(g)), p.name).toBe(true);
      expect(p.description && p.range && p.target && p.duration && p.source, p.name).toBeTruthy();
    }
  });

  it("kazde bostwo z talentow i cech ma swoje modlitwy", () => {
    const options = gd.getSpecializations().options;
    const { gods } = gd.getPrayers();
    for (const g of [...options["Błogosławieństwo"], ...options["Inwokacja"]]) expect(gods.some((x) => g.includes(x)), g).toBe(true);
    for (const c of gd.getCreatures())
      for (const t of [...c.traits, ...(c.optional ?? [])])
        if (/^(Błogosławiony|Cuda) \(/.test(t)) expect(gods.some((x) => t.includes(x)), `${c.name}: ${t}`).toBe(true);
  });

  it("szaman lesnych goblinow: Blogoslawienstwa i Cuda Pajeczego Boga, Cud liczy sie w walce", () => {
    const npc = generateNpc({ creature: "Leśny goblin szaman" }, seedRng(3));
    expect(kinds(npc, "cud").map((p) => p.name)).toEqual(["Całus Czarnego Dołu", "Fajno ich splątaj", "Plaga przemykania"]);
    expect(kinds(npc, "błogosławieństwo").map((p) => p.name.split(" ")[1])).toEqual(["Bitwy", "Dzikości", "Łowów", "Odwagi", "Szczęścia", "Wdzięku"]);
    expect(npcToText(npc)).toContain("Cuda: Całus Czarnego Dołu");
    const f = npcFighter(npc);
    expect(f.miracle?.pray).toBeGreaterThanOrEqual(50);
    const foe = npcFighter(generateNpc({ creature: "Klanbrat" }, seedRng(4)));
    const wins = (x: typeof f) => Array.from({ length: 300 }, (_, i) => fight([x], [foe, foe], seedRng(i)).dealtByA).reduce((a, b) => a + b, 0);
    expect(wins(f)).toBeGreaterThan(wins({ ...f, miracle: undefined }));
  });

  it("kaplan: modlitwy jednego boga, wiecej Cudow na wyzszym poziomie; nie-kaplan bez modlitw", () => {
    const priest = (tier: TierId, seed: number) => generateNpc({ archetype: "Kapłan", race: "Człowiek", professions: ["Kapłan"], tier }, seedRng(seed));
    let low = 0;
    let high = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const npc = priest("mistrz", seed);
      const list = computeNpc(npc).prayers;
      const { blessed, miracles } = prayerGods(npc);
      expect(blessed.length).toBeGreaterThan(0);
      const one = blessed.filter((g) => list.every((p) => p.gods.includes(g)));
      expect(one.length, list.map((p) => p.name).join()).toBeGreaterThan(0);
      if (miracles.length) expect(kinds(npc, "cud")).toHaveLength(1 + Math.floor(TIER_IDS.indexOf("mistrz") / 2.5));
      high += kinds(npc, "cud").length;
      low += kinds(priest("slaby", seed), "cud").length;
      expect(computeNpc(generateNpc({ archetype: "Wojownik", race: "Krasnolud" }, seedRng(seed))).prayers).toEqual([]);
    }
    expect(high).toBeGreaterThan(low);
  });

  it("stary zapis bez pola prayers dostaje modlitwy z talentow", () => {
    const npc = generateNpc({ creature: "Leśny goblin szaman" }, seedRng(5));
    delete npc.prayers;
    expect(computeNpc(npc).prayers).toHaveLength(9);
  });
});

describe("Nekromanta i klan Pestilens", () => {
  it("Nekromanta: od 2. poziomu profesji zna Nekromancje, wczesniej tylko Magie Prosta", () => {
    const seen = { low: 0, high: 0 };
    for (const tier of ["slaby", "obyty", "doswiadczony", "wybitny"] as TierId[]) {
      for (let seed = 1; seed <= 6; seed++) {
        const npc = generateNpc({ archetype: "Czarownik", race: "Człowiek", professions: ["Nekromanta"], tier }, seedRng(seed));
        const last = npc.careerPath.at(-1)!;
        expect(last.profession).toBe("Nekromanta");
        expect(npc.talents.some((t) => / albo /.test(t.name) || /Dowoln/.test(t.name))).toBe(false);
        const necro = npc.spells.some((s) => gd.getSpell(s)?.lore === "Nekromancji");
        if (last.level === 1) seen.low++;
        else {
          seen.high++;
          expect(npc.talents.some((t) => t.name === "Magia Tajemna (Nekromancja)")).toBe(true);
          expect(necro, `${tier} ${seed}: ${npc.spells.join()}`).toBe(true);
        }
      }
    }
    expect(seen.high).toBeGreaterThan(0);
  });

  it("skaveny Pestilens: Zywotnosc z ksiazki, kaplan czaruje Spaczeniem", () => {
    for (const [name, wounds] of [["Czciciel Zarazy klanu Pestilens", 13], ["Mnich Zarazy", 23], ["Kapłan Zarazy", 18], ["Szczur zarazy", 8]] as const) {
      const c = gd.getCreature(name)!;
      expect(c.stats["Żyw" as keyof typeof c.stats], name).toBe(wounds);
      const npc = generateNpc({ creature: name, randomTraits: false }, seedRng(2));
      expect(computeNpc(npc).wounds, name).toBeGreaterThanOrEqual(wounds - 6);
    }
    const priest = generateNpc({ creature: "Kapłan Zarazy" }, seedRng(1));
    expect(priest.spells.some((s) => gd.getSpell(s)?.lore === "Spaczenia")).toBe(true);
  });
});
