// Barvy ve stylu iOS (seskupené seznamy) s teplou „kachlíkovou“ tint barvou z webové Domácnosti.
// Kontrast (WCAG): tint 5,2:1 na bílé, soft 5,2:1 na bílé; v tmavém režimu tint 8,4:1, soft 7,7:1 na kartě.
import { useColorScheme } from 'react-native';

const light = {
    bg: '#F2F2F7', card: '#FFFFFF', fill: '#EEEEF0', ink: '#000000', soft: '#6C6C70', sep: '#D8D8DC',
    tint: '#A94C16', onTint: '#FFFFFF', tintSoft: '#F6E7DC',
    danger: '#D70015', positive: '#1F7A36', bar: '#F9F9F9', barBorder: '#D1D1D6', inactive: '#8A8A8E',
    neutral: '#8E8E93',
};
const dark = {
    bg: '#000000', card: '#1C1C1E', fill: '#2C2C2E', ink: '#FFFFFF', soft: '#AEAEB2', sep: '#38383A',
    tint: '#FF9F5A', onTint: '#1C1C1E', tintSoft: '#3A2A1F',
    danger: '#FF6961', positive: '#30D158', bar: '#121212', barBorder: '#2C2C2E', inactive: '#8E8E93',
    neutral: '#8E8E93',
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
