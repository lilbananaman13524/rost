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
const [lina,mika,bob]=await Promise.all([load('Lina'),load('Mika'),load('Bob')]);
const model=lina.obj;
const faceParts=['head','face','iris','eyes','lids','pupil_L','pupil_R','lips','ears'];
const hairParts=['hair','locks'];
const bodyParts=Object.keys(lina.parts).filter(k=>!faceParts.includes(k)&&!hairParts.includes(k));const options=[lina,mika,bob].map(({parts})=>Object.fromEntries(Object.entries(parts).map(([id,o])=>[id,{geometry:o.geometry,material:o.material}])));
`)+`
const canvas=gl.domElement;portrait=false;angle=12;
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
canvas.onpointermove=e=>{if(e.buttons){angle+=e.movementX*.5;draw()}};
function apply(){
 const sex=+document.querySelector('input[name=sex]:checked').value;
 const choiceFor=id=>id==='sex'||el(id).value==='auto'?sex:+el(id).value;
 for(const [ids,choice] of [[bodyParts,'sex'],[faceParts,'face'],[hairParts,'hair']]){
  for(const id of ids){
   const part=lina.parts[id],src=options[choiceFor(choice)][id];
   part.geometry=src.geometry;part.material=src.material;part.boundingSphere=null;
   if(part.morphTargetDictionary)part.morphTargetInfluences[part.morphTargetDictionary.Smile]=+el('smile').checked;
  }
 }
 lina.parts.iris.material.color.set(el('iris').value);
 shades=el('glasses').checked;
 draw();
}
el('controls').oninput=apply;window.onresize=draw;
el('view').onclick=()=>{portrait=!portrait;el('view').textContent=portrait?'В полный рост':'Портрет';draw()};
el('reset').onclick=()=>{HTMLFormElement.prototype.reset.call(el('controls'));portrait=false;angle=12;el('view').textContent='Портрет';apply()};
apply();el('status').remove();
window.ready=true;
}catch(e){document.getElementById('status').textContent='Ошибка загрузки WebGL • '+e.message;console.error(e)}
`;
const js=(await build({stdin:{contents:app.replace('document.body.appendChild','document.querySelector("main").appendChild').replace('portrait?.833:2.49','portrait?.913:2.53').replace('portrait?1.902','portrait?1.864'),resolveDir:process.cwd()},bundle:true,minify:true,write:false,format:'esm'})).outputFiles[0].text;
const html=`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Рост • Лина и Мика</title>
<style>
*{box-sizing:border-box}body{margin:0;display:grid;grid-template-columns:1fr 335px;height:100dvh;background:#b1bfcb;color:#192f3c;font:15px system-ui}main{position:relative;min-width:0}canvas{height:100%;width:100%;position:absolute;inset:0;object-fit:contain;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}
form{display:flex;flex-direction:column;justify-content:safe center;gap:22px;background:#fafbf9;padding:30px;overflow:auto}h1{font-size:26px;margin:0;letter-spacing:-.7px}fieldset{border:0;padding:0;margin:0;display:flex;gap:5px;background:#e6edef;border-radius:13px}legend{float:left;position:absolute;clip-path:inset(100%)}fieldset label{flex:1;cursor:pointer;position:relative}fieldset input{position:absolute;opacity:0}fieldset span{display:block;text-align:center;padding:12px;border-radius:12px}fieldset input:checked+span,#view{background:#116766;color:white}fieldset input:focus-visible+span{outline:2px solid #142b39}button,select,input{font:inherit;color:inherit;cursor:pointer;accent-color:#116766}select,button{padding:11px 12px;border:0;border-radius:12px;background:#e6edef}select{width:100%;margin-top:7px}.row{display:flex;align-items:center;justify-content:space-between;gap:8px}.row label{display:flex;align-items:center;gap:4px}input[type=color]{width:46px;height:34px;background:none;border:none;padding:0}button{flex:1}#status{position:absolute;top:50%;width:100%;text-align:center;z-index:2}#rotate{position:absolute;top:18px;left:22px;color:#294253;font-size:13px;pointer-events:none;z-index:1}
@media(max-width:740px){body{grid-template-columns:1fr;grid-template-rows:1fr auto}form{padding:16px;display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:14px;border-radius:23px 23px 0 0;max-height:52dvh}h1,#rotate{display:none}.row,fieldset{grid-column:1/-1}fieldset span,button,select{padding:9px}}
</style><body><main><div id="status">Загружаем аватар…</div><div id="rotate">Потяни, чтобы повернуть</div></main>
<form id="controls">
<h1>Мой аватар</h1>
<fieldset aria-label="Пол"><legend>Пол</legend><label><input type="radio" name="sex" id="female" value="0" checked><span>Женский</span></label><label><input type="radio" name="sex" id="male" value="1"><span>Мужской</span></label></fieldset>
<label>Лицо<select id="face"><option value="auto">По умолчанию</option><option value="0">Лина</option><option value="1">Мика</option></select></label>
<label>Причёска<select id="hair"><option value="auto">По умолчанию</option><option value="0">Длинные волны</option><option value="1">Короткая</option><option value="2">Каре</option></select></label>
<div class="row"><label>Глаза<input type=color id="iris" value="#b26b36"></label><label><input id="glasses" type="checkbox">Очки</label><label><input id="smile" type="checkbox">Улыбка</label></div>
<div class="row"><button type="button" id="view">Портрет</button><button type="button" id="reset">Сброс</button></div></form>
<script id="Lina" type="application/octet-stream">${read('Lina-v5.glb').toString('base64')}</script>
<script id="Bob" type="application/octet-stream">${read('../v4-lina/Lina-v4.glb').toString('base64')}</script>
<script id="Mika" type="application/octet-stream">${read('../v4/Mika-v4.glb').toString('base64')}</script>
<script type="module">${js}</script></body></html>`;
write('Avatar-v5.html',html);
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1080,height:800}});
 page.on('pageerror',console.error);
 await page.goto(pathToFileURL(resolve('Avatar-v5.html')).href,{timeout:90000});
 await page.waitForFunction(()=>window.ready);
 const snap=async name=>write(name+'.png',Buffer.from((await page.evaluate(()=>document.querySelector('canvas').toDataURL())).split(',')[1],'base64'));
 await page.screenshot({path:'desktop.png'});
 await snap('female');
 await page.click('label:has(#male) span');await snap('male');
 const seen=new Set()
 for(const sex of ['female','male']){
  await page.click('label:has(#'+sex+') span')
  for(const face of ['0','1'])for(const hair of ['0','1','2']){
   await page.selectOption('#face',face);await page.selectOption('#hair',hair);
   let name=sex+face+hair;await snap(name);seen.add(read(name+'.png').toString('base64'))
  }
 }
 assert.equal(seen.size,12)
 await page.click('label:has(#female) span')
 assert.equal(await page.inputValue('#hair'),'2')
 assert.equal(await page.inputValue('#face'),'1')
 await page.click('#reset');await page.check('#smile');await page.check('#glasses');
 await page.click('#view');await page.setViewportSize({width:390,height:844});await page.screenshot({path:'mobile.png'});
 await page.click('#reset');assert.equal(await page.inputValue('#face'),'auto');
 assert.ok(await page.isChecked('#female'))
 console.log('12 combinations, reset, overrides, controls OK')
}finally{await browser.close()}
