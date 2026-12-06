// @ts-nocheck
import './game-metrics.js';
const fallback={record(){return null},startRun(){return null},endRun(){return null},flush(){return false},exportJSONL(){return ''},diagnostics(){return {unavailable:true}}};
let instance: any=fallback;
try {instance=globalThis.GameMetrics.createGameMetrics({gameId:'game-04',buildId:'4-db5d493ad090b697',environment:'playtest',actorType:'human',eventSchemas:{"run_started":{"quest_id":"string","party_size":"number"},"run_ended":{"reason":"string"},"contract_resolved":{"quest_id":"string","control":"string","entry_kind":"string","success":"boolean","gold_delta":"number","deaths":"number","party_size":"number"},"upgrade_committed":{"building_id":"string","cost":"number","level":"number"}}});}catch(_){}
export const metrics=instance;
