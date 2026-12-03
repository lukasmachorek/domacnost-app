// Barvy podle webové Domácnosti (global.css): „dlaždice na spárách“, světlý i tmavý režim.
import { useColorScheme } from 'react-native';

const light = {
    grout: '#d9d4c7', tile: '#f6f3ec', sunk: '#ece7dc', ink: '#1f2a30', soft: '#4f5a5f', line: '#e1dbcd',
    rail: '#1f2a30', railInk: '#f6f3ec', railSoft: '#b9c0bd',
    primary: '#1f2a30', onPrimary: '#f6f3ec', danger: '#b42318', positive: '#1d6b45', accent: '#c96a2b', bar: '#1f2a30',
};
const dark = {
    grout: '#0d1113', tile: '#1a2226', sunk: '#232d32', ink: '#eef0ea', soft: '#a9b3b3', line: '#2c373c',
    rail: '#27343a', railInk: '#eef0ea', railSoft: '#9aa6a6',
    primary: '#eef0ea', onPrimary: '#1a2226', danger: '#ff8a7a', positive: '#6fd19c', accent: '#f0a36b', bar: '#a9b3b3',
};

export function useTheme() {
    return useColorScheme() === 'dark' ? dark : light;
}

const nf = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 0 });
export const kc = n => `${nf.format(Math.round(Number(n) || 0))} Kč`;

const MONTHS = ['leden', 'únor', 'březen', 'duben', 'květen', 'červen', 'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec'];
export const monthName = key => { const [y, m] = key.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
export const shiftMonth = (key, d) => { const [y, m] = key.split('-').map(Number); const t = new Date(y, m - 1 + d, 1); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`; };
export const thisMonth = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`; };
