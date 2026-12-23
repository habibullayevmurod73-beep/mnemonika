/* Teksturalar: tex/ papkasidagi rang (_c), relyef (_n) va xossa (_m: balandlik/metall, xiralik, soya) xaritalari.
   Yer uchun 10 material ikkita qatlamli teksturaga yig'iladi. surf() — istalgan materialga uch tomonlama proyeksiya beradi. */
import * as THREE from 'three';
export const LAYERS = ['grass', 'dirt', 'mud', 'rock', 'gravel', 'concrete', 'sand', 'soil', 'clay', 'asphalt'];
const SURF = ['wear', 'steel', 'rust', 'rubber', 'leather', 'plastic', 'fabric', 'bark', 'barkp', 'wood', 'plaster', 'brick', 'tile', 'metalroof', 'straw', 'burlap'], LEAF = ['leaf', 'bush', 'pine', 'tuft', 'twig'];
export const TX = {}, uRain = { value: 0 };
let AN = 8;
const V = new URL(import.meta.url).search;
async function img(n, size, alpha) {
  const u = new URL('../tex/' + n + '.webp' + V, import.meta.url).href;
  for (let k = 0; k < 2; k++) try { const r = await fetch(u); if (!r.ok) throw 0; const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; if (size < 1024 && !/tuft/.test(n)) Object.assign(o, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' }); return await createImageBitmap(await r.blob(), o); } catch (e) { }
  const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = /_n$/.test(n) ? '#8080ff' : /_m$/.test(n) ? '#80d0ff' : alpha ? '#4f6a30' : '#8c8478'; x.fillRect(0, 0, 4, 4); return c;
}
function tex(im, srgb) { const t = new THREE.Texture(im); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = AN; t.flipY = false; t.needsUpdate = true; return t; }
/** Hammasini yuklaydi (o'yin boshlanishidan oldin) */
export async function loadTextures(size, aniso) {
  AN = aniso; const jobs = [], I = {};
  for (const n of [...LAYERS, ...SURF]) for (const s of n === 'wear' ? ['c', 'n'] : ['c', 'n', 'm']) jobs.push(img(n + '_' + s, size).then(i => { I[n + '_' + s] = i; }));
  for (const n of LEAF) for (const s of ['c', 'n']) jobs.push(img(n + '_' + s, Math.max(512, size), s === 'c').then(i => { I[n + '_' + s] = i; }));
  for (const n of ['sky_day', 'sky_over', 'sky_set', 'sky_night']) jobs.push(img(n, 4096).then(i => { I[n] = i; }));
  { let d = 0; const P = window.__prog || (() => {}); for (const j of jobs) j.then(() => P(4 + 50 * ++d / jobs.length)); } await Promise.all(jobs);
  const N = size, px = N * N * 4, A = new Uint8Array(px * LAYERS.length), B = new Uint8Array(px * LAYERS.length), cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d', { willReadFrequently: true });
  const get = i => { c.drawImage(i, 0, 0, N, N); return c.getImageData(0, 0, N, N).data; };
  for (let k = 0; k < LAYERS.length; k++) { const n = LAYERS[k]; await new Promise(r => setTimeout(r)); window.__prog?.(54 + 10 * k / LAYERS.length); const a = get(I[n + '_c']), b = get(I[n + '_n']), m = get(I[n + '_m']), o = px * k; for (let i = 0; i < px; i += 4) { A[o + i] = a[i]; A[o + i + 1] = a[i + 1]; A[o + i + 2] = a[i + 2]; A[o + i + 3] = m[i]; B[o + i] = b[i]; B[o + i + 1] = b[i + 1]; B[o + i + 2] = m[i + 1]; B[o + i + 3] = m[i + 2]; } }
  const arr = (d, s) => { const t = new THREE.DataArrayTexture(d, N, N, LAYERS.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (s) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = AN; t.needsUpdate = true; return t; };
  TX.layA = arr(A, true); TX.layB = arr(B, false);
  for (const k in I) TX[k] = tex(I[k], k.endsWith('_c') && k !== 'wear_c');
  for (const n of ['sky_day', 'sky_over', 'sky_set', 'sky_night']) { const t = TX[n]; t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; }
  for (const n of LEAF) for (const s of ['c', 'n']) { const t = TX[n + '_' + s]; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
}
/* rang o'rtachasi 1 bo'lishi uchun ko'paytma (material rangi o'zgarmay qolsin) */
const GAIN = { steel: 2.6, rust: 1, rubber: 1, leather: 2.0, plastic: 1.75, fabric: 2.1, metalroof: 1.55, plaster: 1.38, bark: 1, barkp: 1, wood: 1, brick: 1, tile: 1, concrete: 1, rock: 1 };
const VTX = `varying vec3 vP3; varying vec3 vN3; varying mat3 vM3;`;
const VBODY = `
  { mat4 mm=modelMatrix;
  #ifdef USE_INSTANCING
    mm=mm*instanceMatrix;
  #endif
    vec3 sc=vec3(length(mm[0].xyz),length(mm[1].xyz),length(mm[2].xyz)); vP3=position*sc; vN3=normal/max(sc,vec3(1e-4)); vM3=mat3(viewMatrix)*mat3(mm[0].xyz/sc.x,mm[1].xyz/sc.y,mm[2].xyz/sc.z); }`;
const PARS = `uniform sampler2D sC,sN; uniform float uRain; varying vec3 vP3; varying vec3 vN3; varying mat3 vM3; vec3 gDl; float gR3; float gAo; float gCoat;
  vec3 wt3(vec3 n){ n=pow(abs(n),vec3(5.)); return n/(n.x+n.y+n.z+1e-5); }
  vec3 tri3(sampler2D t,vec3 p,vec3 w){ return texture2D(t,p.zy,-.6).rgb*w.x+texture2D(t,p.xz,-.6).rgb*w.y+texture2D(t,p.xy,-.6).rgb*w.z; }
  vec3 triN(vec3 p,vec3 w){ vec2 a=texture2D(sN,p.zy).xy*2.-1., b=texture2D(sN,p.xz).xy*2.-1., c=texture2D(sN,p.xy).xy*2.-1.; return vec3(0.,-a.y,a.x)*w.x+vec3(b.x,0.,-b.y)*w.y+vec3(c.x,-c.y,0.)*w.z; }`;
/** o: set — tekstura nomi; m — bitta takror necha metr; k — relyef kuchi; mode: tri | clad (profnastil) | paint; g — rang ko'paytmasi; wet — yomg'irda ho'l bo'lishi */
export function surf(mat, o) {
  o = { m: 1, k: 1, mode: 'tri', wet: 1, dirt: 1, r: 1, bare: 0, ...o }; const S = o.set || 'wear', paint = o.mode === 'paint', g = o.g ?? GAIN[S] ?? 1, f = v => Number(v).toFixed(4);
  const own = !mat.userData.surf && Object.prototype.hasOwnProperty.call(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null; mat.userData.surf = o;
  const key = 'surf' + (paint ? 'P' : o.mode) + [S, o.m, o.k, g, o.wet, o.dirt, o.r, o.bare].join('|') + (own ? own.toString().length : '');
  mat.onBeforeCompile = (sh, rr) => {
    if (own) own.call(mat, sh, rr);
    Object.assign(sh.uniforms, { sC: { value: TX[S + '_c'] }, sN: { value: TX[S + '_n'] }, uRain }); if (!paint) sh.uniforms.sM = { value: TX[S + '_m'] };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VTX).replace('#include <begin_vertex>', '#include <begin_vertex>' + VBODY);
    let col, nor;
    if (paint) {
      col = `vec3 n3=normalize(vN3), w3=wt3(n3), p3=vP3*${f(1 / o.m)}; vec3 wr=tri3(sC,p3,w3); float big3=tri3(sC,p3*.23+.37,w3).r;
        float up3=normalize(vM3*n3).y; { vec3 q=inverseTransformDirection(normalize(vM3*n3),viewMatrix); up3=q.y; }
        float dst=length(vViewPosition), cu=length(fwidth(n3))/max(length(fwidth(vP3)),1e-4); cu=smoothstep(7.,30.,cu)*(1.-smoothstep(12.,30.,dst));
        float chip=smoothstep(.62,.80,wr.g*(.30+.70*smoothstep(.52,.74,big3))+cu*wr.r*.46+(big3-.5)*.2)*${f(o.dirt)}; float scr=smoothstep(.10,.42,wr.g)*(1.-chip);
        float rus=smoothstep(.35,.95,wr.b*.8+cu*wr.r*.35+(big3-.5)*.4)*(1.-chip*.6)*${f(o.dirt)};
        float du=clamp((.10+.34*smoothstep(.25,.95,up3)+.12*smoothstep(-.1,-.9,up3))*smoothstep(.15,.85,wr.r*.7+big3*.5)*1.5,0.,.62)*${f(o.dirt)}; du*=1.-uRain*.75; float md=smoothstep(1.5,.35,vP3.y)*smoothstep(-.6,.1,vP3.y)*smoothstep(.28,.72,wr.r*.55+big3*.6+(.9-vP3.y)*.18)*${f(o.dirt)}; du=max(du,md*.62);
        float bm=smoothstep(.44,.74,big3*.55+wr.r*.45+cu*.3)*${f(o.bare)}; vec3 pc=diffuseColor.rgb*(.90+.16*big3); pc=mix(pc,pc*1.35+.03,scr*.35); pc=mix(pc,vec3(.13,.062,.03),rus*.55); pc=mix(pc,mix(vec3(.11,.105,.10),vec3(.17,.075,.035),smoothstep(.3,.8,wr.r)),chip);
        pc=mix(pc,mix(vec3(.30,.29,.275),vec3(.52,.51,.49),smoothstep(.1,.6,wr.g))*(.7+.5*wr.r),bm*(1.-rus*.5)); chip=max(chip,bm); diffuseColor.rgb=mix(pc,vec3(.36,.29,.20)*(.75+.5*wr.r),du); gR3=(chip-bm)*.35+bm*.06+rus*.4+du*.75+scr*.15; gAo=1.; gCoat=clamp(1.-chip-rus*.8-du*1.4,0.,1.);`;
      nor = `vec3 dn=triN(p3,w3)*${f(o.k)};`;
    } else if (o.mode === 'clad') {
      col = `vec3 n3=normalize(vN3), p3=vP3*${f(1 / o.m)}; bool ax3=abs(n3.x)>abs(n3.z)+.02; vec2 u3=ax3?vec2(p3.z,abs(n3.y)>.8?p3.x:p3.y):vec2(p3.x,abs(n3.y)>.8?p3.z:p3.y);
        diffuseColor.rgb*=texture2D(sC,u3).rgb*${f(g)}; vec3 mt=texture2D(sM,u3).rgb; gAo=mt.b; gR3=mt.g;`;
      nor = `vec2 tn=(texture2D(sN,u3).xy*2.-1.)*${f(o.k)}; vec3 dn=ax3?vec3(0.,-tn.y*(1.-abs(n3.y)),tn.x):vec3(tn.x,-tn.y*(1.-abs(n3.y)),0.);`;
    } else {
      col = `vec3 n3=normalize(vN3), w3=wt3(n3), p3=vP3*${f(1 / o.m)}; float far3=smoothstep(8.,40.,length(vViewPosition)/${f(o.m)}*.35); vec3 cc3=tri3(sC,p3,w3); cc3=mix(cc3,tri3(sC,p3*.31+.17,w3),.18+.3*far3); diffuseColor.rgb*=cc3*${f(g)}; vec3 mt=tri3(sM,p3,w3); gAo=mt.b; gR3=mt.g;`;
      nor = `vec3 dn=triN(p3,w3)*${f(o.k)};`;
    }
    if (o.wet) col += ` diffuseColor.rgb*=1.-uRain*${paint ? '.12' : '.38'};`;
    const fs = sh.fragmentShader; sh.fragmentShader = fs.replace('#include <common>', '#include <common>\n' + PARS + (paint ? '' : 'uniform sampler2D sM;'))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + col)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (paint ? 'roughnessFactor=clamp(roughnessFactor+gR3,.04,1.);' : `roughnessFactor=clamp(gR3*${f(o.r)}*(.35+roughnessFactor*.9),.05,1.);`) + (o.wet ? (/asphalt|tile|concrete/.test(S) ? 'roughnessFactor=mix(roughnessFactor,.10+.42*mt.r,uRain*smoothstep(.2,.8,abs(n3.y))*.9);' : 'roughnessFactor*=1.-uRain*.55;') : ''))
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (paint ? 'metalnessFactor=mix(metalnessFactor*gCoat,mix(.55,.88,bm),chip*(1.-du));' : S === 'steel' ? 'metalnessFactor*=1.-smoothstep(.45,.75,gR3);' : ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ ' + nor + ' normal=normalize(normal+vM3*dn); }')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat*=gCoat;\n#endif')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=gAo; reflectedLight.indirectSpecular*=gAo; reflectedLight.directDiffuse*=mix(1.,gAo,.45);');
    if (!paint) sh.fragmentShader = sh.fragmentShader.replace('material.clearcoat*=gCoat;', '');
    if (o.wet && !mat.transparent && /asphalt|tile|concrete/.test(S)) sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=1.-uRain*.55*smoothstep(.85,.98,abs(n3.y))*(1.-smoothstep(.25,.75,mt.r)*.6);');
  };
  mat.customProgramCacheKey = () => key; mat.needsUpdate = true; return mat;
}
/* clone() onBeforeCompile ni ko'chirmaydi — shu yerda tiklanadi */
{ const P = THREE.Material.prototype, cl = P.clone; P.clone = function () { const c = cl.call(this); if (this.userData.surf) surf(c, this.userData.surf); return c; }; }
