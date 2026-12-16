import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, Input, Muted, PageTitle, ProgressBar, Ring, Row, SectionTitle, Title } from '../../components/ui';
import { FAECHER } from '../../data';
import { agoLabel, call, defaultServer, useAccount } from '../../lib/account';
import { saveText } from '../../lib/share';
import { useProgress } from '../../lib/progress';
import { computeReadiness, noteExact, pct, TIER_ORDER, TIERS, tierOf } from '../../lib/readiness';
import { TierBadge, TierList, type Entry } from '../../components/rank';
import { FACH, useTheme } from '../../lib/theme';


export default function Rangliste() {
  const { account, loaded } = useAccount();
  if (!loaded) return null;
  return account ? <Board /> : <JoinScreen />;
}

// ---------------------------------------------------------------- Beitreten
function JoinScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { join, login } = useAccount();
  const [server, setServer] = useState(defaultServer());
  const [editServer, setEditServer] = useState(!defaultServer());
  const [name, setName] = useState('');
  const [groupCode, setGroupCode] = useState('');
  const [trainer, setTrainer] = useState(false);
  const [azubiPassword, setAzubiPassword] = useState('');
  const [personalPassword, setPersonalPassword] = useState('');
  const [trainerPassword, setTrainerPassword] = useState('');
  const [mode, setMode] = useState<'join' | 'login'>('join');
  const [lehrjahr, setLehrjahr] = useState(1);
  const [showName, setShowName] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      if (mode === 'login') {
        // Azubis und Ausbilder melden sich mit ihrem persönlichen Passwort an.
        await login({ server, name, groupCode, password: personalPassword });
      } else {
        await join({ server, name, groupCode, azubiPassword: trainer ? undefined : azubiPassword, personalPassword, trainerPassword: trainer ? trainerPassword : undefined, lehrjahr, showName });
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 18, paddingTop: insets.top + 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <PageTitle title="Rangliste" subtitle="Lernt zusammen als Gruppe – wer ist schon prüfungsreif?" />
      <Card style={{ gap: 6, backgroundColor: t.primarySoft, borderColor: t.primarySoft }}>
        <Row>
          <Text style={{ fontSize: 30 }}>🏆</Text>
          <View style={{ flex: 1 }}>
            <Title size={16}>Eurer Lerngruppe beitreten</Title>
            <Muted style={{ fontSize: 13 }}>Den Gruppencode bekommst du von deinem Ausbilder. Geteilt werden nur Prozentwerte, Lernzeiten und welche Fragen noch offen sind. Der Ausbilder sieht offene Fragen nur zusammengezählt für die Gruppe, nicht pro Person.</Muted>
          </View>
        </Row>
      </Card>

      <Card style={{ gap: 14 }}>
        <View style={{ gap: 8 }}>
          <Label>Aktion</Label>
          <Row style={{ gap: 8 }}>
            <Chip label="Erstmal beitreten" active={mode === 'join'} onPress={() => setMode('join')} />
            <Chip label="Mit Konto anmelden" active={mode === 'login'} onPress={() => setMode('login')} />
          </Row>
        </View>
        <Field label="Dein Name" value={name} onChange={setName} placeholder="z. B. Lena K." />
        <Field label="Gruppencode" value={groupCode} onChange={setGroupCode} placeholder="FIF-XXXXXX" caps />
        {!trainer ? (
          <View style={{ gap: 8 }}>
            <Label>Ausbildungsjahr</Label>
            <Row style={{ gap: 8 }}>
              {[1, 2, 3].map((j) => (
                <Chip key={j} label={`${j}. Lehrjahr`} active={lehrjahr === j} onPress={() => setLehrjahr(j)} />
              ))}
            </Row>
          </View>
        ) : null}
        {!trainer ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Title size={15}>Name in der Rangliste zeigen</Title>
              <Muted style={{ fontSize: 12 }}>Aus: Du erscheinst als „Anonym“. Ausbilder sehen deinen Namen.</Muted>
            </View>
            <Switch value={showName} onValueChange={setShowName} trackColor={{ true: t.primary2, false: t.inputBorder }} accessibilityLabel="Name in der Rangliste zeigen" />
          </Row>
        ) : null}
        <View style={{ gap: 8 }}>
          <Label>Portal auswählen</Label>
          <Row style={{ gap: 8 }}>
            <Chip label="Azubi-Portal" active={!trainer} onPress={() => setTrainer(false)} />
            <Chip label="Ausbilder-Portal" active={trainer} onPress={() => setTrainer(true)} />
          </Row>
        </View>
        {mode === 'join' ? (
          <>
            {trainer ? (
              <Field label="Gruppen-Ausbilder-Passwort" value={trainerPassword} onChange={setTrainerPassword} placeholder="Ausbilder-Passwort der Gruppe" />
            ) : (
              <Field label="Gruppen-Azubi-Passwort" value={azubiPassword} onChange={setAzubiPassword} placeholder="Vom Ausbilder erhalten" />
            )}
            <Field label="Eigenes neues Passwort" value={personalPassword} onChange={setPersonalPassword} placeholder="Mindestens 8 Zeichen" hint="Damit meldest du dich künftig an. Niemand sonst kennt es." />
          </>
        ) : (
          <Field
            label="Dein persönliches Passwort"
            value={personalPassword}
            onChange={setPersonalPassword}
            placeholder="Passwort eingeben"
            hint={trainer ? 'Noch kein eigenes Passwort? Dann einmalig das Ausbilder-Passwort der Gruppe – danach legst du ein eigenes fest.' : undefined}
          />
        )}
        {editServer ? (
          <Field label="Server-Adresse" value={server} onChange={setServer} placeholder="https://… oder 192.168.178.20:8787" hint="Nur ändern, wenn dein Ausbilder es sagt." />
        ) : (
          <Pressable onPress={() => setEditServer(true)} accessibilityRole="button">
            <Muted style={{ fontSize: 12 }}>Server: {server.replace(/^https?:\/\//, '')} · ändern</Muted>
          </Pressable>
        )}
        {err ? <Text style={{ color: t.error, fontWeight: '600' }}>{err}</Text> : null}
        <Button
          title={busy ? 'Verbinde …' : mode === 'login' ? 'Anmelden' : trainer ? 'Als Ausbilder beitreten' : 'Als Azubi beitreten'}
          icon="log-in-outline"
          onPress={submit}
          disabled={busy || name.trim().length < 2 || !groupCode || !server || (mode === 'login' ? !personalPassword : (trainer ? !trainerPassword : !azubiPassword) || personalPassword.length < 8)}
        />
        <Muted style={{ fontSize: 12, textAlign: 'center' }}>Mit dem Beitritt werden dein Name und dein Lernfortschritt auf dem Server deiner Lerngruppe gespeichert.</Muted>
        <Button title="Datenschutz & Impressum" icon="shield-checkmark-outline" variant="ghost" onPress={() => router.push('/rechtliches')} />
      </Card>
    </ScrollView>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <Text style={{ color: t.muted, fontSize: 13, fontWeight: '700' }}>{children}</Text>;
}

function Field({ label, value, onChange, placeholder, caps, hint }: { label: string; value: string; onChange: (s: string) => void; placeholder?: string; caps?: boolean; hint?: string }) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  // Passwortfelder verdeckt eingeben (vorher waren sie im Klartext sichtbar)
  const secret = /passwort/i.test(label);
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <TextInput
        accessibilityLabel={hint ? `${label}. ${hint}` : label}
        value={value}
        onChangeText={(s) => onChange(caps ? s.toUpperCase() : s)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={t.muted}
        secureTextEntry={secret}
        autoComplete={secret ? (/neu|gruppen/i.test(label) ? 'new-password' : 'current-password') : undefined}
        autoCapitalize={secret ? 'none' : caps ? 'characters' : 'words'}
        autoCorrect={false}
        style={{ backgroundColor: t.cardAlt, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: t.text, borderWidth: focused ? 2 : 1, borderColor: focused ? t.primary2 : t.inputBorder }}
      />
      {hint ? <Muted style={{ fontSize: 12 }}>{hint}</Muted> : null}
    </View>
  );
}

// ---------------------------------------------------------------- Rangliste
function Board() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { account, syncNow, lastSync, syncError, update, logout, passwordChanged } = useAccount();
  const { state } = useProgress();
  const mine = useMemo(() => computeReadiness(state), [state]);
  const [list, setList] = useState<Entry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [view, setView] = useState<'tier' | 'week'>('tier');
  const [refreshing, setRefreshing] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(!!account?.mustChangePassword);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const isAzubi = account?.role === 'azubi';

  const load = useCallback(async () => {
    if (!account) return;
    await syncNow();
    try {
      const r = await call<{ list: Entry[] }>(account.server, '/api/leaderboard', { token: account.token });
      setList(r.list);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [account, syncNow]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const chooseProfilePicture = async () => {
    if (!account) return;
    setProfileBusy(true);
    setProfileMsg(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setProfileMsg('Der Zugriff auf Fotos wurde nicht erlaubt.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        // Klein halten: der Server nimmt Profilbilder bis ca. 110 KB an (sonst klare Fehlermeldung).
        quality: 0.25,
        base64: true,
      });
      if (result.canceled || !result.assets[0]?.base64) return;
      const base64 = `data:${result.assets[0].mimeType ?? 'image/jpeg'};base64,${result.assets[0].base64}`;
      await update({ profilePicture: base64 });
      setProfileMsg('Profilbild wurde gespeichert.');
    } catch (e) {
      setProfileMsg(e instanceof Error ? e.message : 'Profilbild konnte nicht gespeichert werden.');
    } finally {
      setProfileBusy(false);
    }
  };

  const removeProfilePicture = async () => {
    if (!account) return;
    setProfileBusy(true);
    setProfileMsg(null);
    try {
      await update({ profilePicture: undefined });
      await call(account.server, '/api/me', { token: account.token, body: { profilePicture: '' } });
      setProfileMsg('Profilbild wurde entfernt.');
    } catch (e) {
      setProfileMsg(e instanceof Error ? e.message : 'Profilbild konnte nicht entfernt werden.');
    } finally {
      setProfileBusy(false);
    }
  };

  const changePersonalPassword = async () => {
    if (!account) return;
    setPasswordBusy(true);
    setPasswordMsg(null);
    try {
      await call(account.server, '/api/me/password', {
        token: account.token,
        body: { oldPassword, newPassword },
      });
      setPasswordMsg('Dein persönliches Passwort wurde geändert. Andere Geräte wurden abgemeldet.');
      setOldPassword('');
      setNewPassword('');
      passwordChanged();
    } catch (e) {
      setPasswordMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setPasswordBusy(false);
    }
  };

  if (!account) return null;
  const tier = tierOf(mine.readiness);
  const sorted = [...(list ?? [])].sort((a, b) => b.readiness - a.readiness);
  const myRank = sorted.findIndex((e) => e.me) + 1;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ padding: 18, paddingTop: insets.top + 16, gap: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <PageTitle title="Rangliste" subtitle={account.groupName} />

      {account.mustChangePassword ? (
        <Card style={{ backgroundColor: t.accentSoft, borderColor: t.accentText, borderWidth: 1, gap: 6 }}>
          <Title size={16} accessibilityRole="header">Bitte lege jetzt dein eigenes Passwort fest</Title>
          <Muted style={{ color: t.text }}>
            Du hast dich mit einem Einmal-Passwort angemeldet. Bis du ein eigenes Passwort gespeichert hast, sind Fragen, Tests und Rangliste gesperrt. Das Formular steht weiter unten.
          </Muted>
        </Card>
      ) : null}

      {account.role === 'ausbilder' ? (
        <Card onPress={() => router.push('/ausbilder')} style={{ backgroundColor: t.primary, borderColor: t.primary }}>
          <Row>
            <Ionicons name="speedometer" size={30} color="#fff" />
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>Ausbilder-Dashboard öffnen</Text>
              <Text style={{ color: '#FFFFFF', fontSize: 13 }}>Lernstand, Aktivität und Schwachstellen aller Azubis</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color="#fff" />
          </Row>
        </Card>
      ) : (
        <Card style={{ gap: 14 }}>
          <Row style={{ gap: 16 }}>
            <Ring value={mine.readiness / 100} size={96} stroke={10} color={TIERS[tier].color}>
              <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>{pct(mine.readiness)}</Text>
            </Ring>
            <View style={{ flex: 1, gap: 4 }}>
              <Muted style={{ fontSize: 12, fontWeight: '700' }}>WENN HEUTE PRÜFUNG WÄRE</Muted>
              <Row style={{ gap: 8 }}>
                <TierBadge tier={tier} size={30} />
                <Title size={18}>Note {noteExact(mine.readiness).toFixed(1).replace('.', ',')}</Title>
              </Row>
              <Muted style={{ fontSize: 13 }}>
                {myRank ? `Platz ${myRank} von ${sorted.length}` : 'Wird gleich übertragen …'}
                {tier !== '1' ? ` · noch ${Math.ceil(TIERS[TIER_ORDER[TIER_ORDER.indexOf(tier) - 1]].min - mine.readiness)} % bis Note ${TIER_ORDER[TIER_ORDER.indexOf(tier) - 1]}` : ' · Bestnote!'}
              </Muted>
            </View>
          </Row>
          {FAECHER.map((f) => (
            <View key={f} style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ color: t.text, fontSize: 13, fontWeight: '600' }}>{FACH[f].short}</Text>
                <Muted style={{ fontSize: 12 }}>{pct(mine.perFach[f])}</Muted>
              </Row>
              <ProgressBar value={mine.perFach[f] / 100} color={FACH[f].color} height={6} />
            </View>
          ))}
          <Muted style={{ fontSize: 11 }}>Note nach IHK-Schlüssel: 1 ab 92 %, 2 ab 81 %, 3 ab 67 %, 4 ab 50 % (bestanden), 5 ab 30 %. Eine Frage zählt voll, wenn du sie 2× hintereinander richtig hattest.</Muted>
        </Card>
      )}

      {isAzubi ? (
        <Card onPress={() => router.push('/duell')} style={{ padding: 14 }}>
          <Row>
            <Text style={{ fontSize: 26 }}>⚔️</Text>
            <View style={{ flex: 1 }}>
              <Title size={16}>Duell</Title>
              <Muted style={{ fontSize: 13 }}>Fordere jemanden heraus: gleiche 10 Fragen, wer hat mehr richtig?</Muted>
            </View>
            <Ionicons name="chevron-forward" size={20} color={t.muted} />
          </Row>
        </Card>
      ) : null}

      <Row style={{ gap: 8 }}>
        <Chip label="🎓 Notenspiegel" active={view === 'tier'} onPress={() => setView('tier')} />
        <Chip label="🔥 Diese Woche" active={view === 'week'} onPress={() => setView('week')} />
      </Row>

      {err ? (
        <Card style={{ backgroundColor: t.errorSoft, borderColor: t.errorSoft }}>
          <Text style={{ color: t.error, fontWeight: '600' }}>{err}</Text>
          <Muted style={{ fontSize: 12, marginTop: 4 }}>Dein Lernfortschritt bleibt auf dem Handy gespeichert und wird später übertragen.</Muted>
        </Card>
      ) : null}
      {!list && !err ? <ActivityIndicator color={t.primary2} style={{ marginTop: 20 }} /> : null}
      {list && !list.length ? <Muted style={{ textAlign: 'center' }}>Noch niemand in der Gruppe hat gelernt.</Muted> : null}

      {list && list.length ? (view === 'tier' ? <TierList list={sorted} /> : <WeekList list={list} />) : null}

      <SectionTitle>Konto</SectionTitle>
      <Card style={{ gap: 12 }}>
        <Row style={{ gap: 14 }}>
          {account.profilePicture ? (
            <Image source={{ uri: account.profilePicture }} style={{ width: 72, height: 72, borderRadius: 36 }} />
          ) : (
            <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: t.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="person" size={34} color={t.muted} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Title size={15}>{account.name}</Title>
            <Muted style={{ fontSize: 12 }}>
              {account.role === 'ausbilder' ? 'Ausbilder/in' : `${account.lehrjahr}. Lehrjahr`} · {isAzubi ? `übertragen ${agoLabel(lastSync)}` : account.server}
            </Muted>
            {syncError && isAzubi ? <Text style={{ color: t.error, fontSize: 12 }}>{syncError}</Text> : null}
          </View>
        </Row>
        <Row style={{ gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button
              title={profileBusy ? 'Bitte warten …' : 'Profilbild ändern'}
              icon="camera-outline"
              variant="secondary"
              onPress={chooseProfilePicture}
              disabled={profileBusy}
            />
          </View>
          {account.profilePicture ? (
            <View style={{ flex: 1 }}>
              <Button
                title="Bild entfernen"
                icon="trash-outline"
                variant="ghost"
                onPress={removeProfilePicture}
                disabled={profileBusy}
              />
            </View>
          ) : null}
        </Row>
        {profileMsg ? <Text style={{ color: profileMsg.includes('gespeichert') || profileMsg.includes('entfernt') ? t.success : t.error, fontWeight: '600' }}>{profileMsg}</Text> : null}
        {isAzubi ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ color: t.text, fontSize: 14, flex: 1 }}>Name in der Rangliste zeigen</Text>
            <Switch
              value={account.showName}
              onValueChange={(v) => update({ showName: v }).then(load).catch(() => {})}
              trackColor={{ true: t.primary2, false: t.inputBorder }}
              accessibilityLabel="Name in der Rangliste zeigen"
            />
          </Row>
        ) : null}
        {(
          <>
            <Button
              title={passwordOpen ? 'Passwort-Bereich schließen' : 'Mein persönliches Passwort ändern'}
              icon="key-outline"
              variant="secondary"
              onPress={() => { setPasswordOpen(!passwordOpen); setPasswordMsg(null); }}
            />
            {passwordOpen ? (
              <View style={{ gap: 10 }}>
                <Muted style={{ fontSize: 12 }}>
                  {account.mustChangePassword
                    ? isAzubi
                      ? 'Als aktuelles Passwort das Einmal-Passwort vom Ausbilder eingeben.'
                      : 'Als aktuelles Passwort das bisherige Ausbilder-Passwort der Gruppe eingeben.'
                    : `Aktuelles Passwort eingeben (bei Konten ohne eigenes Passwort: das Gruppen-${isAzubi ? 'Azubi' : 'Ausbilder'}-Passwort).`}
                </Muted>
                <Input value={oldPassword} onChange={setOldPassword} placeholder="Aktuelles Passwort" label="Aktuelles Passwort" secure />
                <Input value={newPassword} onChange={setNewPassword} placeholder="Neues eigenes Passwort (mindestens 8 Zeichen)" label="Neues eigenes Passwort, mindestens 8 Zeichen" secure />
                {passwordMsg ? (
                  <Text accessibilityLiveRegion="polite" style={{ color: passwordMsg.includes('geändert') ? t.success : t.error, fontWeight: '600' }}>
                    {passwordMsg}
                  </Text>
                ) : null}
                <Button
                  title={passwordBusy ? 'Wird gespeichert …' : 'Eigenes Passwort speichern'}
                  icon="save-outline"
                  onPress={changePersonalPassword}
                  disabled={passwordBusy || !oldPassword || newPassword.length < 8}
                />
              </View>
            ) : null}
          </>
        )}
        <Button
          title="Meine gespeicherten Daten herunterladen"
          icon="download-outline"
          variant="ghost"
          onPress={() =>
            call<object>(account.server, '/api/me/export', { token: account.token })
              .then((d) => saveText('fif-meine-daten.json', JSON.stringify(d, null, 2), 'application/json'))
              .catch(() => {})
          }
        />
        <Button
          title={confirmLogout ? 'Abmelden bestätigen? Nochmal tippen' : 'Abmelden'}
          icon="log-out-outline"
          variant="secondary"
          onPress={() => (confirmLogout ? logout(false) : setConfirmLogout(true))}
        />
        <Button
          title={confirmOut ? 'Konto und alle Daten endgültig löschen? Nochmal tippen' : 'Konto löschen'}
          icon="trash-outline"
          variant="ghost"
          onPress={() => (confirmOut ? logout(true) : setConfirmOut(true))}
        />
        <Button title="Datenschutz & Impressum" icon="shield-checkmark-outline" variant="ghost" onPress={() => router.push('/rechtliches')} />
      </Card>
    </ScrollView>
  );
}

const MEDAL = ['🥇', '🥈', '🥉'];

function WeekList({ list }: { list: Entry[] }) {
  const t = useTheme();
  const sorted = [...list].sort((a, b) => b.week - a.week || b.streak - a.streak);
  const max = Math.max(1, ...sorted.map((e) => e.week));
  return (
    <Card style={{ gap: 12 }}>
      <Muted style={{ fontSize: 12 }}>Beantwortete Fragen in den letzten 7 Tagen</Muted>
      {sorted.map((e, i) => (
        <Row key={e.id} style={{ gap: 10 }}>
          <Text style={{ width: 30, textAlign: 'center', fontSize: i < 3 ? 22 : 15, fontWeight: '800', color: t.muted }}>{MEDAL[i] ?? i + 1}</Text>
          <View style={{ flex: 1, gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={{ color: t.text, fontSize: 15, fontWeight: e.me ? '800' : '600' }}>{e.me ? `${e.name} (du)` : e.name}</Text>
              <Text style={{ color: t.text, fontSize: 14, fontWeight: '700' }}>
                {e.week} <Text style={{ color: t.muted, fontWeight: '500' }}>{e.streak ? `· ${e.streak} 🔥` : ''}</Text>
              </Text>
            </Row>
            <ProgressBar value={e.week / max} color={e.me ? t.accentText : t.primary2} height={6} />
          </View>
        </Row>
      ))}
    </Card>
  );
}
