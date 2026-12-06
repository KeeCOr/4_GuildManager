import { metrics } from './metrics';
import { completionToken } from '../utils/contractFollowup';
type Dispatch={questId:string;assignedMercIds:string[];dispatchId?:string;completesAt:number};
export function createGuildTelemetry(questIds:string[],buildingIds:string[],collector=metrics){
  const runs=new Map<string,string>();const settled=new Set<string>();const pending:Array<()=>void>=[];
  return {
    dispatch(aq:Dispatch){if(!questIds.includes(aq.questId))return;const key=completionToken(aq);pending.push(()=>{if(!runs.has(key)&&!settled.has(key)){const id=collector.startRun({mode_id:'contract',quest_id:aq.questId,party_size:aq.assignedMercIds.length});if(id)runs.set(key,id);}});},
    resolve(aq:Dispatch,control:'timed'|'instant',success:boolean,goldDelta:number,deaths:number){if(!questIds.includes(aq.questId))return;const key=completionToken(aq);pending.push(()=>{
      if(settled.has(key))return;settled.add(key);if(settled.size>128)settled.delete(settled.values().next().value!);
      const runId=runs.get(key)||null;
      collector.record('contract_resolved',{quest_id:aq.questId,control,entry_kind:runId?'observed_dispatch':'observed_completion',success,gold_delta:goldDelta,deaths,party_size:aq.assignedMercIds.length},{runId,screenId:'contract_result'});
      if(runId){collector.endRun(success?'win':'loss',{reason:'contract_settled'},{runId});runs.delete(key);}
    });},
    upgrade(buildingId:string,cost:number,level:number){if(buildingIds.includes(buildingId))pending.push(()=>collector.record('upgrade_committed',{building_id:buildingId,cost,level},{runId:null,screenId:'buildings'}));},
    reset(){pending.length=0;pending.push(()=>{for(const runId of runs.values())collector.endRun('unknown',{reason:'save_loaded'},{runId});runs.clear();});},
    flush(){for(const action of pending.splice(0)){try{action();}catch(_){/* Measurement failure must not block game commits. */}}}
  };
}
