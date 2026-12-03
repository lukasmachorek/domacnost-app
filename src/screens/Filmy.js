// Filmy: hledání v Jellyfinu, novinky, puštění na TV, ovládání, seznam „Chci vidět“.
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { tool } from '../api';
import { useTheme } from '../theme';
import { Body, Button, ErrorBox, Input, Label, Loading, Screen, Tile, useLoad } from '../ui';

export default function Filmy({ toast }) {
    const t = useTheme();
    const novinky = useLoad(() => tool('jellyfin_novinky', { pocet: 12 }), []);
    const zarizeni = useLoad(() => tool('jellyfin_zarizeni'), []);
    const chci = useLoad(() => tool('chci_videt'), []);
    const [q, setQ] = useState('');
    const [found, setFound] = useState(null);
    const [busy, setBusy] = useState(null);

    const reload = () => { novinky.reload(); zarizeni.reload(); chci.reload(); };
    const search = async () => {
        if (!q.trim()) return;
        setBusy('hledat');
        try { setFound(await tool('jellyfin_hledat', { nazev: q.trim() })); } catch (e) { toast(e.message); }
        setBusy(null);
    };
    const play = async (item, zarizeniName) => {
        if (item.typ === 'seriál') return toast('Seriál pusť v Jellyfinu na televizi – vyber si díl.');
        const devs = zarizeni.data?.zarizeni || [];
        if (!zarizeniName && devs.length > 1) {
            return Alert.alert('Kde pustit?', item.nazev, [...devs.map(d => ({ text: d.nazev, onPress: () => play(item, d.nazev) })), { text: 'Zrušit', style: 'cancel' }]);
        }
        setBusy(item.id);
        try { const r = await tool('jellyfin_pustit', { id: item.id, ...(zarizeniName ? { zarizeni: zarizeniName } : {}) }); toast(`Pouštím ${item.nazev} – ${r.pousteno_na}`, true); setTimeout(zarizeni.reload, 3000); }
        catch (e) { toast(e.message); }
        setBusy(null);
    };
    const control = async (akce, d) => {
        setBusy(akce);
        try { await tool('jellyfin_ovladani', { akce, zarizeni: d.nazev }); setTimeout(zarizeni.reload, 1500); } catch (e) { toast(e.message); }
        setBusy(null);
    };

    const Row = ({ item, n }) => (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: n ? 1 : 0, borderColor: t.line }}>
            <View style={{ flex: 1 }}>
                <Body style={{ fontWeight: '600' }} numberOfLines={1}>{item.serial ? `${item.serial}: ${item.nazev}` : item.nazev}</Body>
                <Body soft style={{ fontSize: 14 }}>{[item.typ, item.rok, item.pridano && `přidáno ${item.pridano.split('-').reverse().slice(0, 2).join('. ')}.`].filter(Boolean).join(' · ')}</Body>
            </View>
            {item.typ !== 'seriál' && <Button title="▶ Pustit" small kind="secondary" busy={busy === item.id} onPress={() => play(item)} />}
        </View>
    );

    const devs = zarizeni.data?.zarizeni || [];
    return (
        <Screen title="Filmy" onRefresh={reload} refreshing={novinky.loading && !!novinky.data}>
            {devs.filter(d => d.prave_hraje).map(d => (
                <Tile key={d.nazev}>
                    <Label>Hraje na {d.nazev}</Label>
                    <Body style={{ fontWeight: '700', fontSize: 18 }}>{d.prave_hraje}</Body>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 12 }}>
                        <Button title="Pauza" small kind="secondary" busy={busy === 'pauza'} onPress={() => control('pauza', d)} style={{ flex: 1 }} />
                        <Button title="Pokračovat" small kind="secondary" busy={busy === 'pokracovat'} onPress={() => control('pokracovat', d)} style={{ flex: 1 }} />
                        <Button title="Stop" small kind="danger" busy={busy === 'stop'} onPress={() => control('stop', d)} style={{ flex: 1 }} />
                    </View>
                </Tile>
            ))}
            {zarizeni.data && devs.length === 0 && (
                <Tile sunk><Body soft style={{ fontSize: 14 }}>Na televizi není otevřený Jellyfin – otevři ho, ať jde film pustit odsud.</Body></Tile>
            )}

            <Tile>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Input style={{ flex: 1 }} placeholder="Máme doma…?" value={q} onChangeText={v => { setQ(v); if (!v) setFound(null); }} onSubmitEditing={search} returnKeyType="search" />
                    <Button title="Hledat" onPress={search} disabled={!q.trim()} busy={busy === 'hledat'} />
                </View>
                {found && (found.nalezeno.length ? found.nalezeno.map((i, n) => <Row key={i.id} item={i} n={n} />) : <Body soft style={{ marginTop: 10 }}>{found.info}</Body>)}
            </Tile>

            <ErrorBox error={novinky.error} onRetry={reload} />
            {!novinky.data && !novinky.error && <Loading />}
            {novinky.data && (
                <Tile>
                    <Label>Nově v Jellyfinu</Label>
                    {novinky.data.novinky.map((i, n) => <Row key={i.id} item={i} n={n} />)}
                </Tile>
            )}

            {chci.data && chci.data.filmy.length > 0 && (
                <Tile>
                    <Label>Chci vidět ({chci.data.pocet})</Label>
                    {chci.data.filmy.map((f, n) => (
                        <View key={f.tmdb_id} style={{ paddingVertical: 8, borderTopWidth: n ? 1 : 0, borderColor: t.line, flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Body style={{ flex: 1 }} numberOfLines={1}>{f.nazev}</Body>
                            <Body soft>{f.rok}{f.hodnoceni ? ` · ★ ${f.hodnoceni}` : ''}</Body>
                        </View>
                    ))}
                </Tile>
            )}
        </Screen>
    );
}
