<script lang="ts">
  import { app } from "../lib/app.svelte";
  import { drawEncounter } from "../lib/encounterClient";
  import { DIFFICULTIES, type Difficulty, type Encounter, type EncounterSpec } from "../lib/encounters";
  import * as gd from "../lib/gameData";
  import { searchable } from "../lib/searchable";
  import { TIER_IDS, type TierId } from "../lib/types";

  let { onresult }: { onresult: (encounter: Encounter, spec: EncounterSpec) => void } = $props();

  type Kind = "warriors" | "semi" | "civil";
  type Party = Record<Kind, number>;
  type Leader = "losowo" | "tak" | "nie";

  const STORAGE_KEY = "wfrp4e-bn:encounter";
  const MAX_PLAYERS = 8;
  const MAX_ENEMIES = 30;
  const MAX_XP = 150000;

  /** Typowy podzial [wojownicy, srednio walczacy, niewalczacy] dla liczby graczy. */
  const SPLITS: Record<number, [number, number, number]> = {
    1: [1, 0, 0],
    2: [1, 1, 0],
    3: [1, 1, 1],
    4: [2, 1, 1],
    5: [2, 2, 1],
    6: [3, 2, 1],
    7: [3, 2, 2],
    8: [4, 2, 2]
  };
  const KINDS: { id: Kind; label: string; hint: string }[] = [
    { id: "warriors", label: "Wojownicy", hint: "Walka to ich fach, np. żołnierz, rycerz, najemnik" },
    { id: "semi", label: "Średnio walczący", hint: "Radzą sobie w walce, ale to nie ich główny fach, np. strażnik, oprych, zwiadowca" },
    { id: "civil", label: "Niewalczący", hint: "Walczą tylko z konieczności, np. uczony, kupiec, złodziej, a także kapłan i czarodziej" }
  ];
  const LEADERS: Leader[] = ["losowo", "tak", "nie"];
  const LEVELS = Object.keys(DIFFICULTIES).map(Number) as Difficulty[];
  const { places, categories, themes } = gd.getEncounters();

  interface Saved {
    party: Party;
    xp: number | null;
    difficulty: Difficulty;
    place: string;
    category: string;
    theme: string;
    leader: Leader;
    from: number | null;
    to: number | null;
  }

  function loadSaved(): Partial<Saved> {
    try {
      return (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") ?? {}) as Partial<Saved>;
    } catch {
      return {};
    }
  }

  /** Liczba calkowita w granicach albo null (puste pole, zly zapis). */
  function whole(value: unknown, min: number, max: number): number | null {
    if (value == null || value === "") return null;
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
  }

  function splitFor(count: number): Party {
    const [warriors, semi, civil] = SPLITS[count];
    return { warriors, semi, civil };
  }

  function savedParty(p: Partial<Party> | undefined): Party {
    const count = (kind: Kind) => whole(p?.[kind], 0, MAX_PLAYERS) ?? 0;
    const restored: Party = { warriors: count("warriors"), semi: count("semi"), civil: count("civil") };
    const sum = restored.warriors + restored.semi + restored.civil;
    return sum >= 1 && sum <= MAX_PLAYERS ? restored : splitFor(4);
  }

  const saved = loadSaved();
  let party = $state<Party>(savedParty(saved.party));
  let xp = $state<number | null>(whole(saved.xp, 0, MAX_XP) ?? 0);
  let difficulty = $state<Difficulty>(LEVELS.find((d) => d === saved.difficulty) ?? 3);
  let place = $state(places.find((p) => p === saved.place) ?? "");
  let category = $state(categories.find((c) => c === saved.category) ?? "");
  let theme = $state(themes.find((t) => t.name === saved.theme)?.name ?? "");
  let leader = $state<Leader>(LEADERS.find((l) => l === saved.leader) ?? "losowo");
  let from = $state<number | null>(whole(saved.from, 1, MAX_ENEMIES));
  let to = $state<number | null>(whole(saved.to, 1, MAX_ENEMIES));
  let busy = $state(false);

  let players = $derived(party.warriors + party.semi + party.civil);
  /** Poziom, w ktory wpadaja PD; pusty - ponizej pierwszego poziomu (postacie prosto z tworzenia). */
  let tier = $derived(TIER_IDS.filter((t) => (xp ?? 0) >= gd.getTier(t).xp[0]).at(-1) ?? "");
  let matching = $derived(themes.filter((t) => (!place || t.places.includes(place)) && (!category || t.category === category)));

  $effect(() => {
    if (theme && !matching.some((t) => t.name === theme)) theme = "";
  });

  $effect(() => {
    const data: Saved = { party: { ...party }, xp, difficulty, place, category, theme, leader, from, to };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* brak localStorage - ustawienia tylko na czas sesji */
    }
  });

  function setTier(value: string) {
    const range = value ? gd.getTier(value as TierId).xp : null;
    xp = range ? Math.round((range[0] + range[1]) / 2) : 0;
  }

  function sizeRange(): [number, number] | undefined {
    const a = whole(from, 1, MAX_ENEMIES);
    const b = whole(to, 1, MAX_ENEMIES);
    if (a == null && b == null) return undefined;
    const lo = a ?? 1;
    const hi = b ?? MAX_ENEMIES;
    return [Math.min(lo, hi), Math.max(lo, hi)];
  }

  async function generate() {
    if (busy) return;
    busy = true;
    try {
      const spec: EncounterSpec = {
        party: { ...party, xp: whole(xp, 0, MAX_XP) ?? 0 },
        difficulty,
        theme: theme || undefined,
        place: place || undefined,
        category: category || undefined,
        leader: leader === "losowo" ? undefined : leader === "tak",
        size: sizeRange()
      };
      onresult(await drawEncounter(spec), spec);
    } catch (e) {
      app.notify(`Nie udało się wylosować spotkania: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      busy = false;
    }
  }
</script>

{#snippet stepper(label: string, hint: string, value: number, canDown: boolean, step: (by: number) => void)}
  <div class="field" role="group" aria-label={label} title={hint}>
    <span>{label}</span>
    <div class="stepper">
      <button aria-label={`${label}: mniej`} disabled={!canDown} onclick={() => step(-1)}>−</button>
      <output>{value}</output>
      <button aria-label={`${label}: więcej`} disabled={players >= MAX_PLAYERS} onclick={() => step(1)}>+</button>
    </div>
  </div>
{/snippet}

<div class="encounter">
  <fieldset>
    <legend>Drużyna</legend>
    <div class="line">
      {@render stepper("Gracze", "Liczba bohaterów graczy; zmiana ustawia typowy podział na walczących", players, players > 1, (by) => (party = splitFor(players + by)))}
      <label class="tier">Poziom drużyny
        <select use:searchable value={tier} onchange={(e) => setTier(e.currentTarget.value)}>
          <option value="">Nowa drużyna (0 PD)</option>
          {#each TIER_IDS as t (t)}<option value={t}>{gd.tierLabelXp(t)}</option>{/each}
        </select>
      </label>
      <label title="Wydane PD ponad tworzenie postaci, średnio na jednego gracza">albo wydane PD na gracza
        <input class="xp" type="number" inputmode="numeric" min="0" max={MAX_XP} step="any" placeholder="0" bind:value={xp} />
      </label>
    </div>
  </fieldset>

  <fieldset>
    <legend>Jak walczą</legend>
    <div class="line">
      {#each KINDS as k (k.id)}
        {@render stepper(k.label, k.hint, party[k.id], party[k.id] > 0 && players > 1, (by) => (party[k.id] += by))}
      {/each}
    </div>
  </fieldset>

  <fieldset>
    <legend>Trudność</legend>
    <div class="levels">
      <div class="seg" role="group" aria-label="Trudność">
        {#each LEVELS as d (d)}
          <button
            class="seg-opt"
            class:active={difficulty === d}
            aria-pressed={difficulty === d}
            aria-label={`${d} — ${DIFFICULTIES[d].label}: ${DIFFICULTIES[d].hint}`}
            title={DIFFICULTIES[d].hint}
            onclick={() => (difficulty = d)}>{d}<span class="level-name">{DIFFICULTIES[d].label}</span></button>
        {/each}
      </div>
    </div>
    <span class="text-dim hint"><b>{DIFFICULTIES[difficulty].label}</b> — {DIFFICULTIES[difficulty].hint}</span>
  </fieldset>

  <fieldset>
    <legend>Wrogowie</legend>
    <div class="form">
      <label>Miejsce
        <select use:searchable bind:value={place}>
          <option value="">— dowolne —</option>
          {#each places as p (p)}<option value={p}>{p}</option>{/each}
        </select>
      </label>
      <label>Rodzaj
        <select use:searchable bind:value={category}>
          <option value="">— dowolny —</option>
          {#each categories as c (c)}<option value={c}>{c}</option>{/each}
        </select>
      </label>
      <label>Motyw
        <select use:searchable bind:value={theme}>
          <option value="">— losowy —</option>
          {#each categories.filter((c) => matching.some((t) => t.category === c)) as c (c)}
            <optgroup label={c}>
              {#each matching.filter((t) => t.category === c) as t (t.name)}<option value={t.name}>{t.name}</option>{/each}
            </optgroup>
          {/each}
        </select>
      </label>
    </div>
    <div class="line">
      <div class="field">
        <span>Przywódca</span>
        <div class="seg" role="group" aria-label="Przywódca">
          {#each LEADERS as l (l)}
            <button class="seg-opt" class:active={leader === l} aria-pressed={leader === l} onclick={() => (leader = l)}>{l}</button>
          {/each}
        </div>
      </div>
      <div class="field" role="group" aria-label="Liczba wrogów" title="Puste pola: liczba losowa, zależna od motywu i drużyny">
        <span>Liczba wrogów</span>
        <div class="range">
          <input type="number" inputmode="numeric" min="1" max={MAX_ENEMIES} placeholder="od" aria-label="Liczba wrogów od" bind:value={from} />
          –
          <input type="number" inputmode="numeric" min="1" max={MAX_ENEMIES} placeholder="do" aria-label="Liczba wrogów do" bind:value={to} />
        </div>
      </div>
    </div>
  </fieldset>

  <div class="line">
    <button class="primary generate" onclick={generate} disabled={busy || !matching.length} aria-busy={busy}>{busy ? "⚔ Rozgrywam walki…" : "🎲 Losuj spotkanie"}</button>
    {#if !matching.length}<span class="val-warning hint">Brak motywów dla tego miejsca i rodzaju.</span>{/if}
  </div>
</div>

<style>
  .encounter {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  fieldset {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
    margin: 0;
    padding: 0;
    border: none;
  }

  legend {
    padding: 0 0 var(--space-1);
    color: var(--accent-strong);
    font-weight: 600;
  }

  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-2) var(--space-4);
  }

  .form {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(200px * var(--ui-scale))), 1fr));
    gap: var(--space-2) var(--space-3);
  }

  label,
  .field {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    font-size: var(--fs-sm);
    color: var(--text-muted);
  }

  .tier {
    width: calc(260px * var(--ui-scale));
    max-width: 100%;
  }

  .xp {
    width: calc(120px * var(--ui-scale));
  }

  .stepper {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-sm);
    overflow: hidden;
  }

  .stepper button {
    min-width: calc(38px * var(--ui-scale));
    border: none;
    border-radius: 0;
    font-size: var(--fs-lg);
    line-height: 1;
  }

  .stepper output {
    min-width: calc(34px * var(--ui-scale));
    text-align: center;
    font-size: var(--fs-base);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--text);
  }

  .stepper button:focus-visible,
  .seg-opt:focus-visible {
    outline-offset: -2px;
  }

  .range {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  .range input {
    width: calc(70px * var(--ui-scale));
  }

  .seg {
    display: inline-flex;
    align-self: flex-start;
    max-width: 100%;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    overflow: hidden;
  }

  .seg-opt {
    background: var(--bg-panel);
    color: var(--text-muted);
    border: none;
    border-right: 1px solid var(--border);
    border-radius: 0;
    font-weight: 600;
  }

  .seg-opt:last-child {
    border-right: none;
  }

  .seg-opt.active {
    background: var(--accent);
    color: var(--accent-contrast);
  }

  .seg-opt.active:focus-visible {
    outline-color: var(--accent-contrast);
  }

  .levels {
    container-type: inline-size;
  }

  .level-name {
    margin-left: var(--space-1);
  }

  /* Wasko (telefon, duze powiekszenie): same cyfry, nazwa poziomu jest pod spodem. */
  @container (max-width: 38em) {
    .levels .seg {
      display: flex;
    }

    .levels .seg-opt {
      flex: 1;
    }

    .level-name {
      display: none;
    }
  }

  .hint {
    font-size: var(--fs-sm);
  }

  .generate {
    font-size: var(--fs-base);
    padding: var(--space-2) var(--space-4);
  }

  @media (max-width: 640px) {
    .generate {
      flex: 1;
    }
  }
</style>
