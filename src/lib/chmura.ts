/**
 * Synchronizacja generatora: ktore dane ida do chmury i jak wracaja do programu.
 * Biblioteka BN, grupy, przedmioty i lupy sa osobnymi pozycjami, wiec zmiana jednego BN
 * na telefonie nie nadpisuje innego, zmienionego na komputerze.
 */

import { app } from "./app.svelte";
import { isNpc, loadGroups, loadLibrary, loadSettings, loadTreasures, saveGroups, saveLibrary, saveTreasures, type SavedGroup, type SavedTreasure } from "./library";
import { Synchronizacja, type Pozycje, type Program } from "./synchronizacja";
import type { Npc } from "./types";

/** Uklada pozycje w dotychczasowej kolejnosci listy; nowe z chmury trafiaja na koniec. */
export function ulozJakLista<T extends { id: string }>(obecne: T[], pozycje: Pozycje, przedrostek: string): T[] {
  const nowe = new Map(
    Object.entries(pozycje)
      .filter(([k]) => k.startsWith(przedrostek))
      .map(([, v]) => [(v as T).id, v as T])
  );
  const wynik: T[] = [];
  for (const o of obecne) {
    const v = nowe.get(o.id);
    if (v) wynik.push(v);
    nowe.delete(o.id);
  }
  return [...wynik, ...nowe.values()];
}

export const program: Program = {
  id: "generator-bn",
  czytaj() {
    const p: Pozycje = {};
    for (const n of loadLibrary()) p[`bn:${n.id}`] = n;
    for (const t of loadTreasures()) p[`skarb:${t.id}`] = t;
    for (const g of loadGroups()) p[`grupa:${g.id}`] = g;
    const { ruleset } = loadSettings();
    if (ruleset && ruleset !== "pod_bronia") p.ustawienia = { ruleset };
    return p;
  },
  zapisz(p) {
    const ok = [
      saveLibrary(ulozJakLista<Npc>(loadLibrary(), p, "bn:").filter(isNpc)),
      saveTreasures(ulozJakLista<SavedTreasure>(loadTreasures(), p, "skarb:")),
      saveGroups(ulozJakLista<SavedGroup>(loadGroups(), p, "grupa:"))
    ];
    if (ok.includes(false)) throw new Error("brak miejsca w pamięci przeglądarki");
    app.przeladujZapisane((p.ustawienia as { ruleset?: string } | undefined)?.ruleset === "domowe" ? "domowe" : "pod_bronia");
  },
  nazwa(k, v) {
    if (k === "ustawienia") return "Wariant zasad";
    const rodzaj = k.startsWith("bn:") ? "BN" : k.startsWith("grupa:") ? "Grupa" : "Skarb";
    return `${rodzaj}: ${(v as { name?: string }).name || "bez nazwy"}`;
  },
  bezPytania: ["ustawienia"]
};

export const sync = new Synchronizacja(program);
app.poZapisie = () => sync.zmiana();
