// Domácnost – aplikace pro iPhone. Data bere z Asistenta Domácnosti na Raspberry Pi.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ExpoLinking from 'expo-linking';
import * as Haptics from 'expo-haptics';
import { forgetAddress, loadAddress, loadFilmovnaUrl, loadShortcutName, parseAddress, saveAddress, saveFilmovnaUrl, saveShortcutName, tool } from './src/api';
import { syncReminders } from './src/reminders';
import { useTheme } from './src/theme';
import { Body, Button, Icon, Input, Row, Screen, Section, SettingsContext } from './src/ui';
import Penize from './src/screens/Penize';
import Nakup from './src/screens/Nakup';
import Pripominky from './src/screens/Pripominky';
import Filmovna from './src/screens/Filmovna';

// Tlačítko s mikrofonem spustí zkratku z Nastavení (ta otevře aplikaci Claude).
// Bez zkratky otevře nový chat – odkazy /new iPhone posílá rovnou do aplikace Claude, odkazy na projekt ne.
const CLAUDE_URL = 'https://claude.ai/new';
const PROJECT_URL = 'https://claude.ai/project/01a232e8-ed2a-7494-9ea6-c4a67ce9dbbb';
const shortcutUrl = name => `shortcuts://run-shortcut?name=${encodeURIComponent(name)}`;
async function openAssistant() {
    const name = await loadShortcutName();
    return Linking.openURL(name ? shortcutUrl(name) : CLAUDE_URL);
}

const TABS = [
    { key: 'penize', title: 'Peníze', icon: 'wallet', C: Penize },
    { key: 'nakup', title: 'Nákup', icon: 'cart', C: Nakup },
    { key: 'pripominky', title: 'Připomínky', icon: 'alarm', C: Pripominky },
    { key: 'filmovna', title: 'Filmovna', icon: 'film', C: Filmovna },
];

export default function App() {
    return (
        <SafeAreaProvider>
            <Main />
        </SafeAreaProvider>
    );
}

function Main() {
    const t = useTheme();
    const [address, setAddress] = useState(undefined); // undefined = načítám, null = nenastaveno
    const [tab, setTab] = useState('penize');
    const [settings, setSettings] = useState(false);
    const [rev, setRev] = useState(0); // po „Vrátit“ znovu načíst obrazovku
    const [toastState, setToast] = useState(null);
    const fade = useRef(new Animated.Value(0)).current;
    const timer = useRef(null);

    const toast = useCallback((text, undoable = false) => {
        clearTimeout(timer.current);
        setToast({ text, undoable, id: Date.now() });
        Haptics.notificationAsync(undoable ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
        Animated.timing(fade, { toValue: 1, duration: 150, useNativeDriver: true }).start();
        timer.current = setTimeout(() => Animated.timing(fade, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => setToast(null)), undoable ? 6000 : 4500);
    }, [fade]);

    const undo = async () => {
        setToast(null);
        try { const r = await tool('vratit_posledni_zmenu'); toast(`Vráceno: ${r.vraceno}`); setRev(x => x + 1); }
        catch (e) { toast(e.message); }
    };

    // Adresa asistenta: z úložiště, nebo z odkazu domacnost://pripojit?adresa=…
    const handleUrl = useCallback(async url => {
        if (!url) return;
        const { queryParams } = ExpoLinking.parse(url);
        const a = parseAddress(queryParams?.adresa);
        if (a) { await saveAddress(a); setAddress(a); }
    }, []);
    useEffect(() => {
        loadAddress().then(a => setAddress(a || null));
        Linking.getInitialURL().then(handleUrl);
        const sub = Linking.addEventListener('url', e => handleUrl(e.url));
        return () => sub.remove();
    }, [handleUrl]);

    // Při každém otevření aplikace přenést připomínky od Clauda do Apple Připomínek.
    useEffect(() => {
        if (!address) return;
        const run = () => syncReminders().then(n => n && toast(`Do Připomínek přeneseno: ${n}`)).catch(() => {});
        run();
        const sub = AppState.addEventListener('change', s => s === 'active' && run());
        return () => sub.remove();
    }, [address, toast]);

    const openClaude = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        openAssistant().catch(() => toast('Zkratku ani Claude se nepodařilo otevřít.'));
    };

    if (address === undefined) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
    if (!address) return <Setup onDone={setAddress} />;

    const Active = TABS.find(x => x.key === tab)?.C;
    return (
        <SettingsContext.Provider value={settings ? null : () => setSettings(true)}>
            <View style={{ flex: 1, backgroundColor: t.bg }}>
                <StatusBar style="auto" />
                <SafeAreaView edges={['top']} style={{ flex: 1 }}>
                    {settings ? <Settings onClose={() => setSettings(false)} onForget={() => { setSettings(false); setAddress(null); }} toast={toast} /> : <Active key={`${tab}-${rev}`} toast={toast} />}
                </SafeAreaView>

                {toastState && (
                    <Animated.View style={[st.toast, { backgroundColor: t.ink, opacity: fade, bottom: 168 }]} accessibilityLiveRegion="polite">
                        <Text style={{ color: t.bg, flex: 1, fontSize: 15, lineHeight: 20 }}>{toastState.text}</Text>
                        {toastState.undoable && (
                            <Pressable onPress={undo} hitSlop={12} accessibilityRole="button">
                                <Text style={{ color: t.bg, fontWeight: '700', fontSize: 15 }}>Vrátit</Text>
                            </Pressable>
                        )}
                    </Animated.View>
                )}

                {!settings && (
                    <Pressable onPress={openClaude} accessibilityRole="button" accessibilityLabel="Mluvit s asistentem" accessibilityHint="Spustí zkratku s Claudem"
                        style={({ pressed }) => [st.mic, { backgroundColor: t.tint, bottom: 96, transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
                        <Icon name="mic" size={28} color={t.onTint} />
                    </Pressable>
                )}

                <TabBar tab={settings ? null : tab} onTab={k => { setSettings(false); setTab(k); }} />
            </View>
        </SettingsContext.Provider>
    );
}

function TabBar({ tab, onTab }) {
    const t = useTheme();
    const insets = useSafeAreaInsets();
    return (
        <View accessibilityRole="tablist" style={[st.bar, { backgroundColor: t.bar, borderTopColor: t.barBorder, paddingBottom: Math.max(insets.bottom, 8) }]}>
            {TABS.map(x => {
                const on = tab === x.key;
                return (
                    <Pressable key={x.key} onPress={() => { Haptics.selectionAsync(); onTab(x.key); }} style={st.tabBtn}
                        accessibilityRole="tab" accessibilityLabel={x.title} accessibilityState={{ selected: on }}>
                        <Icon name={on ? x.icon : `${x.icon}-outline`} size={25} color={on ? t.tint : t.inactive} />
                        <Text style={{ fontSize: 11, fontWeight: '600', color: on ? t.tint : t.inactive, marginTop: 2 }}>{x.title}</Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

function Setup({ onDone }) {
    const t = useTheme();
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const connect = async () => {
        const a = parseAddress(text);
        if (!a) return Alert.alert('Tohle není adresa asistenta', 'Vlož celou adresu konektoru: https://rpi-1…ts.net/<tajný klíč>/mcp');
        setBusy(true);
        await saveAddress(a);
        try { await tool('nakupni_seznam'); onDone(a); }
        catch (e) { await forgetAddress(); Alert.alert('Nepodařilo se spojit', e.message); }
        setBusy(false);
    };
    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
            <StatusBar style="auto" />
            <Screen title="Domácnost">
                <Section title="Spojení s asistentem" footer="Uloží se bezpečně jen v tomhle telefonu." padded>
                    <Body>Vlož adresu Asistenta Domácnosti – stejnou, jakou má konektor v Claude.</Body>
                    <Input style={{ marginTop: 12 }} placeholder="https://rpi-1…ts.net/…/mcp" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
                    <Button title="Spojit" onPress={connect} disabled={!text.trim()} busy={busy} style={{ marginTop: 12 }} />
                </Section>
            </Screen>
        </SafeAreaView>
    );
}

function Settings({ onClose, onForget, toast }) {
    const t = useTheme();
    const [film, setFilm] = useState('');
    const [zkratka, setZkratka] = useState('');
    useEffect(() => { loadFilmovnaUrl().then(u => setFilm(u || '')); loadShortcutName().then(n => setZkratka(n || '')); }, []);
    const saveZkratka = async () => { const n = await saveShortcutName(zkratka); setZkratka(n || ''); toast(n ? `Mikrofon spustí zkratku „${n}“.` : 'Mikrofon otevře nový chat v Claude.'); };
    const saveFilm = async () => { const u = await saveFilmovnaUrl(film); setFilm(u || ''); toast(u ? 'Adresa Filmovny uložena.' : 'Adresa Filmovny smazána.'); };
    return (
        <Screen title="Nastavení" right={<Button title="Hotovo" small kind="plain" onPress={onClose} />}>
            <Section title="Mikrofon" footer="Napiš přesný název zkratky z aplikace Zkratky – mikrofon ji spustí. Když necháš prázdné, otevře se nový chat v aplikaci Claude." padded>
                <Input placeholder="Název zkratky" value={zkratka} onChangeText={setZkratka} autoCorrect={false} onSubmitEditing={saveZkratka} accessibilityLabel="Název zkratky pro mikrofon" />
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                    <Button title="Uložit" kind="secondary" onPress={saveZkratka} style={{ flex: 1 }} />
                    <Button title="Vyzkoušet" icon="mic" kind="plain" onPress={() => openAssistant().catch(() => toast('Zkratku se nepodařilo spustit.'))} style={{ flex: 1 }} />
                </View>
            </Section>
            <Section title="Asistent">
                <Row left={<Icon name="folder-open" color={t.tint} />} title="Projekt Domácnost" subtitle="Otevře se v Safari" onPress={() => Linking.openURL(PROJECT_URL)} right={<Icon name="chevron-forward" size={18} color={t.soft} />} />
            </Section>
            <Section title="Filmovna" footer="Např. http://10.0.1.96:8787. Funguje doma na Wi-Fi nebo se zapnutým Tailscale." padded>
                <Input placeholder="Adresa webové Filmovny" value={film} onChangeText={setFilm} autoCapitalize="none" autoCorrect={false} keyboardType="url" onSubmitEditing={saveFilm} />
                <Button title="Uložit" kind="secondary" onPress={saveFilm} style={{ marginTop: 10 }} />
            </Section>
            <Section title="Mimo domov" padded>
                <Body soft>Aplikace funguje kdekoli s internetem, Tailscale k ní není potřeba. Na Filmovnu a Jellyfin mimo domov si v aplikaci Tailscale zapni „VPN na vyžádání“.</Body>
            </Section>
            <Section title="Spojení" footer="Aplikace je spojená s Asistentem Domácnosti.">
                <Row title="Odpojit aplikaci" titleStyle={{ color: t.danger }} onPress={() => Alert.alert('Odpojit aplikaci?', 'Pak bude potřeba znovu vložit adresu asistenta.', [
                    { text: 'Zrušit', style: 'cancel' },
                    { text: 'Odpojit', style: 'destructive', onPress: async () => { await forgetAddress(); onForget(); } },
                ])} />
            </Section>
        </Screen>
    );
}

const st = StyleSheet.create({
    bar: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth },
    tabBtn: { flex: 1, alignItems: 'center', minHeight: 48, justifyContent: 'center' },
    mic: { position: 'absolute', right: 20, width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
    toast: { position: 'absolute', left: 16, right: 16, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
