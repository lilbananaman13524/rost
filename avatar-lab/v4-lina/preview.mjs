import {build} from 'esbuild';
import {readFileSync as read, writeFileSync as write} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import './verify.mjs';
const source=read('../v4/viewer.html','utf8').split('<script type="module">')[1];
const app=source.slice(0,source.indexOf('window.capture=')).replace("const model=(await new GLTFLoader().loadAsync('./Mika.glb')).scene;",`
const el=id=>document.getElementById(id);
async function load(id){
 const raw=Uint8Array.from(atob(el(id).textContent),c=>c.charCodeAt(0));
 const obj=(await new GLTFLoader().parseAsync(raw.buffer,'')).scene;
 const parts={};
 obj.traverse(o=>{if(o.isMesh)parts[o.userData.slot]=o});
 return {obj,parts};
}
const [lina,mika]=await Promise.all([load('Lina'),load('Mika')]);
const model=lina.obj;
const faceParts=['head','face','iris','eyes','lids','pupil_L','pupil_R','lips','ears'];
const hairParts=['hair','locks'];
const options=[lina,mika].map(({parts})=>Object.fromEntries(Object.entries(parts).map(([id,o])=>[id,{geometry:o.geometry,material:o.material}])));
`)+`
const canvas=gl.domElement;
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
canvas.onpointermove=e=>{if(e.buttons){angle+=e.movementX*.5;draw()}};
function apply(){
 for(const [ids,choice] of [[faceParts,'face'],[hairParts,'hair']]){
  for(const id of ids){
   const part=lina.parts[id],src=options[+el(choice).value][id];
   part.geometry=src.geometry;part.material=src.material;part.boundingSphere=null;
   if(part.morphTargetDictionary)part.morphTargetInfluences[part.morphTargetDictionary.Smile]=+el('smile').checked;
  }
 }
 lina.parts.iris.material.color.set(el('iris').value);
 shades=el('glasses').checked;
 draw();
}
el('controls').oninput=apply;
el('view').onclick=()=>{portrait=!portrait;el('view').textContent=portrait?'В полный рост':'Портрет';draw()};
el('reset').onclick=()=>{HTMLFormElement.prototype.reset.call(el('controls'));portrait=true;angle=0;el('view').textContent='В полный рост';apply()};
apply();el('status').remove();
window.ready=true;
}catch(e){document.getElementById('status').textContent='Ошибка загрузки WebGL • '+e.message;console.error(e)}
`;
const js=(await build({stdin:{contents:app.replace('document.body.appendChild','document.querySelector("main").appendChild'),resolveDir:process.cwd()},bundle:true,minify:true,write:false,format:'esm'})).outputFiles[0].text;
const html=`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Рост • Лина и Мика</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#b1bfcb;color:#172734;font:15px system-ui;display:grid;grid-template-rows:1fr auto;height:100dvh}canvas{grid-row:1;width:100%;height:100%;position:absolute;inset:0;object-fit:contain;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}main{position:relative}form{align-self:end;margin:10px auto 20px;max-width:96%;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:12px 18px;padding:14px 20px;background:#f9faf9;border-radius:22px;box-shadow:0 6px 26px #17354414}select,button,input{font:inherit;color:inherit;cursor:pointer;accent-color:#137479}label{display:flex;align-items:center;gap:6px}select,button{padding:9px 11px;background:#e6edef;border:0;border-radius:12px}#view{background:#14595d;color:white}input[type=color]{border:0;background:none;width:38px;height:34px;padding:0}#status{position:absolute;top:50%;width:100%;text-align:center;z-index:2}@media(max-width:620px){form{font-size:13px;gap:9px;padding:11px 6px;margin-bottom:8px}select,button{padding:8px 6px}}
</style><body><main><div id="status">Загружаем аватар…</div></main>
<form id="controls"><label>Лицо<select id="face"><option value="0">Лина</option><option value="1">Мика</option></select></label>
<label>Причёска<select id="hair"><option value="0">Каре</option><option value="1">Короткая</option></select></label>
<label>Глаза<input type=color id="iris" value="#b26b36"></label><label><input id="glasses" type="checkbox">Очки</label><label><input id="smile" type="checkbox">Улыбка</label><button type="button" id="view">В полный рост</button><button type="button" id="reset">Сброс</button></form>
<script id="Lina" type="application/octet-stream">${read('Lina-v4.glb').toString('base64')}</script>
<script id="Mika" type="application/octet-stream">${read('../v4/Mika-v4.glb').toString('base64')}</script>
<script type="module">${js}</script></body></html>`;
write('Lina-v4.html',html);
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1080,height:800}});
 page.on('pageerror',console.error);
 await page.goto(pathToFileURL(resolve('Lina-v4.html')).href,{timeout:90000});
 await page.waitForFunction(()=>window.ready);
 for(const [face,hair] of [['0','0'],['0','1'],['1','0'],['1','1']]){
  await page.selectOption('#face',face);await page.selectOption('#hair',hair);
  const png=await page.evaluate(()=>document.querySelector('canvas').toDataURL());
  write('combo'+face+hair+'.png',Buffer.from(png.split(',')[1],'base64'));
 }
 await page.click('#reset');await page.check('#smile');await page.check('#glasses');
 await page.click('#view');await page.setViewportSize({width:390,height:844});await page.screenshot({path:'mobile.png'});
 await page.click('#reset');assert.equal(await page.inputValue('#face'),'0');
}finally{await browser.close()}


