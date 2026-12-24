// Loads the painted pieces (made by eszkoz/modellek.py) and gives them one shared painted-wood look.
import * as THREE from "three";

/** Brush strokes and wood grain, drawn once: r = light and dark, g = height for the bump. */
export function grain(size = 512) {
  const d = new Uint8Array(size * size * 4), h = new Float32Array(size * size); let q = 9;
  const rnd = () => { q = (q + 0x6d2b79f5) | 0; let t = Math.imul(q ^ (q >>> 15), 1 | q); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // noise stretched along v; both directions wrap
  for (const [fx, fy, a] of [[6, 2, 0.5], [16, 3, 0.7], [40, 4, 0.9], [90, 6, 0.8], [170, 9, 0.5]]) {
    const g = Float32Array.from({ length: fx * fy }, rnd), s = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const wob = Math.sin((y / size) * 6.2832 + a * 9) * 0.012 + Math.sin((y / size) * 12.566 + a * 5) * 0.005;
      const X = (((x / size + wob) % 1) + 1) % 1 * fx, Y = (y / size) * fy, i = X | 0, j = Y | 0, u = s(X - i), v = s(Y - j), n = (p, r) => g[(r % fy) * fx + (p % fx)];
      h[y * size + x] += a * ((n(i, j) * (1 - u) + n(i + 1, j) * u) * (1 - v) + (n(i, j + 1) * (1 - u) + n(i + 1, j + 1) * u) * v - 0.5);
    }
  }
  for (let i = 0; i < h.length; i++) { const v = Math.max(0, Math.min(255, 127.5 + h[i] * 120)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

/** Painted wood. flat = world-space strokes for the ground; strength of strokes and bump can be set. */
export function paint(tex, { color = 0xffffff, flat = 0, stroke = 0.2, bump = 0.5, rough = 0.62, vertex = true, extra } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, vertexColors: false }); if (vertex) m.defines.FESTETT = 1;
  m.onBeforeCompile = (s) => {
    // centroid: at the edge of a thin face the light is taken from inside the face, else narrow rims blink when the camera moves
    const inner = (n) => THREE.ShaderChunk[n].replace("varying vec3 vNormal;", "centroid varying vec3 vNormal;"); s.vertexShader = s.vertexShader.replace("#include <normal_pars_vertex>", inner("normal_pars_vertex")); s.fragmentShader = s.fragmentShader.replace("#include <normal_pars_fragment>", inner("normal_pars_fragment"));
    s.uniforms.uGrain = { value: tex }; s.uniforms.uK = { value: new THREE.Vector4(stroke, bump, flat, 0) }; Object.assign(s.uniforms, extra?.uniforms); m.userData.uK = s.uniforms.uK.value;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vG; centroid varying vec3 vC; varying vec3 vWp; uniform vec4 uK;\n#ifdef FESTETT\nattribute vec4 festek;\n#endif\n" + (extra?.vhead || ""))
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (extra?.vmain || "") + "\nvC=vec3(1.);\n#ifdef FESTETT\nvC=festek.rgb*festek.rgb;\n#endif\nvec4 wp0=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp0=instanceMatrix*wp0;\n#endif\nvWp=(modelMatrix*wp0).xyz; vG=uK.z>0.?vec2(vWp.z*.95+vWp.x*.3,vWp.x*.95-vWp.z*.3)*uK.z:uv;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec2 vG; centroid varying vec3 vC; varying vec3 vWp; uniform sampler2D uGrain; uniform vec4 uK; ${extra?.head || ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\ndiffuseColor.rgb*=vC; float gr=texture2D(uGrain,vG).r-.5, gr2=texture2D(uGrain,vG*.31+.37).r-.5; diffuseColor.rgb*=1.+uK.x*(gr*1.2+gr2*.8); ${extra?.color || ""} { float lu=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=max(vec3(0.),mix(vec3(lu),diffuseColor.rgb,1.1)); }`)
      .replace("#include <normal_fragment_maps>", `{ vec2 fw=fwidth(vG); float hh=texture2D(uGrain,vG).r*uK.y*.02*(1.-smoothstep(.004,.016,max(fw.x,fw.y))); vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1); vec3 gg=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2); gg*=min(1.,.35*abs(dt)/max(length(gg),1e-9)); if(abs(dt)>1e-20) normal=normalize(abs(dt)*normal-gg); } ${extra?.normal || ""}`);
  };
  m.customProgramCacheKey = () => JSON.stringify([vertex, extra?.color, extra?.head, extra?.normal, extra?.vhead, extra?.vmain]);
  return m;
}

export async function loadPieces(url) {
  const buf = await (await fetch(url)).arrayBuffer(), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, out = {};
  for (const [name, m] of Object.entries(head)) out[name] = m.reszek.map((p) => {
    let at = base + p.at; const g = new THREE.BufferGeometry(), take = (T, k, len) => { const a = new T(buf, at, len); at += a.byteLength; return a; };
    g.setAttribute("uv", new THREE.BufferAttribute(take(Float32Array, 2, p.v * 2), 2));
    const pos = take(Int16Array, 4, p.v * 4), P = new Float32Array(p.v * 3); for (let i = 0; i < p.v; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = (pos[i * 4 + k] / 32767) * m.meret;
    g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(take(Int8Array, 4, p.v * 4), 4, true)); g.setAttribute("festek", new THREE.BufferAttribute(take(Uint8Array, 4, p.v * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(take(p.nagy ? Uint32Array : Uint16Array, 1, p.i), 1)); g.computeBoundingSphere(); return { nation: !!p.nemzet, g };
  });
  return out;
}
