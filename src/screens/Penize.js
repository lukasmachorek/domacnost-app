// Peníze: co zbývá zaplatit, rychlý zápis útraty, útraty podle kategorií.
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { tool } from '../api';
import { kc, monthName, shiftMonth, thisMonth, useTheme } from '../theme';
import { Body, Button, Chip, ErrorBox, Input, Label, Loading, Screen, Tile, useLoad } from '../ui';

export default function Penize({ toast }) {
    const t = useTheme();
    const [mesic, setMesic] = useState(thisMonth());
    const prehled = useLoad(() => tool('prehled_mesice', { mesic }), [mesic]);
    const kategorie = useLoad(() => tool('seznam_kategorii'), []);
    const [paying, setPaying] = useState(null);
    const d = prehled.data;

    const zaplatit = item => Alert.alert(`Zaplaceno: ${item.popis}?`, `Zapíšu ${kc(item.zbyva_zaplatit)} jako zaplacené (${monthName(mesic)}).`, [
        { text: 'Zrušit', style: 'cancel' },
        { text: 'Zaplaceno', onPress: async () => {
            setPaying(item.popis);
            try {
                const r = await tool('oznacit_zaplaceno', { popis: item.popis, mesic, castka: item.planovano });
                toast(r.info || `Zaplaceno: ${r.zaplaceno.popis}, ${kc(r.zaplaceno.castka)}`, true);
                prehled.reload();
            } catch (e) { toast(e.message); }
            setPaying(null);
        } },
    ]);

    return (
        <Screen title="Peníze" onRefresh={prehled.reload} refreshing={prehled.loading && !!d}>
            <Tile style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 }}>
                <Button title="‹" kind="secondary" small onPress={() => setMesic(shiftMonth(mesic, -1))} />
                <Pressable onPress={() => setMesic(thisMonth())}><Body style={{ fontWeight: '700', fontSize: 18 }}>{monthName(mesic)}</Body></Pressable>
                <Button title="›" kind="secondary" small onPress={() => setMesic(shiftMonth(mesic, 1))} />
            </Tile>

            <ErrorBox error={prehled.error} onRetry={prehled.reload} />
            {!d && !prehled.error && <Loading />}
            {d && <>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Tile style={{ flex: 1 }}>
                        <Label>Zbývá zaplatit</Label>
                        <Text style={{ fontSize: 26, fontWeight: '800', color: d.zbyva_zaplatit_celkem ? t.ink : t.positive }}>{kc(d.zbyva_zaplatit_celkem)}</Text>
                    </Tile>
                    <Tile style={{ flex: 1 }}>
                        <Label>Zůstane</Label>
                        <Text style={{ fontSize: 26, fontWeight: '800', color: d.zustatek_po_zaplaceni_vseho < 0 ? t.danger : t.ink }}>{kc(d.zustatek_po_zaplaceni_vseho)}</Text>
                    </Tile>
                </View>

                <Tile>
                    <Label>Nezaplacené platby</Label>
                    {d.nezaplaceno.length === 0 && <Body soft>Všechno je zaplacené. 🎉</Body>}
                    {d.nezaplaceno.map((i, n) => (
                        <View key={`${i.popis}-${n}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: n ? 1 : 0, borderColor: t.line }}>
                            <View style={{ flex: 1 }}>
                                <Body style={{ fontWeight: '600' }}>{i.popis}</Body>
                                <Body soft style={{ fontSize: 14 }}>{kc(i.zbyva_zaplatit)}{i.kategorie && i.kategorie !== 'Bez kategorie' ? ` · ${i.kategorie}` : ''}</Body>
                            </View>
                            <Button title="Zaplaceno" small kind="secondary" busy={paying === i.popis} onPress={() => zaplatit(i)} />
                        </View>
                    ))}
                </Tile>

                <Utrata mesic={mesic} kategorie={kategorie.data?.kategorie || []} toast={toast} onDone={prehled.reload} />

                {d.utraty_podle_kategorii.length > 0 && (
                    <Tile>
                        <Label>Útraty podle kategorií</Label>
                        {d.utraty_podle_kategorii.map(k => (
                            <View key={k.kategorie} style={{ paddingVertical: 6 }}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                    <Body style={{ fontSize: 15 }}>{k.kategorie}</Body>
                                    <Body soft style={{ fontSize: 15 }}>{kc(k.utraceno)} · {k.podil_procent} %</Body>
                                </View>
                                <View style={{ height: 6, borderRadius: 3, backgroundColor: t.sunk, marginTop: 4 }}>
                                    <View style={{ height: 6, borderRadius: 3, width: `${Math.max(2, k.podil_procent)}%`, backgroundColor: t.bar }} />
                                </View>
                            </View>
                        ))}
                    </Tile>
                )}

                <Tile sunk>
                    <Body soft style={{ fontSize: 14 }}>Příjmy {kc(d.prijmy)} · zaplaceno {kc(d.zaplacene_ocekavane)} · útraty {kc(d.neocekavane)} · spoření {kc(d.sporeni)}</Body>
                </Tile>
            </>}
        </Screen>
    );
}

function Utrata({ mesic, kategorie, toast, onDone }) {
    const [popis, setPopis] = useState('');
    const [castka, setCastka] = useState('');
    const [kat, setKat] = useState(null);
    const [busy, setBusy] = useState(false);
    const amount = Number(castka.replace(/\s/g, '').replace(',', '.'));
    const valid = popis.trim() && amount > 0;

    const save = async () => {
        setBusy(true);
        try {
            const r = await tool('zapsat_platbu', { popis: popis.trim(), castka: amount, typ: 'neocekavany', mesic, ...(kat ? { kategorie: kat } : {}) });
            const z = r.zapsano;
            toast(`Zapsáno: ${z.popis}, ${kc(z.castka)}${z.kategorie && z.kategorie !== 'Bez kategorie' ? `, ${z.kategorie}` : ''}`, true);
            setPopis(''); setCastka(''); setKat(null);
            onDone();
        } catch (e) { toast(e.message); }
        setBusy(false);
    };

    return (
        <Tile>
            <Label>Zapsat útratu</Label>
            <View style={{ flexDirection: 'row', gap: 6 }}>
                <Input style={{ flex: 2 }} placeholder="Albert, kino…" value={popis} onChangeText={setPopis} returnKeyType="next" />
                <Input style={{ flex: 1 }} placeholder="Kč" value={castka} onChangeText={setCastka} keyboardType="decimal-pad" />
            </View>
            {kategorie.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                    {kategorie.map(k => <Chip key={k} title={k} active={kat === k} onPress={() => setKat(kat === k ? null : k)} />)}
                </View>
            )}
            <Button title="Zapsat" onPress={save} disabled={!valid} busy={busy} style={{ marginTop: 10 }} />
        </Tile>
    );
}
