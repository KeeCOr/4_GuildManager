import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createResourceAudio} from '../src/resourceAudio.mjs';
test('resource cues obey mute, volume, hidden, cooldown and polyphony',()=>{
 let muted=false, hidden=false, now=1000; const made=[];
 const factory=()=>{const a={volume:0,pause(){this.paused=true},play(){return Promise.resolve()},addEventListener(){}};made.push(a);return a};
 const s=createResourceAudio({ok:'test.wav'},{factory,muted:()=>muted,hidden:()=>hidden,clock:()=>now,volume:()=>.5});
 assert.equal(s.play('bad'),false);assert.equal(s.play('ok'),true);assert.equal(made[0].volume,.225);
 assert.equal(s.play('ok'),false);now+=200;muted=true;assert.equal(s.play('ok'),false);muted=false;hidden=true;assert.equal(s.play('ok'),false);hidden=false;
 for(let i=0;i<8;i++){now+=200;s.play('ok')};assert.ok(made.filter(a=>!a.paused).length<=3);s.stop();assert.ok(made.every(a=>a.paused));
});

test('blur/pagehide discard active and missed cues; focus never replays; setting click stops immediately',async()=>{
 const doc=new EventTarget(),win=new EventTarget();doc.defaultView=win;doc.hasFocus=()=>true;
 let muted=false,now=1000;const made=[];
 const s=createResourceAudio({ok:'test.wav'},{document:doc,window:win,clock:()=>now,muted:()=>muted,factory:()=>{const a={pause(){this.paused=true},play(){return Promise.resolve()},addEventListener(){}};made.push(a);return a}});
 s.play('ok');win.dispatchEvent(new Event('blur'));assert.equal(made[0].paused,true);now+=200;assert.equal(s.play('ok'),false);
 win.dispatchEvent(new Event('focus'));assert.equal(made.length,1);now+=200;assert.equal(s.play('ok'),true);
 muted=true;doc.dispatchEvent(new Event('click'));await Promise.resolve();assert.equal(made[1].paused,true);
 muted=false;now+=200;s.play('ok');win.dispatchEvent(new Event('pagehide'));assert.equal(made[2].paused,true);now+=200;assert.equal(s.play('ok'),false);
});
