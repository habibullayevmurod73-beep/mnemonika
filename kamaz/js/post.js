/* Yakuniy tasvir (kompyuter uchun): HDR sahna → burchak-kovak soyasi (SSAO) → yorug'lik taralishi (bloom) → kino rangi */
import { THREE, Q, QUALITY, renderer, scene, camera, isTouch } from './core.js';
import { SET } from './settings.js';
import { STY } from './style.js';
import { uRain } from './tex.js';

const can = !isTouch && (QUALITY === 'high' || QUALITY === 'ultra'), aoOn = () => QUALITY === 'ultra' && SET.ao;
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
let R = null, W = 0, H = 0, M = null;
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
function mats() {
  const S = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o });
  const V = v => ({ value: v });
  return {
    ao: S(`varying vec2 vUv; uniform highp sampler2D tD; uniform mat4 iP,P; uniform vec2 px; uniform float far;
      vec3 vp(vec2 u){ u=(floor(clamp(u,0.,.9999)/px)+.5)*px; float z=texture2D(tD,u).r; vec4 p=iP*vec4(vec3(u,z)*2.-1.,1.); return p.xyz/p.w; }
      float h(vec2 p){ vec2 q=floor(mod(p,4.)); return fract((q.x*5.+q.y*7.+q.x*q.y*3.)/16.+q.y*.25); }
      void main(){ vec2 U0=(floor(gl_FragCoord.xy)*2.+.5)*px; vec3 p=vp(U0); float D=-p.z; if(D>140.){ gl_FragColor=vec4(1.,D,0.,1.); return; }
        vec3 a=vp(U0+vec2(px.x,0.))-p, b=p-vp(U0-vec2(px.x,0.)), c=vp(U0+vec2(0.,px.y))-p, d=p-vp(U0-vec2(0.,px.y)); vec3 dx=abs(a.z)<abs(b.z)?a:b, dy=abs(c.z)<abs(d.z)?c:d; vec3 n=normalize(cross(dx,dy));
        float r=clamp(.9+D*.012,.35,2.2), sr=min(r*P[1][1]*.5/D,.16), o=0., an=h(gl_FragCoord.xy)*6.2832; float asp=px.x/px.y;
        for(int i=0;i<14;i++){ float f=(float(i)+.5)/14., t=an+float(i)*2.39996; vec2 u=U0+vec2(cos(t)*asp,sin(t))*sr*sqrt(f); vec3 v=vp(u)-p; float l=length(v)+1e-4; float k=max(0.,dot(v,n)/l-.06-.002*D); o+=k*(1.-smoothstep(r*.6,r*1.5,l)); }
        float q=clamp(1.-o/14.*2.3,0.,1.); gl_FragColor=vec4(mix(q,1.,smoothstep(70.,140.,D)),D,0.,1.); }`, { tD: V(null), iP: V(new THREE.Matrix4()), P: V(new THREE.Matrix4()), px: V(new THREE.Vector2()), far: V(1) }),
    blur: S(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 px; void main(){ vec2 c=texture2D(tA,vUv).rg; float s=0.,w=0.; for(int j=-2;j<2;j++) for(int i=-2;i<2;i++){ vec2 q=texture2D(tA,vUv+(vec2(float(i),float(j))+.5)*px).rg; float k=exp(-abs(q.g-c.g)*6./(1.+c.g*.08)); s+=q.r*k; w+=k; } gl_FragColor=vec4(s/max(w,1e-3),c.g,0.,1.); }`, { tA: V(null), px: V(new THREE.Vector2()) }),
    down: S(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 px; uniform float th; vec3 g(vec2 o){ return min(texture2D(tA,vUv+o*px).rgb,vec3(24.)); } void main(){ vec3 c=(g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.25; if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(th,th*2.4,l); } gl_FragColor=vec4(c,1.); }`, { tA: V(null), px: V(new THREE.Vector2()), th: V(0) }),
    up: S(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float w=(2.-abs(float(i)))*(2.-abs(float(j)))/16.; c+=texture2D(tA,vUv+vec2(float(i),float(j))*px*1.2).rgb*w; } gl_FragColor=vec4(c*.8,1.); }`, { tA: V(null), px: V(new THREE.Vector2()) }, { blending: THREE.AdditiveBlending, transparent: true }),
    // Ekrandagi aks: alfa kanali past joylar (ko'lmak, suv, ho'l yer) — nurni chuqurlik bo'yicha izlaydi. Topilmasa osmon aksi (muhit xaritasi) qoladi
    ssr: S(`varying vec2 vUv; uniform sampler2D tC; uniform highp sampler2D tD; uniform mat4 iP,P,V,iV; uniform float tm,wet;
      vec3 vp(vec2 u){ vec4 p=iP*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.); return p.xyz/p.w; }
      float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
      void main(){ gl_FragColor=vec4(0.); float m=1.-texture2D(tC,vUv).a; if(m<.03||texture2D(tD,vUv).r>=1.) return; vec3 p=vp(vUv), w=(iV*vec4(p,1.)).xyz, d=normalize(p); if(-p.z>460.||dot(d,normalize((V*vec4(0.,1.,0.,0.)).xyz))<-.75) return;
        vec2 q=w.xz*2.6+vec2(tm*.5,-tm*.35); float s=.012+.03*wet; vec3 n=normalize((V*vec4((ns(q)-.5)*s,1.,(ns(q+17.3)-.5)*s,0.)).xyz); float c=max(0.,-dot(d,n)); vec3 r=reflect(d,n); if(r.z>.75) return;
        float F=.03+.97*pow(1.-c,4.), t=.12+.05*hs(gl_FragCoord.xy), dt=.16+.006*-p.z; vec3 h; bool hit=false; float t0=0.;
        for(int i=0;i<30;i++){ t0=t; t+=dt; dt*=1.2; h=p+r*t; if(h.z>-.1) break; vec4 k=P*vec4(h,1.); vec2 u=k.xy/k.w*.5+.5; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) break; float e=vp(u).z-h.z; if(e>.02&&e<dt*2.2+.25){ hit=true; break; } }
        if(!hit) return; float a=t0,b=t; vec2 u; for(int i=0;i<6;i++){ float o=(a+b)*.5; h=p+r*o; vec4 k=P*vec4(h,1.); u=k.xy/k.w*.5+.5; if(vp(u).z>h.z) b=o; else a=o; }
        vec2 ed=smoothstep(vec2(0.),vec2(.09),u)*smoothstep(vec2(0.),vec2(.09),1.-u); gl_FragColor=vec4(min(texture2D(tC,u).rgb,vec3(6.)),F*ed.x*ed.y*(1.-smoothstep(300.,460.,-p.z))); }`, { tC: V(null), tD: V(null), iP: V(new THREE.Matrix4()), P: V(new THREE.Matrix4()), V: V(new THREE.Matrix4()), iV: V(new THREE.Matrix4()), tm: V(0), wet: V(0) }),
    out: S(`varying vec2 vUv; uniform sampler2D tC,tA,tB,tR; uniform float ao,bl,vig,rf,rk; uniform vec2 dp;
      #include <tonemapping_pars_fragment>
      vec4 tk(vec2 o){ vec4 c=texture2D(tC,vUv+o); c.rgb=min(c.rgb,vec3(60.)); return c/(1.+max(c.r,max(c.g,c.b))); }
      void main(){ vec4 c4; if(dp.x>0.){ c4=(tk(dp*vec2(-1.,-1.))+tk(dp*vec2(1.,-1.))+tk(dp*vec2(-1.,1.))+tk(dp))*.25; c4/=max(1.-max(c4.r,max(c4.g,c4.b)),.012); c4.a=texture2D(tC,vUv).a; } else c4=texture2D(tC,vUv); vec3 c=c4.rgb; if(rf>.5){ vec4 r=texture2D(tR,vUv); if(r.a>.002) c=mix(c,r.rgb,min(r.a*(1.-c4.a)*rk,.95)); } if(ao>.5){ float a=texture2D(tA,vUv).r, l=dot(c,vec3(.3,.6,.1)); a=mix(a,1.,smoothstep(.5,2.2,l)*.55); c*=mix(vec3(a),vec3(1.),0.06); } c+=texture2D(tB,vUv).rgb*bl;
        gl_FragColor=sRGBTransferOETF(vec4(ACESFilmicToneMapping(c),1.));
        vec3 g=gl_FragColor.rgb; float L=dot(g,vec3(.299,.587,.114)); g=mix(vec3(L),g,1.1); g=mix(g,g*g*(3.-2.*g),.12); g+=vec3(-.008,0.,.012)*(1.-L)+vec3(.012,.004,-.01)*L; vec2 q=vUv-.5; g*=1.-dot(q,q)*vig; gl_FragColor.rgb=clamp(g,0.,1.); }`, { tC: V(null), tA: V(null), tB: V(null), tR: V(null), rf: V(0), rk: V(STY ? 0.42 : 1.15), ao: V(1), bl: V(0.35), vig: V(0.2), dp: V(new THREE.Vector2()), toneMappingExposure: V(1) }),
    // Yakuniy o'tkirlash: qirra va mayda naqsh aniq chiqadi, oq-qora hoshiya hosil bo'lmaydi (kontrastga moslashadi)
    sharp: S(`varying vec2 vUv; uniform sampler2D tC; uniform vec2 px; uniform float k; void main(){ vec3 e=texture2D(tC,vUv).rgb, b=texture2D(tC,vUv-vec2(0.,px.y)).rgb, d=texture2D(tC,vUv-vec2(px.x,0.)).rgb, f=texture2D(tC,vUv+vec2(px.x,0.)).rgb, h=texture2D(tC,vUv+vec2(0.,px.y)).rgb;
      vec3 mn=min(e,min(min(b,d),min(f,h))), mx=max(e,max(max(b,d),max(f,h))); vec3 a=sqrt(clamp(min(mn,1.-mx)/max(mx,vec3(1e-3)),0.,1.)), w=-a*k; vec3 g=clamp((e+(b+d+f+h)*w)/(1.+4.*w),0.,1.); g+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(g,1.); }`, { tC: V(null), px: V(new THREE.Vector2()), k: V(0.16) })
  };
}
function build(w, h, cw, ch) {
  if (R) { R.o.dispose(); R.s.dispose(); R.s.depthTexture.dispose(); R.a.dispose(); R.b.dispose(); R.r.dispose(); for (const m of R.m) m.dispose(); } W = w; H = h; M = M || mats();
  const dt = new THREE.DepthTexture(w, h, THREE.FloatType); R = { s: rt(w, h, { depthBuffer: true, samples: w * h > 5.5e6 ? 2 : 4, depthTexture: dt }), o: rt(cw, ch, { type: THREE.UnsignedByteType }), a: rt(w / 2, h / 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), b: rt(w / 2, h / 2), r: rt(w / 2, h / 2), m: [] }; for (let i = 1; i < 6; i++) R.m.push(rt(w / 2 ** i, h / 2 ** i));
}
function pass(m, target, clear = true) { quad.material = m; renderer.setRenderTarget(target); const ac = renderer.autoClear; renderer.autoClear = clear; renderer.render(qs, qc); renderer.autoClear = ac; }
const _s = new THREE.Vector2();
export const Post = {
  can, ssr: true, wet: 0, scale: 1, lite: false, get target() { this.fit(); return R.s; }, get size() { return [W, H]; },
  get on() { return can; },
  fit() { renderer.getDrawingBufferSize(_s); const w = Math.round(_s.x * this.scale), h = Math.round(_s.y * this.scale); if (w !== W || h !== H || R.o.width !== _s.x || R.o.height !== _s.y) build(w, h, _s.x, _s.y); },
  render() {
    if (!this.on) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    this.fit(); const sa = renderer.shadowMap.autoUpdate;
    if (this.lite) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = (this.odd = !this.odd); }   // yengil rejim: soya har ikkinchi kadrda
    renderer.setRenderTarget(R.s); renderer.render(scene, camera); renderer.shadowMap.autoUpdate = false; const ao = aoOn() && !this.lite;
    if (ao) { const u = M.ao.uniforms; u.tD.value = R.s.depthTexture; u.iP.value.copy(camera.projectionMatrixInverse); u.P.value.copy(camera.projectionMatrix); u.px.value.set(1 / W, 1 / H); pass(M.ao, R.a); M.blur.uniforms.tA.value = R.a.texture; M.blur.uniforms.px.value.set(2 / W, 2 / H); pass(M.blur, R.b); }
    const rf = this.ssr && QUALITY === 'ultra' && !this.lite; if (rf) { const u = M.ssr.uniforms; u.tC.value = R.s.texture; u.tD.value = R.s.depthTexture; u.iP.value.copy(camera.projectionMatrixInverse); u.P.value.copy(camera.projectionMatrix); u.V.value.copy(camera.matrixWorldInverse); u.iV.value.copy(camera.matrixWorld); u.tm.value = performance.now() / 1000 % 1000; u.wet.value = uRain.value; pass(M.ssr, R.r); }
    if (SET.bloom) { let src = R.s.texture, sw = W, sh = H; R.m.forEach((t, i) => { const u = M.down.uniforms; u.tA.value = src; u.px.value.set(1 / sw, 1 / sh); u.th.value = i ? 0 : 1.15; pass(M.down, t); src = t.texture; sw = t.width; sh = t.height; }); for (let i = R.m.length - 1; i > 0; i--) { const u = M.up.uniforms; u.tA.value = R.m[i].texture; u.px.value.set(1 / R.m[i].width, 1 / R.m[i].height); pass(M.up, R.m[i - 1], false); } }
    const u = M.out.uniforms; u.tC.value = R.s.texture; u.tA.value = R.b.texture; u.tB.value = R.m[0].texture; u.tR.value = R.r.texture; u.rf.value = rf ? 1 : 0; u.ao.value = ao ? 1 : 0; u.bl.value = SET.bloom ? 0.16 : 0; u.toneMappingExposure.value = renderer.toneMappingExposure; { const q = this.scale > 1.05 ? 0.25 : 0; u.dp.value.set(q / R.o.width, q / R.o.height); } pass(M.out, R.o); const v = M.sharp.uniforms; v.tC.value = R.o.texture; v.px.value.set(1 / R.o.width, 1 / R.o.height); v.k.value = [0, 0.1, 0.16, 0.2][SET.sharp] ?? 0.16; pass(M.sharp, null); renderer.shadowMap.autoUpdate = sa;
  }
};
void Q;
