// Společné prvky vzhledu.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from './theme';

export function Screen({ title, right, onRefresh, refreshing = false, children }) {
    const t = useTheme();
    return (
        <ScrollView
            style={{ flex: 1, backgroundColor: t.grout }}
            contentContainerStyle={{ padding: 6, paddingBottom: 120, gap: 6 }}
            keyboardShouldPersistTaps="handled"
            refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.soft} /> : undefined}
        >
            <View style={[s.header, { backgroundColor: t.rail }]}>
                <Text style={[s.h1, { color: t.railInk }]}>{title}</Text>
                {right}
            </View>
            {children}
        </ScrollView>
    );
}

export function Tile({ children, sunk, style }) {
    const t = useTheme();
    return <View style={[s.tile, { backgroundColor: sunk ? t.sunk : t.tile }, style]}>{children}</View>;
}

export function Label({ children, style }) {
    const t = useTheme();
    return <Text style={[s.label, { color: t.soft }, style]}>{children}</Text>;
}

export function Body({ children, style, soft, numberOfLines }) {
    const t = useTheme();
    return <Text numberOfLines={numberOfLines} style={[s.body, { color: soft ? t.soft : t.ink }, style]}>{children}</Text>;
}

export function Button({ title, onPress, kind = 'primary', small, disabled, busy, style }) {
    const t = useTheme();
    const bg = kind === 'primary' ? t.primary : kind === 'danger' ? 'transparent' : t.sunk;
    const fg = kind === 'primary' ? t.onPrimary : kind === 'danger' ? t.danger : t.ink;
    return (
        <Pressable
            accessibilityRole="button"
            disabled={disabled || busy}
            onPress={() => { Haptics.selectionAsync(); onPress?.(); }}
            style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
                kind === 'danger' && { borderWidth: 1, borderColor: t.danger }, style]}
        >
            {busy ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, small && { fontSize: 14 }, { color: fg }]}>{title}</Text>}
        </Pressable>
    );
}

export function Input(props) {
    const t = useTheme();
    return <TextInput placeholderTextColor={t.soft} {...props} style={[s.input, { backgroundColor: t.sunk, color: t.ink }, props.style]} />;
}

export function Chip({ title, active, onPress }) {
    const t = useTheme();
    return (
        <Pressable onPress={() => { Haptics.selectionAsync(); onPress(); }} style={[s.chip, { backgroundColor: active ? t.primary : t.sunk }]}>
            <Text style={{ color: active ? t.onPrimary : t.ink, fontSize: 14, fontWeight: '600' }}>{title}</Text>
        </Pressable>
    );
}

export function ErrorBox({ error, onRetry }) {
    const t = useTheme();
    if (!error) return null;
    return (
        <Tile>
            <Body style={{ color: t.danger, fontWeight: '600' }}>{error}</Body>
            {onRetry && <Button title="Zkusit znovu" kind="secondary" small onPress={onRetry} style={{ marginTop: 10, alignSelf: 'flex-start' }} />}
        </Tile>
    );
}

export function Loading() {
    const t = useTheme();
    return <Tile style={{ alignItems: 'center', paddingVertical: 28 }}><ActivityIndicator color={t.soft} /></Tile>;
}

/** Načte data nástrojem; vrací { data, error, loading, reload }. */
export function useLoad(loader, deps = []) {
    const [state, setState] = useState({ data: null, error: null, loading: true });
    const alive = useRef(true);
    const reload = useCallback(async () => {
        setState(st => ({ ...st, loading: true }));
        try { const data = await loader(); if (alive.current) setState({ data, error: null, loading: false }); }
        catch (e) { if (alive.current) setState(st => ({ ...st, error: e.message, loading: false })); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
    useEffect(() => { alive.current = true; reload(); return () => { alive.current = false; }; }, [reload]);
    return { ...state, reload };
}

const s = StyleSheet.create({
    header: { borderRadius: 6, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 16, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
    h1: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
    tile: { borderRadius: 6, padding: 16 },
    label: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 },
    body: { fontSize: 16, lineHeight: 22 },
    btn: { borderRadius: 4, paddingHorizontal: 16, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
    btnSmall: { minHeight: 36, paddingHorizontal: 12 },
    btnText: { fontSize: 16, fontWeight: '700' },
    input: { borderRadius: 4, paddingHorizontal: 12, minHeight: 46, fontSize: 16 },
    chip: { borderRadius: 4, paddingHorizontal: 12, paddingVertical: 8 },
});
