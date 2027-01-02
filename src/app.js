/* Als App: Erkennen, Installieren, schneller Start auch bei schlechtem Netz */
import { LOCAL, PATH, params } from './util.js';
const ua = navigator.userAgent || '';
export const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const isAndroid = /Android/.test(ua);
export const isPhone = isIos || isAndroid, isWin = /Windows NT/.test(ua);
export const inOther = /FBAN|FBAV|Instagram|Line\/|Snapchat|TikTok|musical_ly/i.test(ua); /* Browser, die in anderen Apps stecken, können nichts installieren */
export const isApp = () => { try { return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches && params.get('app') === '1'; } catch (e) { return false; } };
export const inst = { ev: null, done: false };
export function watchInstall(cb) {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst.ev = e; cb(); });
  addEventListener('appinstalled', () => { inst.ev = null; inst.done = true; cb(); });
}
export async function install() { const e = inst.ev; if (!e) return false; inst.ev = null; e.prompt(); try { const r = await e.userChoice; return r.outcome === 'accepted'; } catch (x) { return false; } }
/* Nur auf der echten Adresse: Im Testmodus würde der Zwischenspeicher stören */
export function serviceWorker() { if (!('serviceWorker' in navigator) || (LOCAL && params.get('sw') !== '1')) return; addEventListener('load', () => { navigator.serviceWorker.register(PATH.replace(/[^/]*$/, '') + 'sw.js').catch(() => {}); }); }
/* Öffnet eine Adresse aus der App heraus im normalen Safari */
export const safariUrl = u => u.replace(/^https:/, 'x-safari-https:');
