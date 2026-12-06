/* Game Metrics 1.0.1 — local only; shared source, vendor without edits. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.GameMetrics = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  var instances = Object.create(null);
  var token = /^[A-Za-z0-9_.:\/-]{1,128}$/;
  var namePattern = /^[a-z][a-z0-9_]{0,63}$/;
  var prefix = 'game_metrics.v1.';
  var common = {
    session_started: {},
    run_started: {mode_id:'string', difficulty_id:'string', stage_id:'string', previous_run_id:'string'},
    run_ended: {outcome:{type:'string', enum:['win','loss','draw','complete','quit','disconnect','unknown']}, elapsed_ms:'number'},
    collector_health: {dropped_events:'number', invalid_events:'number', persistence_errors:'number', retained_events:'number'}
  };
  function uuid() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    var bytes = new Uint8Array(16);
    if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(bytes);
    else for (var i=0;i<16;i++) bytes[i]=Math.floor(Math.random()*256);
    bytes[6]=(bytes[6]&15)|64; bytes[8]=(bytes[8]&63)|128;
    var h=Array.from(bytes,function(b){return b.toString(16).padStart(2,'0');}).join('');
    return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
  }
  function localStorageSafe() { try { return root.localStorage || null; } catch (_) { return null; } }
  function createGameMetrics(options) {
    options=options||{};
    var override=root.__GAME_METRICS_CONFIG__||{};
    var gameId=options.gameId, buildId=options.buildId;
    if (!/^game-\d{2}$/.test(gameId) || !token.test(buildId||'')) throw new Error('Invalid metrics gameId/buildId configuration');
    var environment=override.environment||options.environment||'playtest';
    var actorType=override.actorType||options.actorType||'human';
    if (['dev','qa','playtest','production'].indexOf(environment)<0) environment='dev';
    if (['human','bot','automation','unknown'].indexOf(actorType)<0) actorType='unknown';
    var storage=Object.prototype.hasOwnProperty.call(options,'storage') ? options.storage : localStorageSafe();
    var clock=options.clock||function(){return root.performance ? root.performance.now() : Date.now();};
    var id=options.idFactory||uuid, sessionId=id(), origin=clock(), lastTime=0, sequence=0;
    var schemas=Object.create(null);
    Object.keys(options.eventSchemas||{}).forEach(function(n){ if(namePattern.test(n)) schemas[n]=Object.assign({},options.eventSchemas[n]); });
    Object.keys(common).forEach(function(n){schemas[n]=Object.assign({},schemas[n]||{},common[n]);});
    var rows=[], bytes=0, runs=new Map(), activeRun=null, timer=null;
    var stats={dropped_events:0,invalid_events:0,persistence_errors:0};
    var maxEvents=Math.max(4,Math.min(10000,options.maxEvents||2048));
    var maxBytes=Math.max(4096,Math.min(4000000,options.maxBytes||512000));
    var maxSessions=Math.max(1,Math.min(20,options.maxSessions||4));
    var key=prefix+gameId+'.'+sessionId, healthSignature='';
    function elapsed(){lastTime=Math.max(lastTime,Math.max(0,clock()-origin));return Math.round(lastTime*1000)/1000;}
    function validParams(schema,params) {
      if (!params || typeof params!=='object' || Array.isArray(params)) return false;
      var keys=Object.keys(params); if(keys.length>32) return false;
      return keys.every(function(k){
        if(!Object.prototype.hasOwnProperty.call(schema,k) || !namePattern.test(k)) return false;
        var value=params[k], rule=schema[k], type=typeof rule==='string'?rule:rule.type;
        if(type==='number' && (typeof value!=='number'||!Number.isFinite(value))) return false;
        if(type==='boolean' && typeof value!=='boolean') return false;
        if(type==='string' && (typeof value!=='string'||!token.test(value))) return false;
        if(['number','boolean','string'].indexOf(type)<0) return false;
        return !(rule && rule.enum) || rule.enum.indexOf(value)>=0;
      });
    }
    function schedule(){
      if(!storage || timer!==null || typeof setTimeout==='undefined') return;
      timer=setTimeout(function(){timer=null;flush();},250);
      if(timer && timer.unref) timer.unref();
    }
    function record(eventName,params,context) {
      try {
        params=params||{};context=context||{};
        var runId=Object.prototype.hasOwnProperty.call(context,'runId')?context.runId:activeRun;
        if(!schemas[eventName] || !validParams(schemas[eventName],params) ||
          (runId!==null && (!token.test(runId)||typeof runId!=='string')) ||
          (context.screenId && !token.test(context.screenId))) {stats.invalid_events++;return null;}
        var event={schema_version:'1.0.0',game_id:gameId,build_id:buildId,environment:environment,actor_type:actorType,
          event_id:id(),session_id:sessionId,run_id:runId||null,sequence:++sequence,occurred_at_utc:new Date().toISOString(),
          monotonic_ms:elapsed(),event_name:eventName,screen_id:context.screenId||null,params:Object.assign({},params)};
        var line=JSON.stringify(event), size=line.length*2+2;
        if(size>maxBytes){stats.dropped_events++;return null;}
        rows.push({event:event,line:line,size:size});bytes+=size;
        while(rows.length>maxEvents || bytes>maxBytes){bytes-=rows.shift().size;stats.dropped_events++;}
        schedule();return event;
      } catch (_) {stats.invalid_events++;return null;}
    }
    function startRun(params) {
      if(runs.size>=1024){stats.invalid_events++;return null;}
      var runId=id(), previous=activeRun;
      activeRun=runId;
      var event=record('run_started',params||{},{runId:runId});
      if(!event){activeRun=previous;return null;}
      runs.set(runId,{start:event.monotonic_ms,ended:false});return runId;
    }
    function endRun(outcome,params,context) {
      context=context||{};var runId=context.runId||activeRun, run=runs.get(runId);
      if(!run || run.ended) return null;
      var event=record('run_ended',Object.assign({},params||{},{outcome:outcome,elapsed_ms:Math.max(0,elapsed()-run.start)}),{runId:runId,screenId:context.screenId});
      if(event){runs.delete(runId);if(activeRun===runId)activeRun=null;}
      return event;
    }
    function health() {
      var signature=[stats.dropped_events,stats.invalid_events,stats.persistence_errors].join(':');
      if(signature==='0:0:0'||signature===healthSignature)return;
      var event=record('collector_health',Object.assign({},stats,{retained_events:rows.length}),{runId:null});
      if(!event)return;
      var entry=rows[rows.length-1];
      // Finalize this new, not-yet-exported snapshot after its own eviction cost.
      // Counter digit growth can cross the byte cap, so account for that too.
      while(entry && entry.event===event){
        event.params.dropped_events=stats.dropped_events;
        event.params.retained_events=rows.length;
        var line=JSON.stringify(event), size=line.length*2+2;
        bytes+=size-entry.size;entry.line=line;entry.size=size;
        if(rows.length<=maxEvents && bytes<=maxBytes)break;
        var removed=rows.shift();bytes-=removed.size;stats.dropped_events++;
        if(removed===entry)break;
      }
      healthSignature=[stats.dropped_events,stats.invalid_events,stats.persistence_errors].join(':');
    }
    function sessionKeys(){
      var keys=[];if(!storage)return keys;
      for(var i=0;i<storage.length;i++){var k=storage.key(i);if(k && k.indexOf(prefix+gameId+'.')===0)keys.push(k);}
      return keys;
    }
    function flush() {
      if(timer!==null){clearTimeout(timer);timer=null;}
      if(!storage)return false;
      try {
        health();
        storage.setItem(key,rows.map(function(r){return r.line;}).join('\n')+'\n');
        // Keys are per session, so another tab cannot overwrite this session.
        var candidates=sessionKeys().filter(function(k){return k!==key;}).map(function(k){
          var value=storage.getItem(k)||'';var first;try{first=JSON.parse(value.split('\n')[0]);}catch(_){first={};}
          return {key:k,time:first.occurred_at_utc||''};
        }).sort(function(a,b){return a.time.localeCompare(b.time);});
        while(candidates.length>=maxSessions)storage.removeItem(candidates.shift().key);
        return true;
      }catch(_){stats.persistence_errors++;return false;}
    }
    function exportJSONL() {
      health();var exported=new Map();
      try{sessionKeys().forEach(function(k){(storage.getItem(k)||'').split('\n').filter(Boolean).forEach(function(line){try{var e=JSON.parse(line);if(e.game_id===gameId && e.event_id)exported.set(e.event_id,line);}catch(_){}});});}catch(_){}
      rows.forEach(function(r){exported.set(r.event.event_id,r.line);});
      return Array.from(exported.values()).join('\n')+'\n';
    }
    function diagnostics(){return Object.assign({session_id:sessionId,retained_events:rows.length,retained_bytes:bytes,max_events:maxEvents,max_bytes:maxBytes,storage_available:!!storage},stats);}
    var api={record:record,startRun:startRun,endRun:endRun,flush:flush,exportJSONL:exportJSONL,diagnostics:diagnostics,
      sessionId:sessionId,gameId:gameId,version:'1.0.1'};
    instances[gameId]=api;
    record('session_started',{}, {runId:null});
    if(root.addEventListener){root.addEventListener('pagehide',flush);root.addEventListener('visibilitychange',function(){if(root.document && root.document.visibilityState==='hidden')flush();});}
    return api;
  }
  function download(gameId) {
    var metric=instances[gameId]||instances[Object.keys(instances)[0]];
    if(!metric || !root.document || !root.URL)return false;
    var link=root.document.createElement('a'),url=root.URL.createObjectURL(new Blob([metric.exportJSONL()],{type:'application/x-ndjson'}));
    link.href=url;link.download=metric.gameId+'-'+metric.sessionId+'.jsonl';link.click();setTimeout(function(){root.URL.revokeObjectURL(url);},1000);return true;
  }
  if(root.addEventListener)root.addEventListener('keydown',function(e){if(e.ctrlKey && e.altKey && e.code==='KeyM'){e.preventDefault();download();}});
  return {version:'1.0.1',createGameMetrics:createGameMetrics,instances:instances,download:download};
});
