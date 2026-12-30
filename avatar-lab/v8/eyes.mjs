import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {writeFileSync} from 'node:fs'
const root='avatar-lab/v8/'
const server=await createServer({server:{host:'127.0.0.1',port:4332,hmr:false}});await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage()
p.on('pageerror',console.error)
await p.goto(server.resolvedUrls.local[0]+root+'review.html')
await p.waitForFunction(()=>window.make)
const url=await p.evaluate(async test=>{
const c=document.createElement('canvas');c.width=1080;c.height=720;const g=c.getContext('2d')
for(let i=0;i<6;i++){
const img=new Image();img.src=await make(i>2,'detail',test?{hair:'hair1',face:i>2?'face4':'face3',glasses:i%3===2,eyes:'eyes1',nose:'nose2',lips:'lips1',smile:i%3===1}:{},[0,42,90][i%3]);await img.decode()
g.drawImage(img,i%3*360,Math.floor(i/3)*360,360,360)
}
return c.toDataURL()
},process.argv[3])
writeFileSync(root+process.argv[2]+'.png',Buffer.from(url.split(',')[1],'base64'))
}finally{await browser.close();await server.close()}


