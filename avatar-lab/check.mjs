import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
const data=readFileSync(new URL("./Rost01.glb",import.meta.url));
const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),"");
let draws=0, triangles=0, bones=new Set(),morphs=new Set(),slots=new Set();
scene.traverse(o=>{
 if(o.userData.slot) slots.add(o.userData.slot);
 if(!o.isMesh)return;
 assert(o.isSkinnedMesh);
 draws++;triangles+=o.geometry.index.count/3;
 for(const bone of o.skeleton.bones)bones.add(bone.name);
 for(const name of Object.keys(o.morphTargetDictionary||{}))morphs.add(name);
 const {skinWeight:w,skinIndex:i,position:p}=o.geometry.attributes;
 for(let a=0;a<p.count;a++){
  let sum=0;
  for(let k=0;k<4;k++){
   sum+=w.getComponent(a,k);
   assert(i.getComponent(a,k)<o.skeleton.bones.length);
  }
  assert(Math.abs(sum-1)<.0001);
 }
 for(const v of p.array)assert(Number.isFinite(v));
});
console.log({draws,triangles,bones,morphs,slots,bytes:data.length});
assert.equal(bones.size,17);assert.equal(morphs.size,4);assert.equal(slots.size,6);
scene.traverse(o=>{
 if(!o.morphTargetInfluences)return;
 assert(o.morphTargetInfluences.every(x=>x===0));
 for(const attr of o.geometry.morphAttributes.position){
  for(const delta of attr.array)assert(Math.abs(delta)<.03);
 }
});
