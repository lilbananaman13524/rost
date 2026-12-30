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
const canvas=gl.domElement;
canvas.style.touchAction='none';
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
document.querySelector('#view').onclick=()=>{portrait=!portrait;draw()};
document.querySelector('#shades').onclick=()=>{shades=!shades;draw()};
document.querySelector('#home').onclick=()=>{angle=-31;portrait=false;shades=true;draw()};
gl.domElement.onpointermove`);
const result=await build({stdin:{contents:app,resolveDir:dir},bundle:true,minify:true,write:false,format:'esm'});
const output=head+`<style>body{display:grid;place-items:center;min-height:100dvh;font:15px system-ui;color:#162436}canvas{height:calc(100dvh - 100px);width:auto;cursor:grab}aside{text-align:center;position:fixed;bottom:18px}button{background:#f8f6f1;border:none;color:inherit;padding:12px 18px;font:inherit;border-radius:26px;cursor:pointer}button:hover{background:white}p{font-size:13px;margin:6px}</style>
<body><aside><p>Потяни мышью, чтобы повернуть модель</p><button id="view">Портрет / Рост</button> <button id="shades">Очки</button> <button id="home">Сброс</button></aside>
<script id="asset" type="application/octet-stream">${read(dir+'Mika.glb').toString('base64')}</script>
<script type="module">${result.outputFiles[0].text}</script></body></html>`;
write(dir+'Mika.html',output);
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage({viewport:{width:900,height:900}});
 await p.goto(pathToFileURL(dir+'Mika.html').href);
 await p.waitForFunction(()=>window.report||window.failure);
 const stats=await p.evaluate(()=>window.report||window.failure);console.log(stats);
 assert.equal(stats.bones,17);assert.equal(stats.tinted,4);
 const previous=await p.locator('canvas').getAttribute('width');
 await p.click('#view');await p.click('#shades');
 assert.notEqual(await p.locator('canvas').getAttribute('width'),previous);
 await p.click('#home');assert.equal(await p.locator('canvas').getAttribute('width'),previous);
}finally{await browser.close()}

