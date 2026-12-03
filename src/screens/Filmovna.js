// Filmovna: hledání filmů (TMDB), seznam „Chci vidět“ a odkaz do webové Filmovny.
import { useEffect, useState } from 'react';
import { Alert, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { loadFilmovnaUrl, tool } from '../api';
import { useTheme } from '../theme';
import { Body, Button, Empty, ErrorBox, Icon, Input, Loading, Screen, Section, useLoad } from '../ui';

function Poster({ uri, width, label }) {
    const t = useTheme();
    const style = { width, height: width * 1.5, borderRadius: 8, backgroundColor: t.fill };
    if (!uri) return <View style={[style, { alignItems: 'center', justifyContent: 'center' }]}><Icon name="film-outline" size={26} color={t.soft} /></View>;
    return <Image source={{ uri }} style={style} resizeMode="cover" accessibilityLabel={label ? `Plakát: ${label}` : undefined} />;
}

export default function Filmovna({ toast }) {
    const t = useTheme();
    const chci = useLoad(() => tool('chci_videt'), []);
    const [webUrl, setWebUrl] = useState(null);
    const [q, setQ] = useState('');
    const [found, setFound] = useState(null);
    const [busy, setBusy] = useState(null);
    const [gridW, setGridW] = useState(0);

    useEffect(() => { loadFilmovnaUrl().then(setWebUrl); }, []);

    const openWeb = () => {
        if (!webUrl) return Alert.alert('Adresa Filmovny chybí', 'Nastav ji v Nastavení (ozubené kolečko), např. http://10.0.1.96:8787.');
        Linking.openURL(webUrl).catch(() => toast('Filmovnu se nepodařilo otevřít.'));
    };
    const search = async () => {
        if (!q.trim()) return;
        setBusy('hledat');
        try { setFound((await tool('film_info', { nazev: q.trim() })).vysledky || []); } catch (e) { toast(e.message); }
        setBusy(null);
    };
    const save = async f => {
        setBusy(f.tmdb_id);
        try {
            const r = await tool('ulozit_chci_videt', { tmdb_id: f.tmdb_id });
            toast(`Uloženo do Chci vidět: ${r.ulozeno?.nazev || f.nazev}`);
            setFound(list => list?.map(x => x.tmdb_id === f.tmdb_id ? { ...x, v_chci_videt: true } : x));
            chci.reload();
        } catch (e) { toast(e.message); }
        setBusy(null);
    };
    const remove = f => Alert.alert(`Odebrat „${f.nazev}“?`, 'Zmizí jen ze seznamu Chci vidět, žádné video se nemaže.', [
        { text: 'Zrušit', style: 'cancel' },
        { text: 'Odebrat', style: 'destructive', onPress: async () => {
            try {
                const r = await tool('odebrat_chci_videt', { tmdb_id: f.tmdb_id });
                toast(`Odebráno: ${r.odebrano}`);
                setFound(list => list?.map(x => x.tmdb_id === f.tmdb_id ? { ...x, v_chci_videt: false } : x));
                chci.reload();
            } catch (e) { toast(e.message); }
        } },
    ]);

    const films = chci.data?.filmy || [];
    const cols = 3, gap = 12;
    const cellW = gridW ? Math.floor((gridW - gap * (cols - 1)) / cols) : 0;

    return (
        <Screen title="Filmovna" onRefresh={chci.reload} refreshing={chci.loading && !!chci.data}
            right={<Pressable onPress={openWeb} style={st.headerBtn} accessibilityRole="link" accessibilityLabel="Otevřít webovou Filmovnu"><Icon name="open-outline" size={24} color={t.tint} /></Pressable>}>

            <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1, justifyContent: 'center' }}>
                    <Icon name="search" size={18} color={t.soft} style={{ position: 'absolute', left: 10, zIndex: 1 }} />
                    <Input style={{ paddingLeft: 34 }} placeholder="Hledat film" value={q} returnKeyType="search" onSubmitEditing={search}
                        onChangeText={v => { setQ(v); if (!v) setFound(null); }} accessibilityLabel="Hledat film" />
                </View>
                <Button title="Hledat" onPress={search} disabled={!q.trim()} busy={busy === 'hledat'} style={{ minHeight: 44 }} />
            </View>

            {found && (
                <Section title="Výsledky">
                    {found.length === 0 && <Empty icon="search-outline" text={`„${q}“ jsme nenašli. Zkus jiný nebo původní název.`} />}
                    {found.map((f, n) => (
                        <View key={f.tmdb_id}>
                            {n > 0 && <View style={[st.sep, { backgroundColor: t.sep }]} />}
                            <View style={{ flexDirection: 'row', gap: 14, padding: 14 }}>
                                <Poster uri={f.plakat} width={78} label={f.nazev} />
                                <View style={{ flex: 1, gap: 4 }}>
                                    <Text style={{ fontSize: 17, fontWeight: '600', color: t.ink }}>{f.nazev}</Text>
                                    <Text style={{ fontSize: 14, color: t.soft }}>
                                        {[f.rok, f.hodnoceni && `★ ${f.hodnoceni}`, f.delka_min && `${f.delka_min} min`].filter(Boolean).join(' · ')}
                                    </Text>
                                    {f.zanry && <Text style={{ fontSize: 14, color: t.soft }} numberOfLines={1}>{f.zanry.join(', ')}</Text>}
                                    {f.o_cem ? <Text style={{ fontSize: 14, lineHeight: 19, color: t.ink }} numberOfLines={3}>{f.o_cem}</Text> : null}
                                    <View style={{ flexDirection: 'row', marginTop: 4 }}>
                                        {f.v_chci_videt
                                            ? <Button title="V Chci vidět" icon="checkmark" small kind="plain" onPress={() => remove(f)} accessibilityLabel={`${f.nazev} je v Chci vidět, klepnutím odebereš`} />
                                            : <Button title="Chci vidět" icon="bookmark-outline" small kind="secondary" busy={busy === f.tmdb_id} onPress={() => save(f)} />}
                                    </View>
                                </View>
                            </View>
                        </View>
                    ))}
                </Section>
            )}

            <ErrorBox error={chci.error} onRetry={chci.reload} />
            {!chci.data && !chci.error && <Loading />}
            {chci.data && (
                <View>
                    <View style={st.head}>
                        <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: '700', color: t.ink }}>Chci vidět</Text>
                        <Text style={{ fontSize: 15, color: t.soft }}>{chci.data.pocet}</Text>
                    </View>
                    {films.length === 0
                        ? <View style={{ backgroundColor: t.card, borderRadius: 14 }}><Empty icon="bookmark-outline" text="Zatím nic. Najdi film nahoře a ulož si ho." /></View>
                        : (
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }} onLayout={e => setGridW(e.nativeEvent.layout.width)}>
                                {cellW > 0 && films.map(f => (
                                    <Pressable key={f.tmdb_id} onLongPress={() => remove(f)} onPress={() => remove(f)} style={({ pressed }) => [{ width: cellW, opacity: pressed ? 0.7 : 1 }]}
                                        accessibilityRole="button" accessibilityLabel={`${f.nazev}${f.rok ? `, ${f.rok}` : ''}`} accessibilityHint="Nabídne odebrání ze seznamu">
                                        <Poster uri={f.plakat} width={cellW} label={f.nazev} />
                                        <Text style={{ fontSize: 13, fontWeight: '600', color: t.ink, marginTop: 6 }} numberOfLines={2}>{f.nazev}</Text>
                                        <Text style={{ fontSize: 12, color: t.soft }}>{[f.rok, f.hodnoceni && `★ ${f.hodnoceni}`].filter(Boolean).join(' · ')}</Text>
                                    </Pressable>
                                ))}
                            </View>
                        )}
                </View>
            )}

            <Section footer="Stahování filmů a seriálů dělej ve webové Filmovně (doma nebo přes Tailscale)." padded>
                <Body style={{ fontWeight: '600' }}>Webová Filmovna</Body>
                <Body soft style={{ fontSize: 15, marginTop: 2 }}>{webUrl || 'Adresa není nastavená – doplň ji v Nastavení.'}</Body>
                <Button title="Otevřít Filmovnu" icon="open-outline" kind="secondary" onPress={openWeb} style={{ marginTop: 12 }} />
            </Section>
        </Screen>
    );
}

const st = StyleSheet.create({
    headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    sep: { height: StyleSheet.hairlineWidth, marginLeft: 106 },
    head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 4, marginBottom: 10 },
});
