import {chromium} from 'playwright-core';
import {readFileSync as read, writeFileSync as write} from 'node:fs';
const root='avatar-lab/v11/';
const b=await chromium.launch({channel:'chrome'}),p=await b.newPage();
const imgs=['before','final'].map(k=>Array.from({length:7},(_,i)=>'data:image/png;base64,'+read(root+k+i+'.png').toString('base64')));
const url=await p.evaluate(async imgs=>{
const c=document.createElement('canvas'),g=c.getContext('2d');c.width=1520;c.height=1460;
g.fillStyle='#f6f7f2';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';
for(const [j,row] of imgs.entries()){
 const x=24+j*752;
 g.fillStyle='#15483c';g.font='600 32px system-ui';g.fillText(j?'После  ·  v11':'До  ·  v10',x,48);
 for(const [i,u] of row.entries()){
 const im=new Image();im.src=u;await im.decode();
 if(i<2)g.drawImage(im,207,74,388,494,x+i*364,75,356,454);
 if(i===2||i===3)g.drawImage(im,207,74,388,494,x+(i-2)*364,540,356,454);
 if(i===4||i===5)g.drawImage(im,207,74,388,494,x+(i-4)*241,1006,232,296);
 if(i===6)g.drawImage(im,215,28,372,514,x+490,1006,214,296);
 if([0,2,3,4,5].includes(i))g.drawImage(im,201,74,400,400,x+([0,2,3,4,5].indexOf(i))*92,1340,72,72);
 }g.font='500 22px system-ui';g.fillText('72 × 72 px',x+475,1386)
}return c.toDataURL()
},imgs);write(root+'Render-v11.png',Buffer.from(url.split(',')[1],'base64'));await b.close()

