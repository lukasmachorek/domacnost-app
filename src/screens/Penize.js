// Peníze: kolik ještě můžu utratit, na co šly peníze (100 kachlíků), nezaplacené, zápis útraty,
// všechny položky měsíce a splátky.
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { tool } from '../api';
import { kc, monthName, shiftMonth, thisMonth, useTheme } from '../theme';
import { Body, Button, Chip, Empty, ErrorBox, Icon, Input, Loading, Row, Screen, Section, Tile, useLoad } from '../ui';

const parseAmount = s => Number(String(s).replace(/\s/g, '').replace(',', '.'));

export default function Penize({ toast }) {
    const [mesic, setMesic] = useState(thisMonth());
    const prehled = useLoad(() => tool('prehled_mesice', { mesic, polozky: true }), [mesic]);
    const kategorie = useLoad(() => tool('seznam_kategorii'), []);
    const splatky = useLoad(() => tool('splatky'), []);
    const [filter, setFilter] = useState(null); // vybraná kategorie v grafu
    const d = prehled.data;
    const reloadAll = () => { prehled.reload(); splatky.reload(); };

    return (
        <Screen title="Peníze" onRefresh={reloadAll} refreshing={prehled.loading && !!d}>
            <MonthPicker mesic={mesic} onChange={m => { setFilter(null); setMesic(m); }} />
            <ErrorBox error={prehled.error} onRetry={prehled.reload} />
            {!d && !prehled.error && <Loading />}
            {d && <>
                <Hero d={d} />
                <Kachliky kategorie={d.utraty_podle_kategorii} filter={filter} onFilter={setFilter} />
                <Nezaplacene d={d} mesic={mesic} toast={toast} onDone={prehled.reload} />
                <Utrata mesic={mesic} kategorie={kategorie.data?.kategorie || []} toast={toast} onDone={prehled.reload} />
                <Polozky polozky={d.polozky} filter={filter} onClear={() => setFilter(null)} />
            </>}
            <Splatky load={splatky} mesic={mesic} toast={toast} onDone={reloadAll} />
            {d?.poznamka && <Body soft style={{ textAlign: 'center', fontSize: 15 }}>{d.poznamka}</Body>}
        </Screen>
    );
}

function MonthPicker({ mesic, onChange }) {
    const t = useTheme();
    const now = mesic === thisMonth();
    return (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable onPress={() => onChange(shiftMonth(mesic, -1))} style={st.navBtn} accessibilityRole="button" accessibilityLabel="Předchozí měsíc">
                <Icon name="chevron-back" color={t.tint} />
            </Pressable>
            <Pressable onPress={() => onChange(thisMonth())} accessibilityRole="button" accessibilityHint="Přejde na tento měsíc" style={{ alignItems: 'center', paddingVertical: 6 }}>
                <Text style={{ fontSize: 17, fontWeight: '600', color: t.ink }}>{monthName(mesic)}</Text>
                {!now && <Text style={{ fontSize: 13, color: t.tint, marginTop: 1 }}>Zpět na tento měsíc</Text>}
            </Pressable>
            <Pressable onPress={() => onChange(shiftMonth(mesic, 1))} style={st.navBtn} accessibilityRole="button" accessibilityLabel="Další měsíc">
                <Icon name="chevron-forward" color={t.tint} />
            </Pressable>
        </View>
    );
}

function Stat({ label, value, color }) {
    const t = useTheme();
    return (
        <View style={{ flex: 1, minWidth: '45%' }}>
            <Text style={{ fontSize: 13, color: t.soft }}>{label}</Text>
            <Text style={{ fontSize: 17, fontWeight: '600', color: color || t.ink, fontVariant: ['tabular-nums'] }}>{kc(value)}</Text>
        </View>
    );
}

function Hero({ d }) {
    const t = useTheme();
    const left = d.zustatek_po_zaplaceni_vseho;
    const vydaje = d.zaplacene_ocekavane + d.neocekavane;
    return (
        <Tile>
            <Text style={{ fontSize: 15, color: t.soft }}>Ještě můžu utratit</Text>
            <Text accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1}
                style={{ fontSize: 44, fontWeight: '700', letterSpacing: -0.5, color: left < 0 ? t.danger : t.ink, fontVariant: ['tabular-nums'], marginTop: 2 }}>
                {kc(left)}
            </Text>
            <Text style={{ fontSize: 13, color: t.soft, marginTop: 2 }}>
                {left < 0 ? 'Po zaplacení všeho budeš v mínusu.' : 'Po zaplacení všeho, co ještě zbývá.'}
            </Text>
            <View style={[st.sep, { backgroundColor: t.sep }]} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
                <Stat label="Příjmy" value={d.prijmy} color={t.positive} />
                <Stat label="Výdaje" value={vydaje} />
                <Stat label="Spoření" value={d.sporeni} />
                <Stat label="Zbývá zaplatit" value={d.zbyva_zaplatit_celkem} color={d.zbyva_zaplatit_celkem ? t.tint : t.positive} />
            </View>
        </Tile>
    );
}

/** 100 kachlíků = 100 % útrat; rozdělení metodou největších zbytků, ať jich je vždy přesně 100. */
function splitTiles(cats) {
    const total = cats.reduce((s, k) => s + k.utraceno, 0);
    if (!total) return [];
    const raw = cats.map(k => ({ k, exact: k.utraceno / total * 100 }));
    raw.forEach(r => { r.n = Math.floor(r.exact); });
    let rest = 100 - raw.reduce((s, r) => s + r.n, 0);
    [...raw].sort((a, b) => (b.exact - b.n) - (a.exact - a.n)).forEach(r => { if (rest > 0) { r.n++; rest--; } });
    return raw.flatMap(r => Array.from({ length: r.n }, () => r.k));
}

function Kachliky({ kategorie, filter, onFilter }) {
    const t = useTheme();
    const tiles = useMemo(() => splitTiles(kategorie), [kategorie]);
    const [w, setW] = useState(0);
    const cell = w ? Math.floor((w - 9 * 3) / 10) : 0;
    const total = kategorie.reduce((s, k) => s + k.utraceno, 0);
    if (!kategorie.length) return (
        <Section title="Na co šly peníze"><Empty icon="grid-outline" text="Tenhle měsíc zatím nic zaplaceno." /></Section>
    );
    return (
        <Section title="Na co šly peníze" footer="100 kachlíků = všechny zaplacené výdaje. Klepni na kategorii a uvidíš její platby.">
            <View style={{ padding: 16 }} accessibilityLabel={`Útraty celkem ${kc(total)}, podle kategorií`}>
                <View style={st.grid} onLayout={e => setW(Math.min(e.nativeEvent.layout.width, 360))}>
                    {cell > 0 && tiles.map((k, i) => (
                        <View key={i} style={[st.cell, { width: cell, height: cell, backgroundColor: k.barva || t.neutral, opacity: filter && filter !== k.kategorie ? 0.18 : 1 }]} />
                    ))}
                </View>
            </View>
            {kategorie.map((k, n) => (
                <Row key={k.kategorie} divider
                    left={<View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: k.barva || t.neutral, marginLeft: 6, marginRight: 6 }} />}
                    title={k.kategorie} titleStyle={filter === k.kategorie ? { fontWeight: '600' } : null}
                    right={<Text style={{ fontSize: 15, color: t.soft, fontVariant: ['tabular-nums'] }}>{kc(k.utraceno)} · {k.podil_procent} %</Text>}
                    onPress={() => onFilter(filter === k.kategorie ? null : k.kategorie)}
                    accessibilityLabel={`${k.kategorie}, ${kc(k.utraceno)}, ${k.podil_procent} procent`}
                    accessibilityHint={filter === k.kategorie ? 'Zruší výběr' : 'Ukáže platby této kategorie'} />
            ))}
        </Section>
    );
}

function Nezaplacene({ d, mesic, toast, onDone }) {
    const [paying, setPaying] = useState(null);
    const zaplatit = item => Alert.alert(`Zaplaceno: ${item.popis}?`, `Zapíšu ${kc(item.zbyva_zaplatit)} jako zaplacené (${monthName(mesic)}).`, [
        { text: 'Zrušit', style: 'cancel' },
        { text: 'Zaplaceno', onPress: async () => {
            setPaying(item.popis);
            try {
                const r = await tool('oznacit_zaplaceno', { popis: item.popis, mesic, castka: item.planovano });
                toast(r.info || `Zaplaceno: ${r.zaplaceno.popis}, ${kc(r.zaplaceno.castka)}`, true);
                onDone();
            } catch (e) { toast(e.message); }
            setPaying(null);
        } },
    ]);
    return (
        <Section title="Ještě zaplatit">
            {d.nezaplaceno.length === 0 && <Empty icon="checkmark-circle-outline" text="Všechno je zaplacené." />}
            {d.nezaplaceno.map((i, n) => (
                <Row key={`${i.popis}-${n}`} divider={n > 0} title={i.popis}
                    subtitle={`${kc(i.zbyva_zaplatit)}${i.kategorie && i.kategorie !== 'Bez kategorie' ? ` · ${i.kategorie}` : ''}`}
                    right={<Button title="Zaplaceno" small kind="secondary" busy={paying === i.popis} onPress={() => zaplatit(i)} />} />
            ))}
        </Section>
    );
}

function Utrata({ mesic, kategorie, toast, onDone }) {
    const [popis, setPopis] = useState('');
    const [castka, setCastka] = useState('');
    const [kat, setKat] = useState(null);
    const [busy, setBusy] = useState(false);
    const amount = parseAmount(castka);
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
        <Section title="Zapsat útratu" padded>
            <View style={{ flexDirection: 'row', gap: 8 }}>
                <Input style={{ flex: 2 }} placeholder="Albert, kino…" value={popis} onChangeText={setPopis} returnKeyType="next" accessibilityLabel="Za co" />
                <Input style={{ flex: 1 }} placeholder="Kč" value={castka} onChangeText={setCastka} keyboardType="decimal-pad" accessibilityLabel="Částka v korunách" />
            </View>
            {kategorie.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                    {kategorie.map(k => <Chip key={k} title={k} active={kat === k} onPress={() => setKat(kat === k ? null : k)} />)}
                </View>
            )}
            <Button title="Zapsat" onPress={save} disabled={!valid} busy={busy} style={{ marginTop: 12 }} />
        </Section>
    );
}

const GROUPS = [
    { key: 'prijem', title: 'Příjmy', icon: 'arrow-down-circle' },
    { key: 'ocekavany', title: 'Očekávané výdaje', icon: 'calendar' },
    { key: 'neocekavany', title: 'Neočekávané výdaje', icon: 'bag-handle' },
    { key: 'sporeni', title: 'Spoření', icon: 'shield-checkmark' },
];

function Polozky({ polozky = {}, filter, onClear }) {
    const t = useTheme();
    const [open, setOpen] = useState({});
    const groups = GROUPS.map(g => {
        const all = polozky[g.key] || [];
        const items = filter ? all.filter(i => i.kategorie === filter && i.zaplaceno > 0) : all;
        const sum = items.reduce((s, i) => s + (Number(i.zaplaceno) || 0), 0);
        return { ...g, items, sum };
    }).filter(g => !filter || g.items.length);
    const count = groups.reduce((s, g) => s + g.items.length, 0);

    return (
        <Section title={filter ? `Platby: ${filter}` : 'Všechny položky'}
            right={filter ? <Button title="Zrušit výběr" small kind="plain" onPress={onClear} /> : null}>
            {count === 0 && <Empty icon="document-text-outline" text="Tenhle měsíc zatím žádné položky." />}
            {groups.map((g, gi) => {
                const isOpen = filter || open[g.key];
                return (
                    <View key={g.key}>
                        <Row divider={gi > 0} left={<Icon name={g.icon} color={t.tint} />} title={g.title}
                            subtitle={`${g.items.length} ${g.items.length === 1 ? 'položka' : g.items.length >= 2 && g.items.length <= 4 ? 'položky' : 'položek'}`}
                            right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text style={{ fontSize: 17, color: t.ink, fontVariant: ['tabular-nums'] }}>{kc(g.sum)}</Text>
                                {!filter && <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={t.soft} />}
                            </View>}
                            onPress={filter ? undefined : () => setOpen(o => ({ ...o, [g.key]: !o[g.key] }))}
                            accessibilityHint={filter ? undefined : isOpen ? 'Sbalí seznam' : 'Rozbalí seznam'} />
                        {isOpen && g.items.map((i, n) => {
                            const planned = g.key === 'ocekavany' && i.plan > 0;
                            const unpaid = planned && i.zaplaceno < i.plan;
                            return (
                                <View key={`${i.popis}-${n}`}>
                                    <View style={[st.sep, { backgroundColor: t.sep, marginLeft: 56, marginVertical: 0 }]} />
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 56, paddingRight: 16, paddingVertical: 9 }}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ fontSize: 16, color: t.ink }}>{i.popis}</Text>
                                            {(i.kategorie && i.kategorie !== 'Bez kategorie') || planned ? (
                                                <Text style={{ fontSize: 13, color: t.soft, marginTop: 1 }}>
                                                    {[i.kategorie !== 'Bez kategorie' && i.kategorie, planned && `plán ${kc(i.plan)}`].filter(Boolean).join(' · ')}
                                                </Text>
                                            ) : null}
                                        </View>
                                        <Text style={{ fontSize: 16, color: unpaid ? t.soft : t.ink, fontVariant: ['tabular-nums'] }}>
                                            {unpaid && !i.zaplaceno ? 'nezaplaceno' : kc(i.zaplaceno)}
                                        </Text>
                                    </View>
                                </View>
                            );
                        })}
                    </View>
                );
            })}
        </Section>
    );
}

function Splatky({ load, mesic, toast, onDone }) {
    const t = useTheme();
    const [open, setOpen] = useState(null);
    const [castka, setCastka] = useState('');
    const [busy, setBusy] = useState(false);
    const list = load.data?.splatky || [];

    const start = s => { setOpen(open === s.nazev ? null : s.nazev); setCastka(s.posledni_splatka ? String(Math.min(s.posledni_splatka, s.zbyva)) : ''); };
    const pay = async s => {
        const amount = parseAmount(castka);
        setBusy(true);
        try {
            const r = await tool('zapsat_splatku', { nazev: s.nazev, castka: amount, mesic });
            toast(`Splaceno: ${r.splaceno.nazev}, ${kc(r.splaceno.castka)} · zbývá ${kc(r.splaceno.zbyva)}`, true);
            setOpen(null); setCastka('');
            onDone();
        } catch (e) { toast(e.message); }
        setBusy(false);
    };

    if (load.error) return <ErrorBox error={load.error} onRetry={load.reload} />;
    if (!load.data) return null;
    return (
        <Section title="Splátky" right={list.length ? <Text style={{ fontSize: 15, color: t.soft }}>zbývá {kc(load.data.zbyva_celkem)}</Text> : null}
            footer={list.length ? `Splátka se zapíše i do výdajů za ${monthName(mesic)}.` : undefined}>
            {list.length === 0 && <Empty icon="checkmark-done-outline" text="Nic nesplácíš." />}
            {list.map((s, n) => {
                const pct = s.celkem ? Math.min(100, s.splaceno / s.celkem * 100) : 0;
                const amount = parseAmount(castka);
                const done = s.zbyva <= 0;
                return (
                    <View key={s.nazev}>
                        {n > 0 && <View style={[st.sep, { backgroundColor: t.sep, marginLeft: 16, marginVertical: 0 }]} />}
                        <View style={{ padding: 16, gap: 8 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 17, color: t.ink }}>{s.nazev}</Text>
                                    <Text style={{ fontSize: 15, color: done ? t.positive : t.soft, marginTop: 1, fontVariant: ['tabular-nums'] }}>
                                        {done ? 'Splaceno celé' : `zbývá ${kc(s.zbyva)} z ${kc(s.celkem)}`}
                                    </Text>
                                </View>
                                {!done && <Button title={open === s.nazev ? 'Zavřít' : 'Splatit'} small kind="secondary" onPress={() => start(s)} />}
                            </View>
                            <View style={{ height: 8, borderRadius: 4, backgroundColor: t.fill, overflow: 'hidden' }}
                                accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
                                <View style={{ height: 8, width: `${pct}%`, backgroundColor: done ? t.positive : t.tint, borderRadius: 4 }} />
                            </View>
                            {open === s.nazev && (
                                <View style={{ gap: 10, marginTop: 4 }}>
                                    <Input placeholder="Kolik teď splácíš (Kč)" value={castka} onChangeText={setCastka} keyboardType="decimal-pad" autoFocus accessibilityLabel="Částka splátky" />
                                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                        {s.posledni_splatka ? <Chip title={`Jako minule (${kc(s.posledni_splatka)})`} onPress={() => setCastka(String(Math.min(s.posledni_splatka, s.zbyva)))} /> : null}
                                        <Chip title={`Celý zbytek (${kc(s.zbyva)})`} onPress={() => setCastka(String(s.zbyva))} />
                                    </View>
                                    <Button title={amount > 0 ? `Zapsat splátku ${kc(amount)}` : 'Zapsat splátku'} disabled={!(amount > 0)} busy={busy} onPress={() => pay(s)} />
                                </View>
                            )}
                        </View>
                    </View>
                );
            })}
        </Section>
    );
}

const st = StyleSheet.create({
    navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    sep: { height: StyleSheet.hairlineWidth, marginVertical: 14 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, alignSelf: 'center', width: '100%', maxWidth: 360 },
    cell: { borderRadius: 3 },
});
