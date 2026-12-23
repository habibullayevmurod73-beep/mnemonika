/* O'yin sozlamalari: bitta joyda saqlanadi, modullar SET dan o'qiydi, o'zgarsa onSet orqali xabar oladi */
const KEY = 'yuk3d_set';
export const SET_DEF = { fov: 58, cabFov: 68, sens: 1, invY: false, vol: 0.8, volEng: 1, volFx: 1, volAmb: 0.8, season: 'yoz', weather: 'auto', bloom: true, ao: true, cabStart: false, pad: true, adapt: true, shake: true };
export const SET = { ...SET_DEF };
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in SET_DEF) if (typeof s[k] === typeof SET_DEF[k]) SET[k] = s[k]; } catch (e) {}
const subs = [];
export const onSet = f => { subs.push(f); };
export function setOpt(k, v) { SET[k] = v; try { localStorage.setItem(KEY, JSON.stringify(SET)); } catch (e) {} for (const f of subs) f(k, v); }
