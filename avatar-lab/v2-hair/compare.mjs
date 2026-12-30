import {readFileSync} from "node:fs";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import assert from "node:assert/strict";
async function read(path){
 const b=readFileSync(new URL(path,import.meta.url));
 const gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
 const data={};
 gltf.scene.traverse(o=>{
 if(o.userData.slot==='hair')return;
 if(o.isBone)data[o.name]=o.matrix.toArray();
 if(!o.isMesh)return;
 let root=o;while(root&&!root.userData.slot)root=root.parent;
 if(!root||root.userData.slot==='hair')return;
 const geo=o.geometry;
 (data[root.userData.slot]??=[]).push([o.material.name,o.material.color.toArray(),o.material.roughness,o.material.metalness,geo.index.array,Object.values(geo.attributes).map(a=>a.array),geo.morphAttributes.position?.map(a=>a.array),o.skeleton.boneInverses.map(m=>m.toArray())])
 });
 return data;
}
const a=await read('../v2/Mika.glb'),b=await read('Mika.glb');
for(const k in a){try{assert.deepStrictEqual(a[k],b[k]);console.log(k,'ok')}catch{console.log(k,'diff');process.exitCode=1}}
