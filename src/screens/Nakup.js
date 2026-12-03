// Nákupní seznam: přidat, odškrtnout, smazat, vymazat.
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { tool } from '../api';
import { useTheme } from '../theme';
import { Button, Empty, ErrorBox, Icon, Input, Loading, Row, Screen, Section, useLoad } from '../ui';

export default function Nakup({ toast }) {
    const t = useTheme();
    const list = useLoad(() => tool('nakupni_seznam'), []);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState([]); // právě odškrtnuté (zmizí po načtení)

    const run = async (fn, msg) => {
        setBusy(true);
        try { const r = await fn(); if (msg) toast(msg(r), true); await list.reload(); }
        catch (e) { toast(e.message); }
        setBusy(false); setDone([]);
    };
    const add = () => {
        const polozky = text.split(/[,\n]+/).map(s => s.trim()).filter(Boolean);
        if (!polozky.length) return;
        setText('');
        run(() => tool('pridat_na_nakup', { polozky }), r => r.info || `Přidáno: ${r.pridano.join(', ')}`);
    };
    const check = item => { setDone(d => [...d, item]); run(() => tool('odskrtnout_nakup', { polozky: [item] })); };
    const clear = () => Alert.alert('Vymazat nákupní seznam?', 'Smaže všechny položky. Jde to vrátit tlačítkem Vrátit.', [
        { text: 'Zrušit', style: 'cancel' },
        { text: 'Jen koupené', onPress: () => run(() => tool('vymazat_nakupni_seznam', { jen_koupene: true }), r => r.info || `Smazáno koupených: ${r.smazano_polozek}`) },
        { text: 'Všechno', style: 'destructive', onPress: () => run(() => tool('vymazat_nakupni_seznam'), r => r.info || 'Seznam je prázdný.') },
    ]);
    const remove = item => Alert.alert(`Smazat „${item}“?`, undefined, [
        { text: 'Zrušit', style: 'cancel' },
        { text: 'Smazat', style: 'destructive', onPress: () => run(() => tool('smazat_z_nakupu', { polozky: [item] }), () => `Smazáno: ${item}`) },
    ]);

    const items = list.data?.koupit || [];
    return (
        <Screen title="Nákup" onRefresh={list.reload} refreshing={list.loading && !!list.data}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
                <Input style={{ flex: 1 }} placeholder="Mléko, rohlíky…" value={text} onChangeText={setText} onSubmitEditing={add} returnKeyType="done" submitBehavior="submit" accessibilityLabel="Co přidat na nákup" />
                <Button title="Přidat" icon="add" onPress={add} disabled={!text.trim()} busy={busy && !!text} style={{ minHeight: 44 }} />
            </View>
            <ErrorBox error={list.error} onRetry={list.reload} />
            {!list.data && !list.error && <Loading />}
            {list.data && (
                <Section title={`Koupit${items.length ? ` (${items.length})` : ''}`} footer={items.length ? 'Klepnutím odškrtneš, podržením smažeš.' : undefined}>
                    {items.length === 0 && <Empty icon="cart-outline" text="Nic nechybí." />}
                    {items.map((item, n) => {
                        const isDone = done.includes(item);
                        return (
                            <Row key={`${item}-${n}`} divider={n > 0}
                                left={<Icon name={isDone ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={isDone ? t.tint : t.soft} />}
                                title={item} titleStyle={{ textDecorationLine: isDone ? 'line-through' : 'none', opacity: isDone ? 0.5 : 1 }}
                                onPress={() => !isDone && check(item)} onLongPress={() => remove(item)}
                                accessibilityLabel={item} accessibilityHint="Klepnutím odškrtneš, podržením smažeš" />
                        );
                    })}
                </Section>
            )}
            {list.data && (items.length > 0 || list.data.uz_koupeno > 0) && (
                <Button title={list.data.uz_koupeno ? `Vymazat seznam (koupeno ${list.data.uz_koupeno})` : 'Vymazat seznam'} kind="danger" onPress={clear} />
            )}
        </Screen>
    );
}
