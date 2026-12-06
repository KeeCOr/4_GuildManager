import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import vm from 'node:vm'
const require=createRequire(import.meta.url)
const options=()=>require('../electron/startupOptions.js').readStartupOptions
const switches=(data={})=>({hasSwitch:k=>Object.hasOwn(data,k),getSwitchValue:k=>data[k]??''})
test('default startup stays visible and keeps existing save path',()=>{
 assert.deepEqual(options()(switches()),{hidden:false,userData:null})
})
test('ordinary explicit absolute profiles and old invalid input rules are preserved',()=>{
 const dir=path.resolve('ordinary-profile')
 assert.deepEqual(options()(switches({'user-data-dir':dir})),{hidden:false,userData:dir})
 assert.throws(()=>options()(switches({'user-data-dir':'relative-profile'})),/absolute/)
 assert.throws(()=>options()(switches({'start-hidden':''})),/isolated/)
 assert.throws(()=>options()(switches({'user-data-dir':''})),/nonempty/)
})
test('hidden review requires a real task profile and rejects missing, redirected and unrelated locations',t=>{
 if (process.platform!=='win32' || !/^D:\\CodexBuilds\\tasks\\/i.test(path.resolve(os.tmpdir()))) return t.skip('requires a private Windows D task TEMP')
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gm-startup-'))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 const profile=path.join(dir,'profile')
 const parse=p=>options()(switches({'start-hidden':'','user-data-dir':p}),['--start-hidden','--user-data-dir='+p])
 assert.throws(()=>parse('C:\\tmp\\profile'))
 assert.throws(()=>parse('D:\\other\\profile'))
 assert.throws(()=>parse(profile))
 fs.writeFileSync(profile,'file')
 assert.throws(()=>parse(profile))
 fs.unlinkSync(profile)
 const alternate=path.join(dir,'alternate')
 fs.mkdirSync(alternate)
 fs.symlinkSync(alternate,profile,'junction')
 assert.throws(()=>parse(profile))
 fs.unlinkSync(profile)
 fs.mkdirSync(profile)
 assert.deepEqual(parse(profile),{hidden:true,userData:profile})
 assert.throws(()=>parse(profile.slice(2)), 'an implicit current drive must not select a hidden task profile')
 assert.throws(()=>options()(switches({'start-hidden':'','user-data-dir':profile}),['--start-hidden','--user-data-dir='+profile,'--user-data-dir='+profile]))
})
test('hidden invalid options or setPath failure exits before store or ready; ordinary errors propagate',()=>{
 const script=fs.readFileSync(new URL('../electron/main.js',import.meta.url),'utf8')
 function run(hidden,badOptions) {
   const events=[]
   const commandLine=switches(hidden?{'start-hidden':'','user-data-dir':'D:\\example\\profile'}:{'user-data-dir':'C:\\ordinary'})
   const failure=new Error('fixture failure')
   const exit=new Error('fixture stopped')
   const app={commandLine,setPath(){throw failure},whenReady(){events.push('ready')},exit(){events.push('exit');throw exit},quit(){events.push('quit');throw exit}}
   const mockRequire=id=>id==='electron'?{app}: id==='./startupOptions'?{readStartupOptions(){if(badOptions)throw failure;return {hidden,userData:'fixture'}}}:id==='./saveStore'?{createSaveStore(){events.push('store')}}:require(id)
   try {
     vm.runInNewContext(script,{require:mockRequire,process:{argv:[],stderr:{write(){}},exit(){events.push('exit');throw exit}},console:{error(){}}})
   }catch(error){return {error,events,failure,exit}}
   assert.fail('startup continued after failure')
 }
 for(const badOptions of [true,false]) {
   const bad=run(true,badOptions)
   assert.equal(bad.error,bad.exit)
   assert.deepEqual(bad.events,['exit'])
   const ordinary=run(false,badOptions)
   assert.equal(ordinary.error,ordinary.failure)
   assert.deepEqual(ordinary.events,[])
 }
})
