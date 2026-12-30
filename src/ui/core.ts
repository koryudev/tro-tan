// Nền giao diện: tạo phần tử, biểu tượng, chỉ mục nổi, định dạng số.
import { CLASSES } from '../data/content.ts';
import type { Skill } from '../data/skills.ts';
type Kid = Node | string | number | null | undefined | false | Kid[];
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, a: Record<string, any> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] { const e = document.createElement(tag); for (const [k, v] of Object.entries(a)) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) (e as any)[k] = v; else if (k === 'cls') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k in e && k !== 'style') (e as any)[k] = v; else e.setAttribute(k, v === true ? '' : v); } const put = (k: Kid) => { if (Array.isArray(k)) k.forEach(put); else if (k !== null && k !== undefined && k !== false) e.append(k instanceof Node ? k : String(k)); }; kids.forEach(put); return e; }
export const $ui = () => document.getElementById('ui')!;
const pos = (i: number) => `${(i % 6) * 20}% ${Math.floor(i / 6) * 20}%`;
export const ico = (sheet: string, i: number, cls = '') => el('span', { cls: 'ic ' + cls, style: `background-image:url(/ui/${sheet}.webp);background-position:${pos(i)}` });
export const skIco = (s: Skill) => ico('icons' + s.cls, s.idx); export const clsIco = (c: number, i = 33) => ico('icons' + c, i); export const itIco = (i: number) => ico('items1', i); export const supIco = (i: number) => ico('items2', i);
export const RES = { gem: 24, dust: 25, ember: 26, gold: 27, life: 28, mana: 29, bag: 30, hero: 31, skill: 32, tree: 33, map: 34, set: 35 };
export const num = (n: number) => { const a = Math.abs(n); return a >= 1e6 ? (n / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace('.', ',') + ' tr' : a >= 1e4 ? (n / 1e3).toFixed(1).replace('.', ',') + 'k' : Math.round(n).toLocaleString('vi-VN'); };
export const dec = (n: number, d = 1) => n.toFixed(d).replace('.', ',').replace(/,0+$/, '');
export const ROM = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']; export const className = (c: number) => CLASSES[c].name;
/** Hệ số phóng của giao diện, main.ts đặt theo cỡ cửa sổ; khớp với --uz trong style.css. */ export const UI = { z: 1 };
const box = () => document.getElementById('tip')!;
export function tip(e: HTMLElement, f: () => Node | null) { e.addEventListener('pointerenter', (ev) => { const n = f(); if (n) showTip(n, ev.clientX, ev.clientY); }); e.addEventListener('pointermove', (ev) => place(ev.clientX, ev.clientY)); e.addEventListener('pointerleave', hideTip); return e; }
export function showTip(n: Node, x: number, y: number) { const b = box(); b.replaceChildren(n); b.style.display = 'block'; place(x, y); }
export function place(x: number, y: number) { const b = box(), r = b.getBoundingClientRect(), w = r.width, h = r.height, z = UI.z; b.style.left = Math.max(6, x + 22 + w > innerWidth ? x - w - 18 : x + 22) / z + 'px'; b.style.top = Math.max(6, Math.min(innerHeight - h - 6, y - 20)) / z + 'px'; }
export const hideTip = () => { box().style.display = 'none'; };
export const toastAt = (id: string, txt: string, cls = '') => { const p = document.getElementById(id); if (!p) return; const d = el('div', { cls }, txt); p.append(d); while (p.children.length > 6) p.firstChild!.remove(); setTimeout(() => d.remove(), 3900); };
