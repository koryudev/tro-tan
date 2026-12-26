// Vật liệu dùng chung: ba hướng chiếu, phủ tuyết/cát/tro ở mặt trên, làm mờ vật che người chơi.
import * as THREE from 'three';
const tl = new THREE.TextureLoader(); const cache = new Map<string, THREE.Texture>();
export const pending: Promise<unknown>[] = [];
export function tex(name: string, srgb = true, repeat = true): THREE.Texture { const k = name + srgb; let t = cache.get(k); if (!t) { let done!: () => void; pending.push(new Promise<void>((r) => (done = r))); t = tl.load(name, () => done(), undefined, () => { console.warn('thiếu ảnh', name); done(); }); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; cache.set(k, t); } return t; }
export const G = { uPl: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() }, uTop: { value: new THREE.Color('#9fb4c8') }, uTopK: { value: 0 }, uTime: { value: 0 } };
export const NOISE = /* glsl */ `
float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.3)*.08; }
`;
const OCC = `{ vec3 pc=uPl+vec3(0.,1.1,0.)-uCam; float L=length(pc); vec3 d=pc/L; vec3 q=vWp-uCam; float t=dot(q,d); float w=length(q-d*t); if(t<L-1.2 && t>0.){ float a=smoothstep(1.2,2.9,w+max(0.,1.4-vWp.y)*1.6); float by=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(a<.98 && by>a*.86+.14) discard; } }`;
/** Bổ sung biến thế giới, phủ mặt trên và làm mờ vật che. */
export function patch(m: THREE.MeshStandardMaterial, o: { tri?: { c: THREE.Texture; n: THREE.Texture; s: number }; top?: number; occ?: boolean; glow?: string; tint?: THREE.ColorRepresentation; key?: string } = {}) {
  const tint = { value: new THREE.Color(o.tint ?? '#fff') };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, { uTint: tint }); if (o.tri) Object.assign(s.uniforms, { tC: { value: o.tri.c }, tN: { value: o.tri.n }, tS: { value: o.tri.s } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 wp=vec4(transformed,1.); vec3 wn=objectNormal;
      #ifdef USE_INSTANCING
       wp=instanceMatrix*wp; wn=mat3(instanceMatrix)*wn;
      #endif
      vWp=(modelMatrix*wp).xyz; vWn=normalize(mat3(modelMatrix)*wn); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform vec3 uPl,uCam,uTop,uTint; uniform float uTopK,uTime; ${o.tri ? 'uniform sampler2D tC,tN; uniform float tS; vec4 gN;' : ''}\n${NOISE}`)
      .replace('#include <map_fragment>', (o.occ === false ? '' : OCC) + '\n' + (o.tri ? `
        vec3 bw=pow(abs(vWn),vec3(5.)); bw/=bw.x+bw.y+bw.z; vec3 P=vWp*tS; vec3 cc=texture2D(tC,P.zy).rgb*bw.x+texture2D(tC,P.xz).rgb*bw.y+texture2D(tC,P.xy).rgb*bw.z; gN=texture2D(tN,P.zy)*bw.x+texture2D(tN,P.xz)*bw.y+texture2D(tN,P.xy)*bw.z; float mv=fbm(vWp.xz*.33+vWp.y*.27); diffuseColor.rgb*=cc*(.62+.76*mv);` : '#include <map_fragment>\n') + `
        ${o.key?.startsWith('rk') ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33))),.8)*1.3;' : ''} diffuseColor.rgb*=uTint; float tk=0.; { float up=smoothstep(.45,.85,vWn.y+(fbm(vWp.xz*1.7)-.5)*.7); tk=up*uTopK*${(o.top ?? 1).toFixed(2)}; diffuseColor.rgb=mix(diffuseColor.rgb,uTop*(.8+.4*vn(vWp.xz*6.)),tk); } diffuseColor.rgb*=mix(.6,1.,smoothstep(-.1,1.3,vWp.y));`)
      .replace('#include <roughnessmap_fragment>', o.tri ? 'float roughnessFactor = mix(clamp(gN.b*roughness,.2,1.),.92,tk);' : '#include <roughnessmap_fragment>\nroughnessFactor=mix(max(roughnessFactor,.35),.92,tk);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=.7*(1.-tk);')
      .replace('#include <normal_fragment_maps>', o.tri ? `{ vec2 nx=(gN.xy-.5)*1.5; vec3 T=normalize(cross(vWn,vec3(.01,1.,.02))+1e-4), B=cross(vWn,T); normal=normalize((viewMatrix*vec4(normalize(vWn+T*nx.x+B*nx.y),0.)).xyz); }` : '#include <normal_fragment_maps>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (o.glow ?? ''));
  };
  m.customProgramCacheKey = () => 'p' + (o.tri ? 't' : '') + (o.top ?? 1) + (o.occ ?? true) + (o.glow ?? '') + !!m.map + !!m.normalMap + (o.key ?? '');
  return m;
}
export const tri = (name: string, s = .3, o: Parameters<typeof patch>[1] & { rough?: number; metal?: number; color?: string } = {}) => patch(new THREE.MeshStandardMaterial({ color: o.color ?? '#ffffff', roughness: o.rough ?? 1, metalness: o.metal ?? 0 }), { ...o, tri: { c: tex(`tex/${name}_c.webp`), n: tex(`tex/${name}_n.webp`, false), s } });
