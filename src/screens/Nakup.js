// Nákupní seznam: přidat, odškrtnout, smazat, vymazat.
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { tool } from '../api';
import { useTheme } from '../theme';
import { Body, Button, ErrorBox, Input, Label, Loading, Screen, Tile, useLoad } from '../ui';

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
            <Tile>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Input style={{ flex: 1 }} placeholder="Mléko, rohlíky…" value={text} onChangeText={setText} onSubmitEditing={add} returnKeyType="done" submitBehavior="submit" />
                    <Button title="Přidat" onPress={add} disabled={!text.trim()} busy={busy && !!text} />
                </View>
            </Tile>
            <ErrorBox error={list.error} onRetry={list.reload} />
            {!list.data && !list.error && <Loading />}
            {list.data && (
                <Tile>
                    <Label>Koupit ({items.length})</Label>
                    {items.length === 0 && <Body soft>Nic nechybí.</Body>}
                    {items.map((item, n) => {
                        const isDone = done.includes(item);
                        return (
                            <Pressable key={`${item}-${n}`} onPress={() => !isDone && check(item)} onLongPress={() => remove(item)}
                                style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderTopWidth: n ? 1 : 0, borderColor: t.line }}>
                                <View style={{ width: 24, height: 24, borderRadius: 4, borderWidth: 2, borderColor: t.ink, backgroundColor: isDone ? t.ink : 'transparent' }} />
                                <Body style={{ flex: 1, fontSize: 17, textDecorationLine: isDone ? 'line-through' : 'none', opacity: isDone ? 0.5 : 1 }}>{item}</Body>
                            </Pressable>
                        );
                    })}
                    {items.length > 0 && <Body soft style={{ fontSize: 13, marginTop: 8 }}>Klepnutím odškrtneš, podržením smažeš.</Body>}
                </Tile>
            )}
            {list.data && (items.length > 0 || list.data.uz_koupeno > 0) && (
                <Button title={list.data.uz_koupeno ? `Vymazat seznam (koupeno ${list.data.uz_koupeno})` : 'Vymazat seznam'} kind="danger" onPress={clear} />
            )}
        </Screen>
    );
}
