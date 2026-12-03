// Apple Připomínky přímo z aplikace (EventKit) – nahrazuje Zkratku.
// Připomínky, které vytvořil Claude, čekají na Pi; aplikace si je při otevření vyzvedne.
import { Platform } from 'react-native';
import * as Calendar from 'expo-calendar/legacy';
import { pendingReminders, markDelivered } from './api';

export async function remindersAllowed(ask = false) {
    if (Platform.OS !== 'ios') return false;
    const p = ask ? await Calendar.requestRemindersPermissionsAsync() : await Calendar.getRemindersPermissionsAsync();
    return p.granted;
}

/** Vytvoří připomínku v Apple Připomínkách (výchozí seznam). due = Date nebo null. */
export async function createAppleReminder({ title, notes, due }) {
    return Calendar.createReminderAsync(null, {
        title, notes: notes || undefined,
        ...(due ? { dueDate: due, startDate: due, alarms: [{ absoluteDate: due.toISOString() }] } : {}),
    });
}

let running = null;
/** Přenese čekající připomínky z Pi do iPhonu. Vrací počet přenesených. */
export function syncReminders() {
    if (!running) running = (async () => {
        if (!(await remindersAllowed())) return 0;
        const r = await pendingReminders();
        const done = [];
        for (const p of r.pripominky || []) {
            await createAppleReminder({ title: p.nazev, notes: p.poznamka, due: p.kdy_iso ? new Date(p.kdy_iso) : null });
            done.push(p.id);
        }
        if (done.length) await markDelivered(done);
        return done.length;
    })().finally(() => { running = null; });
    return running;
}
