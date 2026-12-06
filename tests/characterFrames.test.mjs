import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
const assets = new URL('../src/assets/Character/animation/', import.meta.url)
const roles = ['전사','궁수','도적','마법사','성직자']

test('every existing race/gender/class has four nonempty frames with an identical canvas and foot baseline', async () => {
  let count=0
  for(const race of ['인간','엘프','드워프','수인']) for(const gender of ['남','여']) for(const role of roles) {
    const key=`${race}_${gender}_${role}`
    const original=await sharp(await readFile(new URL(`../src/assets/Character/cropped/${key}.webp`,import.meta.url))).metadata()
    const bottoms=[];const images=[]
    for(let i=0;i<4;i++) {
      const bytes=await readFile(new URL(`frames/${key}-${i}.webp`,assets))
      const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true})
      assert.deepEqual([info.width,info.height],[original.width,original.height],key)
      let bottom=-1,pixels=0
      for(let y=0;y<info.height;y++) for(let x=0;x<info.width;x++) if(data[(y*info.width+x)*4+3]>=48){bottom=y;pixels++}
      assert.ok(pixels>100,`${key} frame ${i} is empty`);assert.ok(bottom<info.height-1,`${key} clips at bottom`)
      bottoms.push(bottom);images.push(data);count++
    }
    assert.ok(Math.max(...bottoms)-Math.min(...bottoms)<=1,`${key} feet jump: ${bottoms}`)
    let different=0
    for(let p=0;p<images[1].length;p++) if(Math.abs(images[1][p]-images[2][p])>32) different++
    assert.ok(different>100,`${key} prepare/action drawings must differ`)
  }
  assert.equal(count,160)
})

test('registered frame imports cover all identities and resolve to bundled project assets', async () => {
  const registry=await readFile(new URL('frames.ts',assets),'utf8')
  const imports=[...registry.matchAll(/from '\.\/frames\/([^']+)'/g)]
  assert.equal(imports.length,160);assert.equal(new Set(imports.map(m=>m[1])).size,160)
  for(const match of imports) assert.ok((await readFile(new URL(`frames/${match[1]}`,assets))).length>0)
})
