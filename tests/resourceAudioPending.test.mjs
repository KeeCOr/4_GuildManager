import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createResourceAudio} from '../src/resourceAudio.mjs';

function deferredVoice() {
 let resolve, reject;
 const pending=new Promise((yes,no)=>{resolve=yes;reject=no});
 const voice={paused:true,volume:0,currentTime:0,pauses:0,
  play(){return pending.then(()=>{this.paused=false})},
  pause(){this.paused=true;this.pauses++},addEventListener(){},removeEventListener(){}};
 return {voice,resolve,reject};
}

test('late play completion after stop stays paused without replaying old cue',async()=>{
 const d=deferredVoice();
 const s=createResourceAudio({ok:'test.wav'},{factory:()=>d.voice});
 assert.equal(s.play('ok'),true);s.stop();
 d.resolve();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(d.voice.paused,true);
});

test('late completion of evicted voice cannot resurrect it or stop its replacement',async()=>{
 const ds=Array.from({length:4},deferredVoice);let next=0,now=1000;
 const s=createResourceAudio({ok:'test.wav'},{factory:()=>ds[next++].voice,clock:()=>now});
 for(let i=0;i<4;i++){s.play('ok');now+=200}
 ds[0].resolve();ds[3].resolve();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(ds[0].voice.paused,true);assert.equal(ds[3].voice.paused,false);s.stop();
});

test('synchronous playback failure releases the voice and permits immediate retry',()=>{
 let attempts=0;const failed={paused:false,pause(){this.paused=true},addEventListener(){},removeEventListener(){},play(){throw Error('failed')}};
 const good={pause(){},addEventListener(){},removeEventListener(){},play(){return Promise.resolve()}};
 const s=createResourceAudio({ok:'test.wav'},{factory:()=>attempts++===0?failed:good});
 assert.equal(s.play('ok'),false);assert.equal(failed.paused,true);assert.equal(s.play('ok'),true);s.stop();
});

test('rejected playback is paused and released',async()=>{
 const d=deferredVoice();const s=createResourceAudio({ok:'test.wav'},{factory:()=>d.voice});
 s.play('ok');d.reject(Error('interrupted'));await new Promise(resolve=>setImmediate(resolve));
 assert.ok(d.voice.pauses>0);s.stop();
});

