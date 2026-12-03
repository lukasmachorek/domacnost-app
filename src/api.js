// Spojení s Asistentem Domácnosti na Raspberry Pi (přes Tailscale Funnel).
// Aplikace volá stejné nástroje jako Claude – MCP endpoint, JSON-RPC „tools/call“.
import { Platform } from 'react-native';
import * as SecureStoreNative from 'expo-secure-store';

// Na webu (náhled při vývoji) SecureStore není – stačí localStorage.
const SecureStore = Platform.OS === 'web' ? {
    getItemAsync: async k => globalThis.localStorage?.getItem(k) ?? null,
    setItemAsync: async (k, v) => globalThis.localStorage?.setItem(k, v),
    deleteItemAsync: async k => globalThis.localStorage?.removeItem(k),
} : SecureStoreNative;

const KEY = 'asistent-url';
let baseUrl = null; // https://…/<tajny-klic>   (bez /mcp)

/** Z vloženého textu vytáhne adresu asistenta. Přijme i celou adresu konektoru končící /mcp. */
export function parseAddress(text) {
    const m = String(text || '').trim().match(/^(https:\/\/[^\s/]+\/[A-Za-z0-9_-]{32,})(?:\/mcp)?\/?$/);
    return m ? m[1] : null;
}

export async function loadAddress() {
    baseUrl = await SecureStore.getItemAsync(KEY);
    return baseUrl;
}
export async function saveAddress(url) {
    await SecureStore.setItemAsync(KEY, url);
    baseUrl = url;
}
export async function forgetAddress() {
    await SecureStore.deleteItemAsync(KEY);
    baseUrl = null;
}

async function request(path, init) {
    if (!baseUrl) throw new Error('Aplikace ještě není spojená s asistentem.');
    let res;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try { res = await fetch(`${baseUrl}${path}`, { ...init, signal: ctrl.signal }); }
    catch { throw new Error('Asistent neodpovídá. Jsi připojený k internetu?'); }
    finally { clearTimeout(timer); }
    if (res.status === 404) throw new Error('Asistent nezná tuhle adresu – zkontroluj ji v Nastavení.');
    if (!res.ok) throw new Error(`Asistent vrátil chybu ${res.status}.`);
    return res.json();
}

let nextId = 1;
/** Zavolá nástroj asistenta a vrátí jeho JSON výsledek. Chyba nástroje → Error s českou zprávou. */
export async function tool(name, args = {}) {
    const r = await request('/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method: 'tools/call', params: { name, arguments: args } }),
    });
    if (r.error) throw new Error(r.error.message || 'Chyba asistenta.');
    const text = r.result?.content?.[0]?.text ?? '';
    if (r.result?.isError) throw new Error(text || 'Chyba asistenta.');
    try { return JSON.parse(text); } catch { return { text }; }
}

/** Připomínky čekající na předání do iPhonu (stejné API jako pro Zkratku). */
export const pendingReminders = () => request('/pripominky', { method: 'GET' });
export const markDelivered = ids => request('/pripominky/predano', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }),
});

/** Adresa webové Filmovny (jen pro tlačítko „Otevřít Filmovnu“). */
const FILMOVNA_KEY = 'filmovna-url';
export const loadFilmovnaUrl = () => SecureStore.getItemAsync(FILMOVNA_KEY);
export async function saveFilmovnaUrl(text) {
    const v = String(text || '').trim();
    if (!v) { await SecureStore.deleteItemAsync(FILMOVNA_KEY); return null; }
    const url = /^https?:\/\//i.test(v) ? v : `http://${v}`;
    await SecureStore.setItemAsync(FILMOVNA_KEY, url);
    return url;
}

// Název zkratky, kterou spustí tlačítko s mikrofonem (prázdné = otevřít nový chat v Claude).
const SHORTCUT_KEY = 'mic-zkratka';
export const loadShortcutName = () => SecureStore.getItemAsync(SHORTCUT_KEY);
export async function saveShortcutName(text) {
    const v = String(text || '').trim();
    if (!v) { await SecureStore.deleteItemAsync(SHORTCUT_KEY); return null; }
    await SecureStore.setItemAsync(SHORTCUT_KEY, v);
    return v;
}
