// Original bounded presentation player; never mutates game state.
export function createResourceAudio(urls, options={}) {
 const doc=options.document??globalThis.document,win=options.window??doc?.defaultView??globalThis.window;
 let focused=doc?.hasFocus?.()??true;
 const factory=options.factory??(url=>new Audio(url));
 const muted=options.muted??(()=>globalThis.GameBgm?.getMuted?.()??false);
 const volume=options.volume??(()=>globalThis.GameBgm?.getVolume?.()??.65);
 const hidden=options.hidden??(()=>doc?.hidden??false);
 const clock=options.clock??(()=>Date.now()); const last=new Map(),active=new Map();
 function stop(){for(const release of active.values())release();}
 function play(cue){
  if(!urls[cue]||!focused||muted()||hidden()||volume()<=0)return false;
  const now=clock();if(now-(last.get(cue)??-Infinity)<160)return false;
  let release;
  try{if(active.size>=3)active.values().next().value();
   const a=factory(urls[cue]);a.volume=Math.min(1,Math.max(0,volume()*.45));
   release=()=>{
    active.delete(a);
    a.removeEventListener?.('ended',release);a.removeEventListener?.('error',release);
    try{a.pause();a.currentTime=0;}catch{}
   };
   active.set(a,release);a.addEventListener('ended',release,{once:true});a.addEventListener('error',release,{once:true});
   const pending=a.play();last.set(cue,now);
   Promise.resolve(pending).then(()=>{
    if(!active.has(a)||!focused||muted()||hidden()||volume()<=0)release();
   },release);return true;
  }catch{release?.();return false;}
 }
 doc?.addEventListener('visibilitychange',()=>{if(hidden())stop()});
 win?.addEventListener('blur',()=>{focused=false;stop()});
 win?.addEventListener('focus',()=>{focused=true});
 win?.addEventListener('pagehide',()=>{focused=false;stop()});
 // Existing BGM settings are changed by UI handlers. Inspect after that event, without polling.
 const settings=()=>queueMicrotask(()=>{if(muted()||volume()<=0)stop()});
 for(const event of ['click','input','change','keydown'])doc?.addEventListener(event,settings);
 return {play,stop};
}
