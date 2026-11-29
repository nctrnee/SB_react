import React, { useState } from 'react';
import { View, Text as RNText, TextInput, Pressable, ActivityIndicator, Platform } from 'react-native';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { createNavigationContainerRef } from '@react-navigation/native';

export const kInk = '#1B1B1B';

// Material 3 colors generated from the seed 0xFFC62828 (same as ColorScheme.fromSeed in main.dart)
export const C = {
  primary: '#8B4D47',
  onPrimary: '#FFFFFF',
  primaryContainer: '#FFDAD6',
  onPrimaryContainer: '#380C0A',
  secondaryContainer: '#FFDAD6',
  onSecondaryContainer: '#2C1513',
  surface: '#FFF8F7',
  surfaceContainer: '#FAEAE8',
  cardColor: '#FFF0EF', // surfaceContainerLow (Card default)
  onSurface: '#221A19',
  onSurfaceVariant: '#534341',
  outline: '#867370',
  outlineVariant: '#D9C1BF',
  error: '#BA1A1A',
};

// Material text styles
export const TS = {
  displayMedium: { fontSize: 45, lineHeight: 52 },
  headlineMedium: { fontSize: 28, lineHeight: 36 },
  headlineSmall: { fontSize: 24, lineHeight: 32 },
  titleLarge: { fontSize: 22, lineHeight: 28 },
  titleMedium: { fontSize: 16, lineHeight: 24, fontWeight: '500' },
  bodyLarge: { fontSize: 16, lineHeight: 24 },
  bodySmall: { fontSize: 12, lineHeight: 16 },
};

/** Text with the Material default color. */
export function Text({ style, ...p }) {
  return <RNText {...p} style={[{ color: C.onSurface }, style]} />;
}

// ---- navigation helpers (work from any screen) ----
export const navRef = createNavigationContainerRef();
export const openWelcome = () => navRef.isReady() && navRef.reset({ index: 0, routes: [{ name: 'Welcome' }] });
export const openMain = () => navRef.isReady() && navRef.reset({ index: 0, routes: [{ name: 'Main' }] });

// ---- icons ----
// Names starting with "mc:" come from MaterialCommunityIcons (used for the outlined look).
const ICONS = {
  stroke: 'psychology', choking: 'air', bleeding: 'water-drop', store: 'storefront',
  elderly: 'elderly', person: 'person', search: 'search', phone: 'phone-in-talk',
  food: 'restaurant', warning: 'warning-amber', scared: 'sentiment-very-dissatisfied',
  kitchen: 'kitchen', hand: 'front-hand', idea: 'lightbulb', happy: 'sentiment-satisfied',
};
export const iconFor = (key) => ICONS[key] || 'person';
export function Icon({ name, size = 24, color = C.onSurface }) {
  if (name.startsWith('mc:')) return <MaterialCommunityIcons name={name.slice(3)} size={size} color={color} />;
  return <MaterialIcons name={name} size={size} color={color} />;
}

// ---- helpers ----
export function statusFor(score, total) {
  const pct = total === 0 ? 0 : score / total;
  if (pct >= 0.8) return 'Ready to help';
  if (pct >= 0.5) return 'Good';
  return 'Needs more work';
}
export function statusColor(status) {
  if (status === 'Ready to help') return '#2E7D32';
  if (status === 'Good') return '#EF6C00';
  return C.error;
}
export function formatDate(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${m[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

// ---- components ----
/** Centers content and limits its width. */
export function PageBox({ children, maxWidth = 900, style }) {
  return (
    <View style={[{ flex: 1, width: '100%', maxWidth, alignSelf: 'center', padding: 16 }, style]}>
      {children}
    </View>
  );
}

/** Comic panel: thick ink border with a hard offset shadow. */
export function ComicFrame({ children, onPress, color, style }) {
  return (
    <View style={[{ marginRight: 3, marginBottom: 3 }, style]}>
      <View style={{ position: 'absolute', left: 3, top: 3, right: -3, bottom: -3, backgroundColor: kInk, borderRadius: 10 }} />
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        style={{ backgroundColor: color || C.surface, borderWidth: 2, borderColor: kInk, borderRadius: 10, overflow: 'hidden' }}
      >
        {children}
      </Pressable>
    </View>
  );
}

/** Outlined Material card (Card with elevation 0). */
export function OutlinedCard({ children, style, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[{ backgroundColor: C.cardColor, borderRadius: 12, borderWidth: 1, borderColor: C.outlineVariant, overflow: 'hidden' }, style]}
    >
      {children}
    </Pressable>
  );
}

export function CircleIcon({ icon, radius, size, bg = C.primaryContainer, color = C.primary }) {
  return (
    <View style={{ width: radius * 2, height: radius * 2, borderRadius: radius, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size} color={color} />
    </View>
  );
}

/** FilledButton / OutlinedButton / TextButton. */
export function Btn({
  title, onPress, variant = 'filled', disabled, busy, icon, iconRight, color,
  height = 40, fontSize = 14, weight = '500', borderColor, borderWidth = 1, style,
}) {
  const off = disabled || busy;
  const filled = variant === 'filled';
  const fg = off ? 'rgba(34,26,25,0.38)' : filled ? C.onPrimary : color || C.primary;
  const padL = variant === 'text' ? 12 : icon ? 16 : 24;
  const padR = variant === 'text' ? 12 : iconRight ? 16 : 24;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        {
          minHeight: height, borderRadius: 999, paddingLeft: padL, paddingRight: padR,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
          backgroundColor: filled ? (off ? 'rgba(34,26,25,0.12)' : C.primary) : 'transparent',
          borderWidth: variant === 'outlined' ? borderWidth : 0,
          borderColor: off ? 'rgba(34,26,25,0.12)' : borderColor || C.outline,
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={C.primary} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={18} color={fg} /> : null}
          <Text style={{ color: fg, fontWeight: weight, fontSize }}>{title}</Text>
          {iconRight ? <Icon name={iconRight} size={18} color={fg} /> : null}
        </>
      )}
    </Pressable>
  );
}

/** OutlineInputBorder text field with a floating label. */
export function Field({ label, value, onChangeText, secure, error, onSubmit, returnKeyType, style }) {
  const [hide, setHide] = useState(true);
  const [focus, setFocus] = useState(false);
  const up = focus || value.length > 0;
  const bc = error ? C.error : focus ? C.primary : C.outline;
  const lc = error ? C.error : focus ? C.primary : C.onSurfaceVariant;
  return (
    <View style={[{ marginBottom: 16 }, style]}>
      <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', borderWidth: focus ? 2 : 1, borderColor: bc, borderRadius: 4 }}>
        <TextInput
          style={[
            { flex: 1, height: 54, paddingHorizontal: focus ? 15 : 16, fontSize: 16, color: C.onSurface },
            Platform.OS === 'web' ? { outlineStyle: 'none' } : null,
          ]}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!!secure && hide}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={onSubmit}
          returnKeyType={returnKeyType}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
        />
        {secure ? (
          <Pressable onPress={() => setHide(!hide)} style={{ padding: 12 }}>
            <Icon name={hide ? 'visibility' : 'visibility-off'} color={C.onSurfaceVariant} />
          </Pressable>
        ) : null}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute', left: up ? 12 : 16, top: up ? -9 : 15,
            backgroundColor: up ? C.surface : 'transparent', paddingHorizontal: up ? 4 : 0,
          }}
        >
          <Text style={{ color: lc, fontSize: up ? 12 : 16 }}>{label}</Text>
        </View>
      </View>
      {error ? <Text style={{ color: C.error, fontSize: 12, marginTop: 6, marginLeft: 16 }}>{error}</Text> : null}
    </View>
  );
}

export function StatusChip({ status }) {
  const color = statusColor(status);
  return (
    <View style={{ backgroundColor: color + '1F', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start' }}>
      <Text style={{ color, fontWeight: '600', fontSize: 12 }}>{status}</Text>
    </View>
  );
}

export function StatCard({ label, value }) {
  return (
    <View style={{ flex: 1, padding: 14, borderRadius: 12, backgroundColor: C.primaryContainer + '80' }}>
      <Text style={TS.bodySmall}>{label}</Text>
      <Text style={[TS.headlineSmall, { fontWeight: '700', marginTop: 2 }]}>{value}</Text>
    </View>
  );
}

export function ProgressBar({ value }) {
  return (
    <View style={{ height: 6, borderRadius: 4, backgroundColor: C.secondaryContainer, overflow: 'hidden' }}>
      <View style={{ height: 6, width: `${Math.max(0, Math.min(1, value)) * 100}%`, backgroundColor: C.primary }} />
    </View>
  );
}

/** Shown to guests where saving needs an account. */
export function GuestNote({ message = 'Playing as guest. Your scores are not saved.' }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12, backgroundColor: C.secondaryContainer }}>
      <Text style={{ flex: 1 }}>{message}</Text>
      <View style={{ width: 8 }} />
      <Btn title="Log in" onPress={openWelcome} />
    </View>
  );
}