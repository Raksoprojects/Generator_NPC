<script lang="ts">
  import { DIFFICULTIES, type Difficulty, type Encounter } from "../lib/encounters";
  import * as gd from "../lib/gameData";
  import type { Npc } from "../lib/types";

  let {
    encounter,
    wanted,
    members,
    stale
  }: {
    encounter: Encounter;
    /** Trudnosc wybrana w panelu. */
    wanted: Difficulty;
    /** Obecny sklad - po recznych zmianach inny niz wylosowany. */
    members: Npc[];
    stale: boolean;
  } = $props();

  function who(npc: Npc): string {
    if (npc.creature) return npc.archetype ? `${npc.creature}, ${npc.archetype}` : npc.creature;
    const job = npc.careerPath.at(-1)?.profession || npc.archetype;
    return npc.race && npc.race !== "Człowiek" ? `${job}, ${npc.race}` : job;
  }

  /** "1× Ork (Weteran) – Herszt": jednakowi BN razem, ci z etykieta (przywodca) na poczatku. */
  let roster = $derived.by(() => {
    const counts = new Map<string, number>();
    for (const npc of [...members].sort((a, b) => Number(!!b.label) - Number(!!a.label))) {
      const key = `${who(npc)} (${gd.getTier(npc.tier).label})${npc.label ? ` – ${npc.label}` : ""}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts].map(([text, n]) => `${n}× ${text}`);
  });

  const percent = (v: number) => `${Math.round(v * 100)}%`;
  let forecast = $derived(encounter.forecast);
  let downed = $derived(forecast.downed.toLocaleString("pl-PL", { maximumFractionDigits: 1 }));

  // Nowy wynik ma byc widoczny od razu (na telefonie jest pod dolna krawedzia ekranu).
  let box = $state<HTMLElement>();
  $effect(() => {
    if (encounter) box?.scrollIntoView({ block: "nearest" });
  });
</script>

<div class="panel summary" aria-live="polite" bind:this={box}>
  <div class="head">
    <strong class="section-title">{encounter.theme}</strong>
    {#if encounter.variant && encounter.variant !== encounter.theme}<span class="text-muted">{encounter.variant}</span>{/if}
  </div>
  {#if encounter.description}<p class="text-dim">{encounter.description}</p>{/if}
  <p>{roster.join("; ")}</p>

  {#if stale}
    <p class="val-warning">Skład zmieniony po losowaniu — prognoza jest nieaktualna.</p>
  {:else}
    {#if encounter.miss}
      <p class="miss">
        {#if encounter.timedOut}⚠ Zabrakło czasu na dobranie grupy: ta jest <b>{encounter.miss}</b> względem trudności „{DIFFICULTIES[wanted].label}”. Losuj ponownie.{:else}⚠ Najbliższa możliwa grupa jest <b>{encounter.miss}</b> względem wybranej trudności „{DIFFICULTIES[wanted].label}”. Losuj ponownie albo zmień motyw lub liczbę wrogów.{/if}
      </p>
    {/if}
    <div class="stats">
      <span class="chip accent" title={DIFFICULTIES[forecast.difficulty].hint}>Trudność {forecast.difficulty} — {DIFFICULTIES[forecast.difficulty].label}</span>
      <span class="chip">Wygrana drużyny: <b>{percent(forecast.win)}</b></span>
      <span class="chip">Średnia utrata Żywotności: <b>{percent(forecast.loss)}</b></span>
      <span class="chip">Średnio pada BG: <b>{downed}</b></span>
    </div>
    {#each encounter.warnings as warning}<p class="text-dim">⚠ {warning}</p>{/each}
    <p class="text-dim">Prognoza z symulacji walk, bez Trafień Krytycznych, taktyki i ucieczki. Przy dobrej grze drużynie pójdzie lepiej.</p>
  {/if}
</div>

<style>
  .summary {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
  }

  .head,
  .stats {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-1) var(--space-2);
  }

  p {
    margin: 0;
    overflow-wrap: anywhere;
  }

  p.text-dim {
    font-size: var(--fs-sm);
  }

  .miss {
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--warning);
    border-radius: var(--radius-sm);
    background: rgba(217, 154, 60, 0.12);
    color: var(--warning);
  }
</style>
