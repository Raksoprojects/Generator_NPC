/** Watek w tle: losowanie spotkania rozgrywa tysiace walk i zamroziloby strone na telefonie. */
import { generateEncounter, type Encounter, type EncounterSpec } from "./encounters";
import { setGameData, setRuleset, type GameData } from "./gameData";
import type { Ruleset } from "./types";

export interface EncounterRequest {
  /** Dane gry - tylko przy pierwszym zleceniu. */
  data?: GameData;
  ruleset: Ruleset;
  spec: EncounterSpec;
}

export type EncounterReply = { encounter: Encounter } | { error: string };

self.onmessage = (e: MessageEvent<EncounterRequest>) => {
  const { data, ruleset, spec } = e.data;
  let reply: EncounterReply;
  try {
    if (data) setGameData(data, ruleset);
    else setRuleset(ruleset);
    reply = { encounter: generateEncounter(spec) };
  } catch (err) {
    reply = { error: err instanceof Error ? err.message : String(err) };
  }
  self.postMessage(reply);
};
