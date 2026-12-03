// Domácnost – aplikace pro iPhone. Data bere z Asistenta Domácnosti na Raspberry Pi.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ExpoLinking from 'expo-linking';
import * as Haptics from 'expo-haptics';
import { forgetAddress, loadAddress, parseAddress, saveAddress, tool } from './src/api';
import { syncReminders } from './src/reminders';
import { useTheme } from './src/theme';
import { Body, Button, Input, Label, Screen, Tile } from './src/ui';
import Penize from './src/screens/Penize';
import Nakup from './src/screens/Nakup';
import Pripominky from './src/screens/Pripominky';
import Filmy from './src/screens/Filmy';

// Odkaz, který otevře Claude (aplikaci, pokud je nainstalovaná). Dá se změnit v Nastavení.
const CLAUDE_URL = 'https://claude.ai/new';

const TABS = [
    { key: 'penize', title: 'Peníze', icon: '₭', C: Penize },
    { key: 'nakup', title: 'Nákup', icon: '☑', C: Nakup },
    { key: 'mic', title: 'Asistent', icon: '🎙' },
    { key: 'pripominky', title: 'Připomínky', icon: '⏰', C: Pripominky },
    { key: 'filmy', title: 'Filmy', icon: '▶', C: Filmy },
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

    if (address === undefined) return <View style={{ flex: 1, backgroundColor: t.grout }} />;
    if (!address) return <Setup onDone={setAddress} />;

    const Active = TABS.find(x => x.key === tab)?.C;
    return (
        <View style={{ flex: 1, backgroundColor: t.grout }}>
            <StatusBar style="auto" />
            <SafeAreaView edges={['top']} style={{ flex: 1 }}>
                {settings ? <Settings onClose={() => setSettings(false)} onForget={() => { setSettings(false); setAddress(null); }} /> : <Active key={`${tab}-${rev}`} toast={toast} />}
                {!settings && (
                    <Pressable onPress={() => setSettings(true)} hitSlop={12} style={st.gear} accessibilityLabel="Nastavení">
                        <Text style={{ fontSize: 22, color: t.railSoft }}>⚙︎</Text>
                    </Pressable>
                )}
            </SafeAreaView>

            {toastState && (
                <Animated.View style={[st.toast, { backgroundColor: t.primary, opacity: fade, bottom: 100 }]}>
                    <Text style={{ color: t.onPrimary, flex: 1, fontSize: 15 }}>{toastState.text}</Text>
                    {toastState.undoable && <Pressable onPress={undo} hitSlop={10}><Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 15 }}>Vrátit</Text></Pressable>}
                </Animated.View>
            )}

            <TabBar tab={settings ? null : tab} onTab={k => {
                if (k === 'mic') return Linking.openURL(CLAUDE_URL).catch(() => toast('Claude se nepodařilo otevřít.'));
                setSettings(false); setTab(k);
            }} />
        </View>
    );
}

function TabBar({ tab, onTab }) {
    const t = useTheme();
    const insets = useSafeAreaInsets();
    return (
        <View style={[st.bar, { backgroundColor: t.rail, paddingBottom: Math.max(insets.bottom, 10) }]}>
            {TABS.map(x => x.key === 'mic' ? (
                <Pressable key={x.key} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); onTab(x.key); }} accessibilityLabel="Mluvit s asistentem (otevře Claude)" style={[st.mic, { backgroundColor: t.accent }]}>
                    <Text style={{ fontSize: 26 }}>🎙</Text>
                </Pressable>
            ) : (
                <Pressable key={x.key} onPress={() => { Haptics.selectionAsync(); onTab(x.key); }} style={st.tabBtn} accessibilityRole="tab" accessibilityState={{ selected: tab === x.key }}>
                    <Text style={{ fontSize: 20, color: tab === x.key ? t.railInk : t.railSoft }}>{x.icon}</Text>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: tab === x.key ? t.railInk : t.railSoft, marginTop: 2 }}>{x.title}</Text>
                </Pressable>
            ))}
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
        <SafeAreaView style={{ flex: 1, backgroundColor: t.grout }}>
            <StatusBar style="auto" />
            <Screen title="Domácnost">
                <Tile>
                    <Label>Spojení s asistentem</Label>
                    <Body>Vlož adresu Asistenta Domácnosti – stejnou, jakou má konektor v Claude. Uloží se bezpečně jen v tomhle telefonu.</Body>
                    <Input style={{ marginTop: 12 }} placeholder="https://rpi-1…ts.net/…/mcp" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
                    <Button title="Spojit" onPress={connect} disabled={!text.trim()} busy={busy} style={{ marginTop: 12 }} />
                </Tile>
            </Screen>
        </SafeAreaView>
    );
}

function Settings({ onClose, onForget }) {
    return (
        <Screen title="Nastavení" right={<Button title="Hotovo" small kind="secondary" onPress={onClose} />}>
            <Tile>
                <Label>Hlas</Label>
                <Body>Tlačítko 🎙 otevře Claude. Mluv s ním v projektu „Domácnost“ – umí všechno, co tahle aplikace, a víc.</Body>
            </Tile>
            <Tile>
                <Label>Mimo domov</Label>
                <Body>Aplikace funguje kdekoli s internetem, Tailscale k ní není potřeba. Na filmy z Jellyfinu mimo domov si v aplikaci Tailscale zapni „VPN na vyžádání“.</Body>
            </Tile>
            <Tile>
                <Label>Spojení</Label>
                <Body soft>Aplikace je spojená s Asistentem Domácnosti.</Body>
                <Button title="Odpojit" kind="danger" style={{ marginTop: 12 }} onPress={() => Alert.alert('Odpojit aplikaci?', 'Pak bude potřeba znovu vložit adresu asistenta.', [
                    { text: 'Zrušit', style: 'cancel' },
                    { text: 'Odpojit', style: 'destructive', onPress: async () => { await forgetAddress(); onForget(); } },
                ])} />
            </Tile>
        </Screen>
    );
}

const st = StyleSheet.create({
    bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingTop: 8, paddingHorizontal: 6 },
    tabBtn: { flex: 1, alignItems: 'center', paddingVertical: 4 },
    mic: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginTop: -26, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } },
    toast: { position: 'absolute', left: 12, right: 12, borderRadius: 6, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
    gear: { position: 'absolute', top: 30, right: 24 },
});
