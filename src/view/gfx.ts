// Bộ dựng hình: HDR có khử răng cưa, bloom nhiều tầng, chỉnh màu theo khu, sóng méo, hạt phim.
import * as THREE from 'three';

// Sương theo độ cao: dưới mép vực thì dày đặc. Ghi đè chunk để mọi vật liệu dùng chung.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth; varying float vFogY;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogDepth = -mvPosition.z; vFogY = (inverse(viewMatrix)*mvPosition).y;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; varying float vFogDepth; varying float vFogY; uniform float fogDensity;\n#endif';
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float fz = max(0., vFogDepth-15.); float fogF = 1. - exp(-fz*fogDensity); fogF = max(fogF, smoothstep(-.3,-7.5,vFogY)*.93); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(fogF,0.,1.));
#endif`;

export interface Grade { exposure: number; sat: number; con: number; lift: [number, number, number]; gain: [number, number, number]; bloom: number }
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

export class Gfx {
  r: THREE.WebGLRenderer; rt!: THREE.WebGLRenderTarget; mips: THREE.WebGLRenderTarget[] = []; down: THREE.ShaderMaterial; up: THREE.ShaderMaterial; comp: THREE.ShaderMaterial; w = 1; h = 1; scale = 1; waves: { x: number; y: number; t: number; dur: number; s: number; r: number }[] = [];
  hurt = 0; low = 0; dead = 0; grade: Grade; cur: Grade; flash = 0; calls = 0; tris = 0;
  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); this.r.toneMapping = THREE.NoToneMapping; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.info.autoReset = false;
    const M = (fs: string, u: any) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.down = M(`uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 vUv; vec3 s(float x,float y){ return min(texture2D(t,vUv+vec2(x,y)*px).rgb, vec3(5.)); }
      float k(vec3 c){ return first>.5 ? 1./(1.+max(c.r,max(c.g,c.b))) : 1.; }
      void main(){ vec3 a=s(-1.,-1.),b=s(1.,-1.),c=s(-1.,1.),d=s(1.,1.),e=s(-2.,0.),f=s(2.,0.),g=s(0.,-2.),h=s(0.,2.),m=s(0.,0.); float ka=k(a),kb=k(b),kc=k(c),kd=k(d),km=k(m); vec3 o=(a*ka+b*kb+c*kc+d*kd+m*km)/(ka+kb+kc+kd+km)*.7+(e+f+g+h)*.075; if(first>.5){ float l=max(o.r,max(o.g,o.b)); o*=smoothstep(.75,1.9,l); } gl_FragColor=vec4(o,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = M(`uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 vUv; void main(){ vec3 o=texture2D(t,vUv).rgb*.25; o+=(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)*.125; o+=(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb)*.0625; gl_FragColor=vec4(o*k,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }); this.up.blending = THREE.AdditiveBlending;
    this.comp = M(`uniform sampler2D t,b; uniform float time,exposure,sat,con,bloom,hurt,low,dead,flash,asp; uniform vec3 lift,gain; uniform vec4 wv[4]; uniform vec2 px; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      vec3 aces(vec3 x){ const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=A*x; vec3 a=x*(x+.0245786)-.000090537, c=x*(.983729*x+.432951)+.238081; return clamp(B*(a/c),0.,1.); }
      void main(){ vec2 uv=vUv; float ca=0.; for(int i=0;i<4;i++){ vec4 w=wv[i]; if(w.w<=0.) continue; vec2 d=vUv-w.xy; d.x*=asp; float l=length(d), q=(l-w.z)/.06; float a=exp(-q*q)*w.w; uv-=normalize(d+1e-5)*a*vec2(1./asp,1.); ca+=a; }
        vec3 c; vec2 dir=(vUv-.5); float k=ca*.35+hurt*.004; if(k>.0004){ c.r=texture2D(t,uv+dir*k).r; c.g=texture2D(t,uv).g; c.b=texture2D(t,uv-dir*k).b; } else c=texture2D(t,uv).rgb;
        // làm nét nhẹ để thân nhân vật nhỏ vẫn rõ
        vec3 nb=(texture2D(t,uv+vec2(px.x,0.)).rgb+texture2D(t,uv-vec2(px.x,0.)).rgb+texture2D(t,uv+vec2(0.,px.y)).rgb+texture2D(t,uv-vec2(0.,px.y)).rgb)*.25; vec3 hi=c-nb; c=max(c+clamp(hi,-.12,.12)*.55,0.);
        { float m=max(c.r,max(c.g,c.b)); if(m>.8){ float e=m-.8; c*=(.8+e/(1.+e*1.25))/m; } } /* nén phần cháy sáng mà giữ sắc: hiệu ứng chồng nhau vẫn còn màu */ c+=texture2D(b,uv).rgb*bloom; c*=exposure; c+=flash*vec3(1.,.95,.88);
        c=c*gain; float l0=dot(c,vec3(.2126,.7152,.0722)); c+=lift*(1.-smoothstep(0.,.5,l0));
        c=aces(c*1.35); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,sat*(1.-dead*.85)); c=clamp((c-.5)*con+.5,0.,1.); 
        vec2 v=vUv-.5; float vg=dot(v,v); c*=1.-smoothstep(.12,.72,vg)*.72; float hv=smoothstep(.09,.42,vg); c=mix(c,vec3(.16,.015,.02),hv*(hurt*.75+low*.5)); c*=1.-dead*.25;
        c+=(h(vUv*vec2(1920.,1080.)+fract(time)*61.)-.5)*.022; gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, b: { value: null }, time: { value: 0 }, exposure: { value: 1 }, sat: { value: 1 }, con: { value: 1 }, bloom: { value: 1 }, hurt: { value: 0 }, low: { value: 0 }, dead: { value: 0 }, flash: { value: 0 }, asp: { value: 1.7 }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, wv: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, px: { value: new THREE.Vector2() } });
    this.grade = this.cur = { exposure: 1, sat: 1, con: 1, lift: [0, 0, 0], gain: [1, 1, 1], bloom: .9 }; this.cur = { ...this.grade };
  }
  resize(w: number, h: number, scale: number) {
    this.scale = scale; this.r.setPixelRatio(1); const W = Math.max(64, Math.round(w * scale)), H = Math.max(64, Math.round(h * scale)); if (W === this.w && H === this.h) return; this.w = W; this.h = H; this.r.setSize(W, H, false); this.rt?.dispose(); this.mips.forEach((m) => m.dispose()); this.mips = [];
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true }); let a = W >> 1, b = H >> 1; for (let i = 0; i < 6 && a > 8 && b > 8; i++) { this.mips.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false })); a >>= 1; b >>= 1; }
  }
  pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { quad.material = m; this.r.setRenderTarget(to); this.r.render(qs, qc); }
  wave(x: number, y: number, s: number, dur = .45, r = .35) { if (this.waves.length < 4) this.waves.push({ x, y, t: 0, dur, s, r }); }
  render(scene: THREE.Scene, cam: THREE.Camera, dt: number, time: number) {
    const r = this.r; r.info.reset(); r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); this.calls = r.info.render.calls; this.tris = r.info.render.triangles; const ac = r.autoClear; r.autoClear = false;
    let src = this.rt; this.mips.forEach((m, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.down.uniforms.first.value = i ? 0 : 1; this.pass(this.down, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]; this.up.uniforms.t.value = s.texture; this.up.uniforms.px.value.set(1 / s.width, 1 / s.height); this.up.uniforms.k.value = .82; this.pass(this.up, this.mips[i - 1]); }
    const k = 1 - Math.exp(-dt * 2.2), G = this.grade, C = this.cur, L = (a: number, b: number) => a + (b - a) * k; C.exposure = L(C.exposure, G.exposure); C.sat = L(C.sat, G.sat); C.con = L(C.con, G.con); C.bloom = L(C.bloom, G.bloom); for (let i = 0; i < 3; i++) { C.lift[i] = L(C.lift[i], G.lift[i]); C.gain[i] = L(C.gain[i], G.gain[i]); }
    const u = this.comp.uniforms; u.t.value = this.rt.texture; u.b.value = this.mips[0].texture; u.time.value = time; u.exposure.value = C.exposure; u.sat.value = C.sat; u.con.value = C.con; u.bloom.value = C.bloom * .16; u.lift.value.set(...C.lift); u.gain.value.set(...C.gain); u.hurt.value = this.hurt; u.low.value = this.low; u.dead.value = this.dead; u.flash.value = this.flash; u.asp.value = this.w / this.h; u.px.value.set(1 / this.w, 1 / this.h);
    this.hurt *= Math.exp(-dt * 5); this.flash *= Math.exp(-dt * 9); this.waves = this.waves.filter((w) => (w.t += dt) < w.dur); (u.wv.value as THREE.Vector4[]).forEach((v, i) => { const w = this.waves[i]; if (w) { const p = w.t / w.dur; v.set(w.x, w.y, (1 - (1 - p) ** 2) * w.r, w.s * (1 - p)); } else v.set(0, 0, 0, 0); });
    this.pass(this.comp, null); r.autoClear = ac;
  }
}
