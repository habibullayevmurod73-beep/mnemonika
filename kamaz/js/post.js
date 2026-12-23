/* Yakuniy tasvir (kompyuter uchun): HDR sahna → burchak-kovak soyasi (SSAO) → yorug'lik taralishi (bloom) → kino rangi */
import { THREE, Q, QUALITY, renderer, scene, camera, isTouch } from './core.js';
import { SET } from './settings.js';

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
    out: S(`varying vec2 vUv; uniform sampler2D tC,tA,tB; uniform float ao,bl,vig;
      void main(){ vec3 c=texture2D(tC,vUv).rgb; if(ao>.5){ float a=texture2D(tA,vUv).r, l=dot(c,vec3(.3,.6,.1)); a=mix(a,1.,smoothstep(.5,2.2,l)*.55); c*=mix(vec3(a),vec3(1.),0.06); } c+=texture2D(tB,vUv).rgb*bl;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 g=gl_FragColor.rgb; float L=dot(g,vec3(.299,.587,.114)); g=mix(vec3(L),g,1.1); g=mix(g,g*g*(3.-2.*g),.22); g+=vec3(-.008,0.,.012)*(1.-L)+vec3(.012,.004,-.01)*L; vec2 q=vUv-.5; g*=1.-dot(q,q)*vig; g+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor.rgb=g; }`, { tC: V(null), tA: V(null), tB: V(null), ao: V(1), bl: V(0.35), vig: V(0.34) }, { toneMapped: true })
  };
}
function build(w, h) {
  if (R) { R.s.dispose(); R.s.depthTexture.dispose(); R.a.dispose(); R.b.dispose(); for (const m of R.m) m.dispose(); } W = w; H = h; M = M || mats();
  const dt = new THREE.DepthTexture(w, h, THREE.FloatType); R = { s: rt(w, h, { depthBuffer: true, samples: 4, depthTexture: dt }), a: rt(w / 2, h / 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), b: rt(w / 2, h / 2), m: [] }; for (let i = 1; i < 6; i++) R.m.push(rt(w / 2 ** i, h / 2 ** i));
}
function pass(m, target, clear = true) { quad.material = m; renderer.setRenderTarget(target); const ac = renderer.autoClear; renderer.autoClear = clear; renderer.render(qs, qc); renderer.autoClear = ac; }
const _s = new THREE.Vector2();
export const Post = {
  get on() { return can && (SET.bloom || aoOn()); },
  render() {
    if (!this.on) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    renderer.getDrawingBufferSize(_s); if (_s.x !== W || _s.y !== H) build(_s.x, _s.y); const sa = renderer.shadowMap.autoUpdate;
    renderer.setRenderTarget(R.s); renderer.render(scene, camera); renderer.shadowMap.autoUpdate = false; const ao = aoOn();
    if (ao) { const u = M.ao.uniforms; u.tD.value = R.s.depthTexture; u.iP.value.copy(camera.projectionMatrixInverse); u.P.value.copy(camera.projectionMatrix); u.px.value.set(1 / W, 1 / H); pass(M.ao, R.a); M.blur.uniforms.tA.value = R.a.texture; M.blur.uniforms.px.value.set(2 / W, 2 / H); pass(M.blur, R.b); }
    if (SET.bloom) { let src = R.s.texture, sw = W, sh = H; R.m.forEach((t, i) => { const u = M.down.uniforms; u.tA.value = src; u.px.value.set(1 / sw, 1 / sh); u.th.value = i ? 0 : 1.15; pass(M.down, t); src = t.texture; sw = t.width; sh = t.height; }); for (let i = R.m.length - 1; i > 0; i--) { const u = M.up.uniforms; u.tA.value = R.m[i].texture; u.px.value.set(1 / R.m[i].width, 1 / R.m[i].height); pass(M.up, R.m[i - 1], false); } }
    const u = M.out.uniforms; u.tC.value = R.s.texture; u.tA.value = R.b.texture; u.tB.value = R.m[0].texture; u.ao.value = ao ? 1 : 0; u.bl.value = SET.bloom ? 0.2 : 0; pass(M.out, null); renderer.shadowMap.autoUpdate = sa;
  }
};
void Q;
