// Připomínky: nová připomínka rovnou do Apple Připomínek + předávání těch od Clauda.
import { useEffect, useState } from 'react';
import { Linking, Platform, View, useColorScheme } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { tool } from '../api';
import { createAppleReminder, remindersAllowed, syncReminders } from '../reminders';
import { Body, Button, Chip, Empty, ErrorBox, Input, Loading, Row, Screen, Section, useLoad } from '../ui';

const at = (days, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d; };
const fmt = d => d.toLocaleString('cs-CZ', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function Pripominky({ toast }) {
    const scheme = useColorScheme();
    const [allowed, setAllowed] = useState(null);
    const pending = useLoad(() => tool('cekajici_pripominky'), []);
    const [nazev, setNazev] = useState('');
    const [kdy, setKdy] = useState(null);
    const [mode, setMode] = useState('none'); // none | vecer | rano | vlastni
    const [busy, setBusy] = useState(false);

    useEffect(() => { remindersAllowed().then(setAllowed); }, []);

    const allow = async () => {
        const ok = await remindersAllowed(true);
        setAllowed(ok);
        if (ok) { const n = await syncReminders().catch(() => 0); if (n) toast(`Do Připomínek přeneseno: ${n}`, true); pending.reload(); }
        else Linking.openSettings();
    };
    const pick = m => {
        setMode(m);
        setKdy(m === 'vecer' ? (new Date().getHours() >= 19 ? at(1, 19) : at(0, 19)) : m === 'rano' ? at(1, 8) : m === 'vlastni' ? (kdy || at(1, 9)) : null);
    };
    const save = async () => {
        setBusy(true);
        try {
            if (allowed) await createAppleReminder({ title: nazev.trim(), due: kdy });
            else {
                // Bez povolení jde připomínka přes Pi (Zkratka) jako od Clauda.
                const p = n => String(n).padStart(2, '0');
                await tool('pridat_pripominku', { nazev: nazev.trim(), ...(kdy ? { kdy: `${kdy.getFullYear()}-${p(kdy.getMonth() + 1)}-${p(kdy.getDate())} ${p(kdy.getHours())}:${p(kdy.getMinutes())}` } : {}) });
                pending.reload();
            }
            toast(`Připomínka: ${nazev.trim()}${kdy ? `, ${fmt(kdy)}` : ''}`, true);
            setNazev(''); pick('none');
        } catch (e) { toast(e.message); }
        setBusy(false);
    };
    const cancel = async id => {
        try { await tool('zrusit_pripominku', { id }); pending.reload(); } catch (e) { toast(e.message); }
    };

    const list = pending.data?.cekaji || [];
    return (
        <Screen title="Připomínky" onRefresh={async () => { await syncReminders().catch(() => 0); pending.reload(); }} refreshing={pending.loading && !!pending.data}>
            {allowed === false && Platform.OS === 'ios' && (
                <Section padded>
                    <Body style={{ fontWeight: '600' }}>Povol přístup k Připomínkám</Body>
                    <Body soft style={{ marginTop: 4 }}>Aplikace pak připomínky zapíše rovnou do Apple Připomínek a vyzvedne i ty, které vytvořil Claude. Zkratka už nebude potřeba.</Body>
                    <Button title="Povolit" onPress={allow} style={{ marginTop: 12 }} />
                </Section>
            )}
            <Section title="Nová připomínka" padded>
                <Input placeholder="Zavolat mámě…" value={nazev} onChangeText={setNazev} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                    <Chip title="Bez času" active={mode === 'none'} onPress={() => pick('none')} />
                    <Chip title={new Date().getHours() >= 19 ? 'Zítra večer' : 'Dnes večer'} active={mode === 'vecer'} onPress={() => pick('vecer')} />
                    <Chip title="Zítra ráno" active={mode === 'rano'} onPress={() => pick('rano')} />
                    <Chip title="Vybrat…" active={mode === 'vlastni'} onPress={() => pick('vlastni')} />
                </View>
                {mode === 'vlastni' && kdy && (
                    <DateTimePicker value={kdy} mode="datetime" display="inline" locale="cs-CZ" minimumDate={new Date()} onChange={(_, d) => d && setKdy(d)} themeVariant={scheme === 'dark' ? 'dark' : 'light'} />
                )}
                {kdy && mode !== 'vlastni' && <Body soft style={{ marginTop: 8, fontSize: 14 }}>Upozorní {fmt(kdy)}</Body>}
                <Button title="Přidat připomínku" onPress={save} disabled={!nazev.trim()} busy={busy} style={{ marginTop: 12 }} />
            </Section>

            <ErrorBox error={pending.error} onRetry={pending.reload} />
            {!pending.data && !pending.error && <Loading />}
            {pending.data && (
                <Section title="Čekají na předání do iPhonu" footer={list.length && allowed ? 'Stáhni obrazovku dolů a přenesou se.' : undefined}>
                    {list.length === 0 && <Empty icon="checkmark-circle-outline" text="Všechny připomínky od Clauda už jsou v iPhonu." />}
                    {list.map((r, n) => (
                        <Row key={r.id} divider={n > 0} title={r.nazev} subtitle={r.kdy || undefined}
                            right={<Button title="Zrušit" small kind="danger" onPress={() => cancel(r.id)} accessibilityLabel={`Zrušit připomínku ${r.nazev}`} />} />
                    ))}
                </Section>
            )}
        </Screen>
    );
}
