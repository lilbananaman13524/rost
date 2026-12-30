import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {writeFileSync} from 'node:fs'
const root='avatar-lab/v8/'
const s=await createServer({server:{host:'127.0.0.1',port:4335,hmr:false}});await s.listen()
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage();const frames=[]
for(const old of [true,false]){
 await p.goto(s.resolvedUrls.local[0]+root+'review.html'+(old?'?old':''))
 await p.waitForFunction(()=>window.make)
 frames.push(await p.evaluate(async()=>{
  const results=[]
  for(const f of [false,true])for(const a of [0,42,90])results.push(await make(f,'study',{},a))
  for(const f of [false,true])results.push(await make(f,'full',{},8))
  for(const f of [false,true])results.push(await make(f,'detail',{hair:'hair1'},26))
  return results
 }))
}
for(const [file,idxs,title,labels] of [
 ['Comparison',[0,1,2,3,4,5],'Голова · одинаковый масштаб и ракурсы',['Мика · до','Мика · после','Лина · до','Лина · после']],
 ['FullComparison',[6,7],'Пропорции тела и головы',['До','После']],
 ['EyeComparison',[8,9],'Глазницы и веки',['До','После']]
]){
 const data=await p.evaluate(async ([frames,idxs,title,labels])=>{
  const big=idxs.length===6, cols=big?3:2,rows=big?4:2,w=360,h=360
  const can=document.createElement('canvas');can.width=cols*w;can.height=52+rows*(h+35)
  const g=can.getContext('2d');g.fillStyle='#e3ebe5';g.fillRect(0,0,can.width,can.height)
  g.fillStyle='#24483c';g.font='600 25px system-ui';g.fillText(title,18,34)
  for(let r=0;r<rows;r++){
   g.fillStyle='#24483c';g.font='600 19px system-ui';g.fillText(labels[r],18,52+r*(h+35)+24)
   for(let c=0;c<cols;c++){
    const im=new Image();im.src=frames[r%2][idxs[(big?Math.floor(r/2)*3:0)+c]];await im.decode();g.drawImage(im,c*w,52+r*(h+35)+35,w,h)
   }
  }
  return can.toDataURL()
 },[frames,idxs,title,labels])
 writeFileSync(root+file+'.png',Buffer.from(data.split(',')[1],'base64'))
}
}finally{await b.close();await s.close()}

