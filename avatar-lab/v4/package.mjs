import {build} from 'esbuild';
import {readFileSync as read, writeFileSync as write} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const dir=fileURLToPath(new URL('.',import.meta.url));
const [head,body]=read(dir+'viewer.html','utf8').split('<script type="module">');
const app=body.split('</script>')[0]
.replace("loadAsync('./Mika.glb')","parseAsync(Uint8Array.from(atob(document.querySelector('#asset').textContent),c=>c.charCodeAt(0)).buffer,'')")
.replace('gl.domElement.onpointermove',`
const picker=document.querySelector('#iris');
const iris=model.getObjectByName('Mika_iris');
if(!iris||!iris.material.map)throw Error('Iris missing');
picker.value='#'+iris.material.color.getHexString();
const original=picker.value;
picker.oninput=()=>{iris.material.color.set(picker.value);draw()};
const canvas=gl.domElement;
canvas.style.touchAction='none';
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
document.querySelector('#view').onclick=()=>{portrait=!portrait;draw()};
document.querySelector('#shades').onclick=()=>{shades=!shades;draw()};
let smiling=false;document.querySelector('#smile').onclick=()=>{smiling=!smiling;window.inspectMika(false,0,+smiling)};document.querySelector('#home').onclick=()=>{smiling=false;picker.value=original;picker.oninput();window.inspectMika(false);angle=0;portrait=true;shades=false;draw()};
gl.domElement.onpointermove`);
const result=await build({stdin:{contents:app,resolveDir:dir},bundle:true,minify:true,write:false,format:'esm'});
const output=head+`<style>body{display:grid;place-items:center;min-height:100dvh;font:14px system-ui;color:#162436}canvas{height:calc(100dvh - 148px);width:100%;object-fit:contain;cursor:grab}aside{text-align:center;position:fixed;bottom:18px}button{background:#f8f6f1;border:none;color:inherit;padding:9px 9px;font:inherit;border-radius:26px;cursor:pointer}button:hover{background:white}p{font-size:13px;margin:6px}</style>
<body><aside><label>Радужка <input id="iris" type="color"></label><p>Потяни мышью, чтобы повернуть модель</p><button id="view">Портрет / Рост</button> <button id="shades">Очки</button> <button id="smile">Улыбка</button> <button id="home">Сброс</button></aside>
<script id="asset" type="application/octet-stream">${read(dir+'Mika.glb').toString('base64')}</script>
<script type="module">${result.outputFiles[0].text}</script></body></html>`;
write(dir+'Mika.html',output);
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:900,height:900}});
 await p.goto(pathToFileURL(dir+'Mika.html').href,{timeout:90000});
 await p.waitForFunction(()=>window.report||window.failure);
 const stats=await p.evaluate(()=>window.report||window.failure);console.log(stats);
 assert.equal(stats.bones,20);assert.equal(stats.tinted,20);
  assert.equal(await p.locator('#iris').inputValue(),'#b26b36');await p.locator('#iris').evaluate(o=>{o.value='#48abc5';o.dispatchEvent(new Event('input'))})
 const blue=await p.evaluate(()=>window.capture(0,true,false))
 write(dir+'Blue.png',Buffer.from(blue.split(',')[1],'base64'))
 await p.click('#home')
 const previous=await p.locator('canvas').getAttribute('width');
 await p.click('#view');await p.click('#shades');
 assert.notEqual(await p.locator('canvas').getAttribute('width'),previous);
  for(const [name,a,face,wire,blink] of [['Web',19,true,false,0],['Wire',19,true,true,0],['Blink',0,true,false,1],['Back',158,false,false,0],['WebFull',-24,false,false,0]]){
  const uri=await p.evaluate(([a,f,w,b])=>{window.inspectMika(w,b,b);return window.capture(a,f,false)},[a,face,wire,blink]);
  write(dir+name+'.png',Buffer.from(uri.split(',')[1],'base64'))
 }
 await p.click('#home');assert.equal(await p.locator('canvas').getAttribute('width'),previous);
}finally{await browser.close()}





