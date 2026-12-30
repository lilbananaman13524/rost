import {chromium} from 'playwright-core';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const b=readFileSync('Mika.glb'),j=JSON.parse(b.slice(20,20+b.readUInt32LE(12)))
assert.equal(j.skins.length,1)
for(const i of j.images){
 const {byteOffset}=j.bufferViews[i.bufferView],offset=28+b.readUInt32LE(12)+byteOffset
 console.log(i.name,b.readUInt32BE(offset+16),b.readUInt32BE(offset+20))
}
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true});
 p.on('pageerror',console.error)
 await p.goto(pathToFileURL(resolve('Mika.html')).href,{timeout:90000})
 await p.waitForFunction(()=>window.report||window.failure);
 console.log(await p.evaluate(()=>window.report))
 await p.click('#smile')
 await p.click('#view')
 await p.click('#shades')
 await p.screenshot({path:'phone.png'})
}finally{await browser.close()}

