import React, { useState } from 'react';
import { View, ScrollView } from 'react-native';
import { AppDb, AuthError, setUser } from './db';
import { C, TS, Text, Btn, Field, Icon, openMain } from './ui';

const APP_NAME = 'SagipBuhay';
const TAGLINE = 'Be ready when it matters.';
const DESCRIPTION = 'Learn first aid by playing.';

/** Logo + name + tagline + description.
 *  onBrand = true when shown on the brand-colored panel (white text). */
function BrandBlock({ onBrand, centered }) {
  const main = onBrand ? C.onPrimary : C.primary;
  const soft = onBrand ? C.onPrimary : C.onSurfaceVariant;
  const align = centered ? 'center' : 'flex-start';
  const textAlign = centered ? 'center' : 'left';
  return (
    <View style={{ alignItems: align }}>
      <View
        style={{
          padding: 18, borderRadius: 999,
          backgroundColor: onBrand ? 'rgba(255,255,255,0.15)' : 'rgba(139,77,71,0.1)',
        }}
      >
        <Icon name="monitor-heart" size={onBrand ? 72 : 48} color={main} />
      </View>
      <View style={{ height: 16 }} />
      <Text style={[onBrand ? TS.displayMedium : TS.headlineMedium, { color: main, fontWeight: '800', textAlign }]}>{APP_NAME}</Text>
      <View style={{ height: 6 }} />
      <Text style={[TS.titleMedium, { color: soft, textAlign }]}>{TAGLINE}</Text>
      <View style={{ height: 14 }} />
      <Text style={[TS.bodyLarge, { color: soft, textAlign }]}>{DESCRIPTION}</Text>
    </View>
  );
}

/** Soft first-aid icons placed around the brand panel so it is not empty. */
function BgIcon({ icon, size, ax, ay, box }) {
  if (!box.w) return null;
  return (
    <View style={{ position: 'absolute', left: ((ax + 1) / 2) * (box.w - size), top: ((ay + 1) / 2) * (box.h - size) }}>
      <Icon name={icon} size={size} color="rgba(255,255,255,0.08)" />
    </View>
  );
}

/** PC: brand panel on the left, form on the right. Mobile: form only. */
function AuthLayout({ title, children, showBack, navigation }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [panel, setPanel] = useState({ w: 0, h: 0 });
  const wide = box.w >= 800;

  const form = (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ width: '100%', maxWidth: 420 }}>
        {showBack ? (
          <Btn title="Back" icon="arrow-back" variant="text" onPress={() => navigation.goBack()} style={{ alignSelf: 'flex-start' }} />
        ) : null}
        {!wide ? (
          <>
            <View style={{ height: 8 }} />
            <BrandBlock onBrand={false} centered />
            <View style={{ height: 32 }} />
          </>
        ) : null}
        <Text style={[TS.headlineMedium, { fontWeight: '700' }]}>{title}</Text>
        <View style={{ height: 24 }} />
        {children}
      </View>
    </ScrollView>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.surface }} onLayout={(e) => setBox(e.nativeEvent.layout)}>
      {box.w === 0 ? null : wide ? (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={{ flex: 1, backgroundColor: C.primary }} onLayout={(e) => setPanel(e.nativeEvent.layout)}>
            <BgIcon icon="mc:medical-bag" size={140} ax={-0.85} ay={-0.85} box={panel} />
            <BgIcon icon="healing" size={110} ax={0.9} ay={-0.6} box={panel} />
            <BgIcon icon="mc:shield-plus-outline" size={160} ax={-0.7} ay={0.85} box={panel} />
            <BgIcon icon="mc:hospital-box-outline" size={120} ax={0.85} ay={0.8} box={panel} />
            <View style={{ flex: 1, padding: 48, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: '100%', maxWidth: 420 }}>
                <BrandBlock onBrand centered={false} />
              </View>
            </View>
          </View>
          <View style={{ flex: 1 }}>{form}</View>
        </View>
      ) : (
        form
      )}
    </View>
  );
}

const BIG = { height: 56, fontSize: 16, weight: '600' };

export function WelcomeScreen({ navigation }) {
  return (
    <AuthLayout title="Get started" navigation={navigation}>
      <Btn title="Log in" {...BIG} onPress={() => navigation.navigate('Login')} />
      <View style={{ height: 14 }} />
      <Btn
        title="Create account" variant="outlined" {...BIG} color={C.primary} borderColor={C.primary} borderWidth={1.5}
        onPress={() => navigation.navigate('SignUp')}
      />
      <View style={{ height: 14 }} />
      <Btn
        title="Play as guest" variant="text" icon="play-circle-outline" height={48} fontSize={16} weight="600"
        onPress={() => { setUser(null); openMain(); }}
      />
    </AuthLayout>
  );
}

function SubmitButton({ label, busy, onPress }) {
  return <Btn title={label} busy={busy} onPress={onPress} {...BIG} />;
}

export function LoginScreen({ navigation }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [uErr, setUErr] = useState(null);
  const [pErr, setPErr] = useState(null);

  const login = async () => {
    const u = username.trim() === '' ? 'Enter your username' : null;
    const p = password === '' ? 'Enter your password' : null;
    setUErr(u); setPErr(p);
    if (u || p) return;
    setBusy(true); setError(null);
    try {
      setUser(await AppDb.login(username, password));
      openMain();
    } catch (e) {
      setError(e instanceof AuthError ? e.message : 'Something went wrong.');
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Log in" showBack navigation={navigation}>
      <Field label="Username" value={username} onChangeText={setUsername} error={uErr} returnKeyType="next" />
      <Field label="Password" value={password} onChangeText={setPassword} secure error={pErr} onSubmit={login} style={{ marginBottom: 0 }} />
      {error ? <Text style={{ color: C.error, marginTop: 12 }}>{error}</Text> : null}
      <View style={{ height: 20 }} />
      <SubmitButton label="Log in" busy={busy} onPress={login} />
    </AuthLayout>
  );
}

export function SignUpScreen({ navigation }) {
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [errs, setErrs] = useState({});

  const signUp = async () => {
    const t = username.trim();
    const e = {};
    if (t.length < 3) e.u = 'Use at least 3 characters';
    else if (t.includes(' ')) e.u = 'No spaces please';
    if (password.length < 4) e.p = 'Use at least 4 characters';
    if (confirm !== password) e.c = 'Passwords do not match';
    setErrs(e);
    if (Object.keys(e).length > 0) return;
    setBusy(true); setError(null);
    try {
      setUser(await AppDb.signUp(username, name, password));
      openMain();
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Something went wrong.');
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Create account" showBack navigation={navigation}>
      <Field label="Username" value={username} onChangeText={setUsername} error={errs.u} returnKeyType="next" />
      <Field label="Display name" value={name} onChangeText={setName} returnKeyType="next" />
      <Field label="Password" value={password} onChangeText={setPassword} secure error={errs.p} />
      <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secure error={errs.c} onSubmit={signUp} style={{ marginBottom: 0 }} />
      {error ? <Text style={{ color: C.error, marginTop: 12 }}>{error}</Text> : null}
      <View style={{ height: 20 }} />
      <SubmitButton label="Create account" busy={busy} onPress={signUp} />
    </AuthLayout>
  );
}