const fs = require('node:fs/promises')
const path = require('node:path')
const sharp = require('sharp')
const root = path.resolve(__dirname, '..')
const destination = path.join(root, 'src/assets/Character/animation')
const roles = ['전사', '궁수', '도적', '마법사', '성직자']
function bounds(data, w, h) {
  let left=w, top=h, right=-1, bottom=-1
  const rowCounts=Array(h).fill(0)
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) if(data[(y*w+x)*4+3]>=48) rowCounts[y]++
  for(let y=0;y<h;y++) if(rowCounts[y]>=Math.max(3,Math.ceil(w*.012))) { top=Math.min(top,y);bottom=y }
  for(let y=top;y<=bottom;y++) for(let x=0;x<w;x++) if(data[(y*w+x)*4+3]>=48) { left=Math.min(left,x);right=Math.max(right,x) }
  if(right<0) throw Error('Empty sprite cell')
  let sum=0,count=0
  for(let y=Math.max(top,bottom-Math.round((bottom-top)*.1));y<=bottom;y++) for(let x=left;x<=right;x++) if(data[(y*w+x)*4+3]>=96){sum+=x;count++}
  return {left,top,right,bottom,width:right-left+1,height:bottom-top+1,foot:count?sum/count:(left+right)/2}
}
function clearSpecks(data,w,h) {
  const seen=new Uint8Array(w*h),components=[]
  for(let pixel=0;pixel<w*h;pixel++) {
    if(seen[pixel] || data[pixel*4+3]<16) continue
    const queue=[pixel];seen[pixel]=1
    for(let j=0;j<queue.length;j++) {
      const n=queue[j],x=n%w,y=Math.floor(n/w)
      for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
        const nx=x+dx,ny=y+dy,k=ny*w+nx
        if(nx<0||nx>=w||ny<0||ny>=h||seen[k]||data[k*4+3]<16) continue
        seen[k]=1;queue.push(k)
      }
    }
    components.push(queue)
  }
  const minimum=Math.max(24,Math.max(...components.map(c=>c.length))*.003)
  const primary=components.reduce((a,b)=>a.length>b.length?a:b,[])
  const mainBottom=Math.max(...primary.map(n=>Math.floor(n/w)))
  for(const c of components) {
    const xs=c.map(n=>n%w),ys=c.map(n=>Math.floor(n/w))
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
    const border=(x0===0||y0===0||x1===w-1||y1===h-1)&&c.length/((x1-x0+1)*(y1-y0+1))<.05
    if(c.length<minimum||y0>mainBottom+3||border) for(const n of c) data.fill(0,n*4,n*4+4)
  }
}
async function main(){
 const manifest=JSON.parse(await fs.readFile(path.join(destination,'source-atlases/manifest.json'),'utf8'))
 const imports=[], entries=[], stats=[]
 await fs.mkdir(path.join(destination,'frames'),{recursive:true})
 for(const set of manifest){
  const source=path.join(destination,'source-atlases',set.file)
  const meta=await sharp(source).metadata()
  for(let row=0;row<5;row++){
   const key=`${set.race}_${set.gender}_${roles[row]}`
   const original=await sharp(path.join(root,'src/assets/Character/cropped',key+'.webp')).ensureAlpha().raw().toBuffer({resolveWithObject:true})
   const ow=original.info.width,oh=original.info.height, ob=bounds(original.data,ow,oh)
   const cells=[]
   for(let col=0;col<4;col++){
    const left=Math.round(col*meta.width/4),top=Math.round(row*meta.height/5)
    const width=Math.round((col+1)*meta.width/4)-left,height=Math.round((row+1)*meta.height/5)-top
    const cell=await sharp(source).extract({left,top,width,height}).ensureAlpha().raw().toBuffer()
    clearSpecks(cell,width,height)
    cells.push({cell,width,height,b:bounds(cell,width,height)})
   }
   const foot=ow/2,bottom=Math.min(oh-3,ob.bottom)
   const maxH=Math.max(...cells.map(c=>c.b.height))
   const maxL=Math.max(...cells.map(c=>c.b.foot-c.b.left)),maxR=Math.max(...cells.map(c=>c.b.right-c.b.foot))
   const scale=Math.min(ob.height/maxH,(foot-3)/maxL,(ow-foot-4)/maxR)
   const names=[]
   for(let col=0;col<4;col++){
    const {cell,width,height,b}=cells[col]
    const rw=Math.max(1,Math.round(b.width*scale)),rh=Math.max(1,Math.round(b.height*scale))
    const art=await sharp(cell,{raw:{width,height,channels:4}}).extract({left:b.left,top:b.top,width:b.width,height:b.height}).resize(rw,rh).png().toBuffer()
    const left=Math.max(1,Math.min(ow-rw-1,Math.round(foot-(b.foot-b.left)*scale))),top=bottom-rh+1
    const name=`${key}-${col}.webp`
    await sharp({create:{width:ow,height:oh,channels:4,background:'#00000000'}}).composite([{input:art,left,top}]).webp({lossless:true}).toFile(path.join(destination,'frames',name))
    const id=`frame${imports.length}`;imports.push(`import ${id} from './frames/${name}'`);names.push(id)
   }
   entries.push(`  '${key}': [${names.join(', ')}],`)
   stats.push({key,canvas:[ow,oh],bottom,scale,frames:4})
  }
 }
 await fs.writeFile(path.join(destination,'frames.ts'),imports.join('\n')+`\n\nexport const CHARACTER_FRAMES: Record<string, readonly string[]> = {\n${entries.join('\n')}\n}\n`)
 await fs.writeFile(path.join(destination,'frame-layout.json'),JSON.stringify(stats,null,2)+'\n')
 console.log(`Prepared ${stats.length} identities, ${imports.length} frames with common scale and foot baseline per identity`)
}
main().catch(e=>{console.error(e);process.exitCode=1})
