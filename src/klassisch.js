/* Die klassische Version liegt in einem Unterordner, ihre Spotify-Anmeldung kehrt aber zur Hauptadresse zurück. Hier geht es weiter. */
import { params } from './util.js';
export function spBack() { if (!/^hd-/.test(params.get('state') || '') || !(params.get('code') || params.get('error'))) return false; location.replace('klassisch/' + location.search); return true; }
