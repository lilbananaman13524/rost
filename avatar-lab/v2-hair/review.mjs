import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('.',import.meta.url));
const server=await createServer({root,configFile:false,server:{host:'127.0.0.1',port:4316,hmr:false,fs:{allow:[fileURLToPath(new URL('../../node_modules',import.meta.url)),root]}}});
await server.listen();
let browser;
try {
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:720,height:920}});
 p.on('console',m=>{if(m.type()!=='debug')console.log(m.text())});
 p.on('pageerror',console.error);
 await p.goto(server.resolvedUrls.local[0]+'viewer.html');
 await p.waitForFunction(()=>window.report||window.failure,null,{timeout:60000});
 const stats=await p.evaluate(()=>window.report||window.failure);
 console.log(stats);
 assert.equal(stats.bones,17);assert.equal(stats.morphs,3);
 for(const [name,angle,portrait,shades] of [['web',-31,false,true],['web-face',23,true,false],['web-profile',90,false,true]]){
  const png=await p.evaluate(args=>window.capture(...args),[angle,portrait,shades]);
  writeFileSync(root+name+'.png',Buffer.from(png.split(',')[1],'base64'));
 }
}finally{await browser?.close();await server.close()}
