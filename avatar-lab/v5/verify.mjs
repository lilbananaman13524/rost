import {readFileSync as read} from "node:fs"
import assert from "node:assert/strict"
function check(file){
 const raw=read(file),end=20+raw.readUInt32LE(12),j=JSON.parse(raw.subarray(20,end)),bin=raw.subarray(end+8)
 const bytes=id=>{const v=j.bufferViews[id];return bin.subarray(v.byteOffset,v.byteOffset+v.byteLength)}
 const nodes=j.nodes.filter(n=>n.mesh!==undefined)
 assert.equal(j.skins.length,1)
 const rig=j.skins[0]
 const data={bones:rig.joints.map(i=>j.nodes[i].name),bind:bytes(j.accessors[rig.inverseBindMatrices].bufferView).toString('hex'),parts:nodes.map(n=>{
 const m=j.meshes[n.mesh],p=m.primitives[0];assert.equal(n.skin,0)
 return [n.extras.slot,j.accessors[p.indices].count/3,m.extras?.targetNames,p.material]
 }),mats:j.materials.map(m=>[m.name,m.pbrMetallicRoughness.roughnessFactor]),maps:j.images.map(i=>[i.name,bytes(i.bufferView).readUInt32BE(16),bytes(i.bufferView).readUInt32BE(20)])}
 console.log(file,raw.length,data.parts.reduce((n,r)=>n+r[1],0),data.parts.length,data.bones.length,data.mats.length,data.maps)
 return data
}
assert.deepEqual(check('Lina-v5.glb'),check('../v4/Mika-v4.glb'))


