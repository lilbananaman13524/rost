import * as T from "three";

// Portrait preview and thumbnail generator use the same light rig.
export function studio(renderer: T.WebGLRenderer, scene: T.Scene) {
  renderer.toneMapping = T.LinearToneMapping;
  renderer.toneMappingExposure = 1.04;
  scene.add(new T.HemisphereLight(0xfffaff, 0xffe6dc, 1.31));
  for (const [x, y, z, c, p] of [
    [-2.4, 4.0, 4.6, 0xfff8f2, 2.52],
    [2.8, 2.1, 2.8, 0xe6f1ff, 0.94],
    [2.1, 4.0, -2.4, 0xffeedf, 1.68],
  ]) {
    const l = new T.DirectionalLight(c, p);
    l.position.set(x, y, z);
    l.target.position.y = 1.55;
    scene.add(l, l.target);
  }
}
export function surface(slot: string, m: T.MeshStandardMaterial) {
  m.customProgramCacheKey = () => (slot === "skin" ? "neck" : "soft");
  if (["skin", "head", "arms", "lids", "ears"].includes(slot))
    m.roughness = 0.74;
  if (slot === "locks") m.roughness = 0.55;
  if (["tee", "jeans", "sleeves", "vest", "quilt"].includes(slot))
    m.roughness = 0.93;
  if (slot === "lips") m.roughness = 0.57;
  if (["eyes", "iris", "pupil_L", "pupil_R"].includes(slot)) m.roughness = 0.2;
  m.onBeforeCompile = (s) => {
    // Keep the shadows open and roll highlights off smoothly in the studio.
    s.fragmentShader = s.fragmentShader.replace(
      "#include <tonemapping_fragment>",
      `
 #ifdef TONE_MAPPING
 vec3 rgb=pow(max(gl_FragColor.rgb*toneMappingExposure,vec3(0.)),vec3(.915));
 vec3 over=max(rgb-.62,vec3(0.));
 gl_FragColor.rgb=min(rgb,vec3(.62))+over/(1.+over/.38);
 #endif`,
    );
    if (slot === "skin") {
      // Rest-space distance keeps the contact gradient attached through posing.
      s.vertexShader =
        "varying float neckOcclusion;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
 neckOcclusion=smoothstep(1.485,1.61,position.y)*smoothstep(-.10,.055,position.z);`,
        );
      s.fragmentShader =
        "varying float neckOcclusion;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.49,.46),neckOcclusion);`,
        );
    }
  };
}
