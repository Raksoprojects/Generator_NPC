import { generateEncounter, type Encounter, type EncounterSpec } from "./encounters";
import type { EncounterReply, EncounterRequest } from "./encounterWorker";
import * as gd from "./gameData";

let worker: Worker | null = null;
let ready = false;

/** Losuje spotkanie w watku w tle; gdy watek nie wstanie, liczy na stronie. Jedno zlecenie naraz. */
export async function drawEncounter(spec: EncounterSpec): Promise<Encounter> {
  let reply: EncounterReply;
  try {
    reply = await ask(spec);
  } catch {
    worker?.terminate();
    worker = null;
    ready = false;
    return generateEncounter(spec);
  }
  if ("error" in reply) throw new Error(reply.error);
  return reply.encounter;
}

function ask(spec: EncounterSpec): Promise<EncounterReply> {
  return new Promise((resolve, reject) => {
    worker ??= new Worker(new URL("./encounterWorker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<EncounterReply>) => {
      ready = true;
      resolve(e.data);
    };
    worker.onerror = reject;
    const request: EncounterRequest = { ruleset: gd.getRuleset(), spec, ...(ready ? {} : { data: gd.getRawData() }) };
    worker.postMessage(request);
  });
}
