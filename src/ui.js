// Společné prvky vzhledu ve stylu iOS: velký titulek, seskupené sekce, řádky 44 pt a víc.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from './theme';

/** App sem dává funkci, která otevře Nastavení – Screen podle ní ukáže ozubené kolečko v hlavičce. */
export const SettingsContext = createContext(null);

export function Icon({ name, size = 22, color, style }) {
    const t = useTheme();
    return <Ionicons name={name} size={size} color={color || t.ink} style={style} />;
}

export function Screen({ title, right, onRefresh, refreshing = false, children }) {
    const t = useTheme();
    const openSettings = useContext(SettingsContext);
    return (
        <ScrollView
            style={{ flex: 1, backgroundColor: t.bg }}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 140, gap: 22 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.soft} /> : undefined}
        >
            <View style={s.header}>
                <Text accessibilityRole="header" style={[s.h1, { color: t.ink }]}>{title}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    {right}
                    {openSettings && (
                        <Pressable onPress={openSettings} hitSlop={6} style={s.headerBtn} accessibilityRole="button" accessibilityLabel="Nastavení">
                            <Icon name="settings-outline" size={24} color={t.tint} />
                        </Pressable>
                    )}
                </View>
            </View>
            {children}
        </ScrollView>
    );
}

/** Sekce seskupeného seznamu: nadpis nad kartou, volitelná poznámka pod ní. */
export function Section({ title, right, footer, children, style, padded }) {
    const t = useTheme();
    return (
        <View style={style}>
            {(title || right) && (
                <View style={s.sectionHead}>
                    {title ? <Text accessibilityRole="header" style={[s.sectionTitle, { color: t.ink }]}>{title}</Text> : <View />}
                    {right}
                </View>
            )}
            <View style={[s.card, { backgroundColor: t.card }, padded && { padding: 16 }]}>{children}</View>
            {footer ? <Text style={[s.footer, { color: t.soft }]}>{footer}</Text> : null}
        </View>
    );
}

/** Řádek v sekci. `divider` = oddělovač nad řádkem (u všech kromě prvního). */
export function Row({ title, subtitle, left, right, onPress, onLongPress, divider, titleStyle, accessibilityLabel, accessibilityHint }) {
    const t = useTheme();
    const content = (
        <>
            {left}
            <View style={{ flex: 1, minWidth: 0 }}>
                {typeof title === 'string' ? <Text style={[s.rowTitle, { color: t.ink }, titleStyle]}>{title}</Text> : title}
                {subtitle ? <Text style={[s.rowSub, { color: t.soft }]}>{subtitle}</Text> : null}
            </View>
            {right}
        </>
    );
    const style = ({ pressed } = {}) => [s.row, pressed && { backgroundColor: t.fill }];
    return (
        <View>
            {divider && <View style={[s.divider, { backgroundColor: t.sep, marginLeft: left ? 56 : 16 }]} />}
            {onPress || onLongPress ? (
                <Pressable onPress={onPress} onLongPress={onLongPress} style={style} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint}>{content}</Pressable>
            ) : <View style={style()}>{content}</View>}
        </View>
    );
}

/** Karta s vnitřním odsazením (pro obsah, který není seznam). */
export function Tile({ children, style }) {
    const t = useTheme();
    return <View style={[s.card, { backgroundColor: t.card, padding: 16 }, style]}>{children}</View>;
}

export function Label({ children, style }) {
    const t = useTheme();
    return <Text style={[s.label, { color: t.soft }, style]}>{children}</Text>;
}

export function Body({ children, style, soft, numberOfLines }) {
    const t = useTheme();
    return <Text numberOfLines={numberOfLines} style={[s.body, { color: soft ? t.soft : t.ink }, style]}>{children}</Text>;
}

/** kind: primary (plné), secondary (tónované), plain (jen text), danger (červený text). */
export function Button({ title, icon, onPress, kind = 'primary', small, disabled, busy, style, accessibilityLabel }) {
    const t = useTheme();
    const bg = kind === 'primary' ? t.tint : kind === 'secondary' ? t.tintSoft : kind === 'danger' ? t.fill : 'transparent';
    const fg = kind === 'primary' ? t.onTint : kind === 'danger' ? t.danger : t.tint;
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel || title}
            accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
            disabled={disabled || busy}
            hitSlop={small ? 6 : 0}
            onPress={() => { Haptics.selectionAsync(); onPress?.(); }}
            style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.6 : 1 }, style]}
        >
            {busy ? <ActivityIndicator color={fg} /> : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {icon && <Icon name={icon} size={small ? 16 : 19} color={fg} />}
                    {title ? <Text style={[s.btnText, small && { fontSize: 15 }, { color: fg }]}>{title}</Text> : null}
                </View>
            )}
        </Pressable>
    );
}

export function Input(props) {
    const t = useTheme();
    return <TextInput placeholderTextColor={t.soft} selectionColor={t.tint} {...props} style={[s.input, { backgroundColor: t.fill, color: t.ink }, props.style]} />;
}

export function Chip({ title, active, onPress, color }) {
    const t = useTheme();
    return (
        <Pressable onPress={() => { Haptics.selectionAsync(); onPress(); }} hitSlop={4} accessibilityRole="button" accessibilityState={{ selected: !!active }}
            style={[s.chip, { backgroundColor: active ? t.tint : t.fill }]}>
            {color && <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />}
            <Text style={{ color: active ? t.onTint : t.ink, fontSize: 15, fontWeight: '500' }}>{title}</Text>
        </Pressable>
    );
}

export function ErrorBox({ error, onRetry }) {
    const t = useTheme();
    if (!error) return null;
    return (
        <Tile style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <Icon name="warning" color={t.danger} />
            <View style={{ flex: 1 }}>
                <Body style={{ fontWeight: '600' }}>{error}</Body>
                {onRetry && <Button title="Zkusit znovu" kind="secondary" small onPress={onRetry} style={{ marginTop: 10, alignSelf: 'flex-start' }} />}
            </View>
        </Tile>
    );
}

export function Loading() {
    const t = useTheme();
    return <View style={{ alignItems: 'center', paddingVertical: 28 }}><ActivityIndicator color={t.soft} /></View>;
}

export function Empty({ icon, text }) {
    const t = useTheme();
    return (
        <View style={{ alignItems: 'center', paddingVertical: 22, paddingHorizontal: 16, gap: 8 }}>
            {icon && <Icon name={icon} size={30} color={t.soft} />}
            <Body soft style={{ textAlign: 'center' }}>{text}</Body>
        </View>
    );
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
    header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingTop: 12, marginBottom: -8 },
    h1: { fontSize: 34, fontWeight: '700', letterSpacing: 0.4, flexShrink: 1 },
    headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, marginBottom: 8, minHeight: 28 },
    sectionTitle: { fontSize: 20, fontWeight: '700' },
    footer: { fontSize: 13, lineHeight: 18, paddingHorizontal: 16, marginTop: 7 },
    card: { borderRadius: 14, overflow: 'hidden' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 16, paddingVertical: 10 },
    rowTitle: { fontSize: 17, lineHeight: 22 },
    rowSub: { fontSize: 15, lineHeight: 20, marginTop: 1 },
    divider: { height: StyleSheet.hairlineWidth },
    label: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 },
    body: { fontSize: 17, lineHeight: 22 },
    btn: { borderRadius: 12, paddingHorizontal: 18, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
    btnSmall: { minHeight: 34, borderRadius: 17, paddingHorizontal: 14 },
    btnText: { fontSize: 17, fontWeight: '600' },
    input: { borderRadius: 10, paddingHorizontal: 12, minHeight: 44, fontSize: 17 },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 17, paddingHorizontal: 14, minHeight: 34 },
});
