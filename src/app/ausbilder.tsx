import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TierBadge, TierList, type Entry } from '../components/rank';
import { Button, Card, Chip, Input, Muted, ProgressBar, Row, SectionTitle, Title } from '../components/ui';
import { correctOf, FAECHER, QUESTION_BY_ID, type Fach } from '../data';
import { agoLabel, call, useAccount } from '../lib/account';
import { dateLabel, errText } from '../lib/remote';
import { docHtml, esc, printHtml, saveText } from '../lib/share';
import { dayKey } from '../lib/progress';
import { noteExact, pct, TIERS } from '../lib/readiness';
import { examLabel, FACH, ihkNote, THEMEN, useTheme } from '../lib/theme';

interface Azubi extends Entry {
  created: number;
  synced: boolean;
  seen: number;
  total: number;
  answered: number;
  correct: number;
  days: Record<string, number>;
  themes: Record<string, { n: number; ok: number }>;
  exams: { ts: number; x: string; f: string; n: number; r: number }[];
  inactive: boolean;
  reports: { signed: number; pending: number; returned: number; last: string | null };
}
interface Dash {
  groupName: string;
  groupCode: string;
  azubis: Azubi[];
  themes: Record<string, { n: number; ok: number }>;
  /** Häufigste Fehlerfragen je Lehrjahr (0 = alle): [Frage-ID, Anzahl Azubis] */
  hard?: Record<string, [string, number][]>;
  trainers?: { id: string; name: string; me: boolean; ownPassword: boolean }[];
  now: number;
}

const DAY = 86400000;
type Sort = 'reife' | 'woche' | 'inaktiv' | 'name';

export default function Ausbilder() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const { account } = useAccount();
  const [data, setData] = useState<Dash | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>('reife');
  const [lj, setLj] = useState<number>(0);
  const [open, setOpen] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordKind, setPasswordKind] = useState<'azubi' | 'test' | 'ausbilder'>('ausbilder');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordBusy, setPasswordBusy] = useState(false);

  const load = useCallback(async () => {
    if (!account) return;
    try {
      setData(await call<Dash>(account.server, '/api/dashboard', { token: account.token }));
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [account]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const view = useMemo(() => {
    if (!data) return null;
    const now = data.now;
    const inLj = data.azubis.filter((a) => !lj || a.lehrjahr === lj);
    const all = inLj.filter((a) => !a.inactive);
    const deactivated = inLj.filter((a) => a.inactive);
    const pendingReports = all.reduce((s, a) => s + (a.reports?.pending ?? 0), 0);
    const active = all.filter((a) => a.synced);
    const avg = active.length ? active.reduce((s, a) => s + a.readiness, 0) / active.length : 0;
    const ready = active.filter((a) => a.readiness >= 50).length;
    const act7 = all.filter((a) => a.synced && now - a.lastActive < 7 * DAY).length;
    const weekSum = active.reduce((s, a) => s + a.week, 0);
    const inactive = all.filter((a) => !a.synced || now - a.lastActive >= 7 * DAY);
    const perFach = Object.fromEntries(FAECHER.map((f) => [f, active.length ? active.reduce((s, a) => s + (a.perFach[f] ?? 0), 0) / active.length : 0])) as Record<Fach, number>;
    const cmp: Record<Sort, (a: Azubi, b: Azubi) => number> = {
      reife: (a, b) => b.readiness - a.readiness,
      woche: (a, b) => b.week - a.week,
      inaktiv: (a, b) => a.lastActive - b.lastActive,
      name: (a, b) => a.name.localeCompare(b.name),
    };
    const list = [...all].sort(cmp[sort]);
    const themes: Record<string, { n: number; ok: number }> = {};
    for (const a of all) for (const [k, v] of Object.entries(a.themes)) {
      themes[k] = themes[k] ?? { n: 0, ok: 0 };
      themes[k].n += v.n;
      themes[k].ok += v.ok;
    }
    const themeList = Object.entries(themes).filter(([, v]) => v.n > 0).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
    return { all, active, avg, ready, act7, weekSum, inactive, perFach, list, themeList, now, deactivated, pendingReports };
  }, [data, sort, lj]);

  const changePassword = async () => {
    if (!account) return;
    setPasswordBusy(true);
    setPasswordMsg(null);
    try {
      await call(account.server, '/api/passwords', {
        token: account.token,
        body: { kind: passwordKind, oldPassword, newPassword },
      });
      setPasswordMsg('Passwort erfolgreich geändert.');
      setOldPassword('');
      setNewPassword('');
    } catch (e) {
      setPasswordMsg(errText(e));
    } finally {
      setPasswordBusy(false);
    }
  };

  const exportCsv = async () => {
    if (!account) return;
    setExportMsg(null);
    try {
      const r = await call<{ filename: string; csv: string }>(account.server, '/api/export', { token: account.token });
      await saveText(r.filename, r.csv, 'text/csv');
      setExportMsg(`${r.filename} erstellt.`);
    } catch (e) {
      setExportMsg(errText(e));
    }
  };

  if (account?.role !== 'ausbilder') {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Muted>Nur für Ausbilder.</Muted>
      </View>
    );
  }

  const Header = (
    <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 8 }}>
      <Row>
        <Pressable accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace('/rangliste'))} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={22} color={t.text} />
        </Pressable>
        <View>
          <Text style={{ color: t.text, fontSize: wide ? 26 : 22, fontWeight: '800' }}>{wide ? 'Ausbilder-Dashboard' : 'Dashboard'}</Text>
          <Muted>{data?.groupName ?? ' '}</Muted>
        </View>
      </Row>
      {data ? (
        <View style={{ alignItems: wide ? 'flex-end' : 'flex-start', marginLeft: wide ? 0 : 56 }}>
          <Muted style={{ fontSize: 11 }}>Gruppencode</Muted>
          <Text selectable style={{ color: t.primary2, fontSize: 16, fontWeight: '800', letterSpacing: 1 }}>{data.groupCode}</Text>
        </View>
      ) : null}
    </Row>
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ padding: wide ? 28 : 16, paddingTop: insets.top + 14, gap: 14, paddingBottom: 48, maxWidth: 1300, width: '100%', alignSelf: 'center' }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
    >
      {Header}
      {err ? <Text style={{ color: t.error, fontWeight: '600' }}>{err}</Text> : null}
      {!view ? <ActivityIndicator color={t.primary2} style={{ marginTop: 40 }} /> : null}

      {view ? (
        <>
          <Row style={{ gap: 8, flexWrap: 'wrap' }}>
            <Chip label="Alle" active={lj === 0} onPress={() => setLj(0)} />
            {[1, 2, 3].map((j) => (
              <Chip key={j} label={wide ? `${j}. Lehrjahr` : `${j}. LJ`} active={lj === j} onPress={() => setLj(j)} />
            ))}
          </Row>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Kpi wide={wide} icon="people" color={t.primary2} value={`${view.all.length}`} label="Azubis" />
            <Kpi wide={wide} icon="ribbon" color={TIERS['1'].color} value={view.active.length ? noteExact(view.avg).toFixed(1).replace('.', ',') : '–'} label={`Ø Note (${Math.round(view.avg)} %)`} />
            <Kpi wide={wide} icon="trophy" color={TIERS['2'].color} value={`${view.ready}/${view.active.length}`} label="würden bestehen (Note 1–4)" />
            <Kpi wide={wide} icon="pulse" color="#2F6EEB" value={`${view.act7}/${view.all.length}`} label="aktiv (7 Tage)" />
            <Kpi wide={wide} icon="flash" color={t.accentText} value={`${view.weekSum}`} label="Fragen diese Woche" />
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Action wide={wide} icon="paper-plane" color={t.primary2} title="Tests" sub="erstellen & auswerten" onPress={() => router.push('/tests')} />
            <Action wide={wide} icon="megaphone" color="#2F6EEB" title="Nachrichten" sub="an Azubis schreiben" onPress={() => router.push('/nachrichten')} />
            <Action
              wide={wide}
              icon="book"
              color="#B35C09"
              title="Berichtshefte"
              sub={view.pendingReports ? `${view.pendingReports} zum Abzeichnen` : 'alles abgezeichnet'}
              badge={view.pendingReports}
              onPress={() => router.push('/berichtsheft')}
            />
            <Action wide={wide} icon="create" color="#8457EA" title="Eigene Fragen" sub="Fragen erstellen" onPress={() => router.push('/fragen')} />
            <Action wide={wide} icon="shield-checkmark" color="#B34700" title="Prüfungsinhalte" sub="Prüfungen sperren/freischalten" onPress={() => router.push('/inhalte')} />
            <Action wide={wide} icon="download" color="#56657D" title="Export" sub="Lernstand als CSV (Excel)" onPress={exportCsv} />
          </View>
          {exportMsg ? <Muted style={{ fontSize: 13 }}>{exportMsg}</Muted> : null}

          <Card style={{ gap: 12 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View>
                <Title size={16}>Passwörter verwalten</Title>
                <Muted style={{ fontSize: 12 }}>Portal-, Test- und Ausbilderzugang</Muted>
              </View>
              <Button
                title={passwordOpen ? 'Schließen' : 'Passwort ändern'}
                icon={passwordOpen ? 'close' : 'key-outline'}
                variant="secondary"
                onPress={() => { setPasswordOpen(!passwordOpen); setPasswordMsg(null); }}
                style={{ paddingHorizontal: 12 }}
              />
            </Row>
            {passwordOpen ? (
              <View style={{ gap: 10 }}>
                <Row style={{ gap: 8, flexWrap: 'wrap' }}>
                  <Chip label="Ausbilder" active={passwordKind === 'ausbilder'} onPress={() => setPasswordKind('ausbilder')} />
                  <Chip label="Azubi" active={passwordKind === 'azubi'} onPress={() => setPasswordKind('azubi')} />
                  <Chip label="Test" active={passwordKind === 'test'} onPress={() => setPasswordKind('test')} />
                </Row>
                <Input value={oldPassword} onChange={setOldPassword} placeholder="Aktuelles Passwort" secure />
                <Input value={newPassword} onChange={setNewPassword} placeholder="Neues Passwort (mindestens 8 Zeichen)" secure />
                {passwordMsg ? <Text style={{ color: passwordMsg.includes('erfolgreich') ? t.success : t.error, fontWeight: '600' }}>{passwordMsg}</Text> : null}
                <Button
                  title={passwordBusy ? 'Wird gespeichert …' : 'Neues Passwort speichern'}
                  icon="save-outline"
                  onPress={changePassword}
                  disabled={passwordBusy || !oldPassword || newPassword.length < 8}
                />
              </View>
            ) : null}
          </Card>

          {view.inactive.length ? (
            <Card style={{ backgroundColor: t.accentSoft, borderColor: t.accentSoft }}>
              <Row style={{ alignItems: 'flex-start' }}>
                <Ionicons name="alert-circle" size={22} color={t.accentText} />
                <View style={{ flex: 1 }}>
                  <Title size={15}>Seit über 7 Tagen nicht gelernt</Title>
                  <Muted style={{ fontSize: 13 }}>
                    {view.inactive.map((a) => `${a.name} (${a.synced ? agoLabel(a.lastActive, view.now) : 'noch nie'})`).join(', ')}
                  </Muted>
                </View>
              </Row>
            </Card>
          ) : null}

          <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14, alignItems: 'flex-start' }}>
            <View style={{ flex: wide ? 1.15 : undefined, width: wide ? undefined : '100%', gap: 14 }}>
              <SectionTitle
                right={
                  <Row style={{ gap: 6 }}>
                    {(['reife', 'woche', 'inaktiv', 'name'] as Sort[]).map((s) => (
                      <Pressable accessibilityRole="button" key={s} onPress={() => setSort(s)}>
                        <Text style={{ color: sort === s ? t.primary2 : t.muted, fontWeight: sort === s ? '800' : '600', fontSize: 12 }}>
                          {{ reife: 'Reife', woche: 'Woche', inaktiv: 'Inaktiv', name: 'A–Z' }[s]}
                        </Text>
                      </Pressable>
                    ))}
                  </Row>
                }
              >
                Azubis
              </SectionTitle>
              {view.list.map((a) => (
                <AzubiRow key={a.id} a={a} now={view.now} open={open === a.id} onPress={() => setOpen(open === a.id ? null : a.id)} onChanged={load} />
              ))}
              {view.deactivated.length ? (
                <>
                  <SectionTitle>Deaktiviert ({view.deactivated.length})</SectionTitle>
                  {view.deactivated.map((a) => (
                    <AzubiRow key={a.id} a={a} now={view.now} open={open === a.id} onPress={() => setOpen(open === a.id ? null : a.id)} onChanged={load} />
                  ))}
                </>
              ) : null}
              {!view.list.length ? <Muted>Noch keine Azubis. Gebt ihnen den Gruppencode oben rechts.</Muted> : null}
            </View>

            <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', gap: 14 }}>
              <SectionTitle>Notenspiegel</SectionTitle>
              <TierList list={view.active} onPress={(e) => setOpen(e.id)} />

              <SectionTitle>Gruppe nach Fächern</SectionTitle>
              <Card style={{ gap: 12 }}>
                {FAECHER.map((f) => (
                  <View key={f} style={{ gap: 5 }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Title size={14}>{FACH[f].short}</Title>
                      <Muted style={{ fontSize: 13 }}>Ø {Math.round(view.perFach[f])} %</Muted>
                    </Row>
                    <ProgressBar value={view.perFach[f] / 100} color={FACH[f].color} />
                  </View>
                ))}
              </Card>

              <SectionTitle>Schwachstellen der Gruppe</SectionTitle>
              <Card style={{ gap: 10 }}>
                <Muted style={{ fontSize: 12 }}>Anteil zuletzt richtig beantworteter Fragen je Thema – oben die Themen, die im Unterricht Zeit verdienen.</Muted>
                {view.themeList.map(([k, v]) => {
                  const p = v.ok / v.n;
                  return (
                    <View key={k} style={{ gap: 4 }}>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <Text style={{ color: t.text, fontSize: 13, flex: 1 }}>{THEMEN[k]?.icon} {THEMEN[k]?.name ?? k}</Text>
                        <Text style={{ color: p < 0.5 ? t.error : t.muted, fontSize: 12, fontWeight: '700' }}>{Math.round(p * 100)} %</Text>
                      </Row>
                      <ProgressBar value={p} height={6} color={p < 0.5 ? t.error : p < 0.7 ? t.accentText : t.primary2} />
                    </View>
                  );
                })}
                {!view.themeList.length ? <Muted>Noch keine Daten.</Muted> : null}
              </Card>

              <HardQuestions list={(data?.hard?.[String(lj)] ?? []).filter(([id]) => QUESTION_BY_ID[id])} lj={lj} />
              {data?.trainers?.length ? <Trainers list={data.trainers} /> : null}
              <Muted style={{ fontSize: 11 }}>
                Note = „wenn heute Prüfung wäre“: Anteil sicher gelernter Fragen (2× richtig in Folge = 100 %, zuletzt richtig = 60 %) über alle {view.active[0]?.total || 1326} Fragen (wortgleiche Fragen aus mehreren Prüfungen zählen einmal), Mittel der drei Fächer, umgerechnet mit dem IHK-Notenschlüssel.
              </Muted>
            </View>
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

function Kpi({ icon, color, value, label, wide }: { icon: React.ComponentProps<typeof Ionicons>['name']; color: string; value: string; label: string; wide: boolean }) {
  const t = useTheme();
  return (
    <Card style={{ flexGrow: 1, flexBasis: wide ? 160 : '30%', padding: wide ? 14 : 12, gap: wide ? 6 : 3 }}>
      <Ionicons name={icon} size={wide ? 20 : 17} color={color} />
      <Text style={{ color: t.text, fontSize: wide ? 24 : 19, fontWeight: '800' }}>{value}</Text>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
    </Card>
  );
}

function Action({ icon, color, title, sub, onPress, wide, badge }: { icon: React.ComponentProps<typeof Ionicons>['name']; color: string; title: string; sub: string; onPress: () => void; wide: boolean; badge?: number }) {
  const t = useTheme();
  return (
    <Card onPress={onPress} style={{ flexGrow: 1, flexBasis: wide ? 180 : '45%', padding: 14, gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: color + '22', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon} size={20} color={color} />
        </View>
        {badge ? (
          <View style={{ backgroundColor: '#8A5A00', borderRadius: 999, minWidth: 24, height: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>{badge}</Text>
          </View>
        ) : null}
      </Row>
      <Text style={{ color: t.text, fontSize: 15, fontWeight: '800' }}>{title}</Text>
      <Muted style={{ fontSize: 12 }}>{sub}</Muted>
    </Card>
  );
}

function AzubiRow({ a, now, open, onPress, onChanged }: { a: Azubi; now: number; open: boolean; onPress: () => void; onChanged: () => void }) {
  const t = useTheme();
  const inactive = !a.synced || now - a.lastActive >= 7 * DAY;
  const last14 = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(now - (13 - i) * DAY);
    return a.days[dayKey(d)] ?? 0;
  });
  const max14 = Math.max(10, ...last14);
  const weak = Object.entries(a.themes).filter(([, v]) => v.n >= 3).sort((x, y) => x[1].ok / x[1].n - y[1].ok / y[1].n).slice(0, 3);
  const quote = a.answered ? Math.round((a.correct / a.answered) * 100) : 0;
  return (
    <Card onPress={onPress} style={{ padding: 14, gap: 10, opacity: a.inactive ? 0.6 : 1 }}>
      <Row>
        <TierBadge tier={a.tier} size={38} />
        <View style={{ flex: 1, gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ color: t.text, fontSize: 15, fontWeight: '700', flex: 1 }} numberOfLines={1}>
              {a.name} <Text style={{ color: t.muted, fontWeight: '500', fontSize: 12 }}>· {a.lehrjahr}. LJ{a.inactive ? ' · deaktiviert' : ''}</Text>
            </Text>
            <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>
              Note {noteExact(a.readiness).toFixed(1).replace('.', ',')} <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600' }}>{pct(a.readiness)}</Text>
            </Text>
          </Row>
          <ProgressBar value={a.readiness / 100} color={TIERS[a.tier].color} height={6} />
          <Row style={{ justifyContent: 'space-between' }}>
            <Muted style={{ fontSize: 12 }}>
              {FAECHER.map((f) => `${f} ${Math.round(a.perFach[f] ?? 0)}%`).join(' · ')}
            </Muted>
            <Text style={{ fontSize: 12, color: inactive ? t.error : t.muted, fontWeight: inactive ? '700' : '500' }}>
              {a.synced ? agoLabel(a.lastActive, now) : 'noch nie'}
            </Text>
          </Row>
        </View>
      </Row>
      {open ? (
        <View style={{ gap: 12, borderTopWidth: 1, borderTopColor: t.border, paddingTop: 12 }}>
          <Row style={{ justifyContent: 'space-around' }}>
            <Mini value={`${a.week}`} label="Fragen/Woche" />
            <Mini value={`${a.streak} 🔥`} label="Tage in Folge" />
            <Mini value={`${quote} %`} label="Trefferquote" />
            <Mini value={`${a.seen}/${a.total || 1476}`} label="Fragen gesehen" />
          </Row>
          <View style={{ gap: 4 }}>
            <Muted style={{ fontSize: 12, fontWeight: '700' }}>Aktivität letzte 14 Tage</Muted>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 50, gap: 3 }}>
              {last14.map((n, i) => (
                <View key={i} style={{ flex: 1, height: Math.max(3, (n / max14) * 50), borderRadius: 3, backgroundColor: n ? t.primary2 : t.cardAlt }} />
              ))}
            </View>
          </View>
          {weak.length ? (
            <View style={{ gap: 4 }}>
              <Muted style={{ fontSize: 12, fontWeight: '700' }}>Schwächste Themen</Muted>
              {weak.map(([k, v]) => (
                <Text key={k} style={{ color: t.text, fontSize: 13 }}>
                  {THEMEN[k]?.icon} {THEMEN[k]?.name} – {Math.round((v.ok / v.n) * 100)} % richtig
                </Text>
              ))}
            </View>
          ) : null}
          <View style={{ gap: 4 }}>
            <Muted style={{ fontSize: 12, fontWeight: '700' }}>Prüfungssimulationen</Muted>
            {a.exams.length ? (
              [...a.exams].reverse().slice(0, 5).map((e, i) => {
                const p = e.n ? Math.round((e.r / e.n) * 100) : 0;
                const fname = (FACH as Record<string, { short: string }>)[e.f]?.short ?? 'Gemischt';
                return (
                  <Row key={i} style={{ justifyContent: 'space-between' }}>
                    <Text style={{ color: t.text, fontSize: 13, flex: 1 }}>
                      {e.x === 'MIX' ? 'Zufallsprüfung' : examLabel(e.x)} · {fname}
                    </Text>
                    <Text style={{ color: p >= 50 ? t.success : t.error, fontSize: 13, fontWeight: '700' }}>
                      {p} % · Note {ihkNote(p).note}
                    </Text>
                  </Row>
                );
              })
            ) : (
              <Muted style={{ fontSize: 13 }}>Noch keine Prüfung simuliert.</Muted>
            )}
          </View>
          <Manage a={a} onChanged={onChanged} />
        </View>
      ) : null}
    </Card>
  );
}

function Mini({ value, label }: { value: string; label: string }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>{value}</Text>
      <Muted style={{ fontSize: 11 }}>{label}</Muted>
    </View>
  );
}

/** Verwaltung eines Azubis: Lehrjahr, Berichtsheft, Zertifikat, deaktivieren, entfernen */
function Manage({ a, onChanged }: { a: Azubi; onChanged: () => void }) {
  const t = useTheme();
  const { account } = useAccount();
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [temp, setTemp] = useState<string | null>(null);
  const api = async (method: 'POST' | 'DELETE', body?: object) => {
    if (!account) return;
    setErr(null);
    try {
      const r = await call<{ tempPassword?: string }>(account.server, `/api/users/${a.id}`, { token: account.token, method, body });
      if (r?.tempPassword) setTemp(r.tempPassword);
      onChanged();
    } catch (e) {
      setErr(errText(e));
    }
  };
  return (
    <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: t.border, paddingTop: 12 }}>
      <Muted style={{ fontSize: 12, fontWeight: '700' }}>Verwalten</Muted>
      <Row style={{ gap: 8, flexWrap: 'wrap' }}>
        <Muted style={{ fontSize: 13 }}>Lehrjahr:</Muted>
        {[1, 2, 3].map((j) => (
          <Chip key={j} label={`${j}.`} active={a.lehrjahr === j} onPress={() => a.lehrjahr !== j && api('POST', { lehrjahr: j })} />
        ))}
      </Row>
      <Row style={{ gap: 8, flexWrap: 'wrap' }}>
        <Button title="Berichtsheft" icon="book-outline" variant="secondary" style={{ paddingVertical: 10 }} onPress={() => router.push({ pathname: '/berichtsheft', params: { user: a.id } })} />
        <Button title="Lernstand-Zertifikat" icon="ribbon-outline" variant="secondary" style={{ paddingVertical: 10 }} onPress={() => printCertificate(a, account?.name ?? '')} />
        <Button
          title={a.inactive ? 'Wieder aktivieren' : 'Deaktivieren'}
          icon={a.inactive ? 'play-outline' : 'pause-outline'}
          variant="secondary"
          style={{ paddingVertical: 10 }}
          onPress={() => api('POST', { inactive: !a.inactive })}
        />
        <Button
          title="Einmal-Passwort"
          icon="key-outline"
          variant="secondary"
          style={{ paddingVertical: 10 }}
          onPress={() => api('POST', { resetPassword: true })}
        />
        <Button
          title={confirm ? 'Endgültig löschen? Nochmal tippen' : 'Entfernen'}
          icon="trash-outline"
          variant="ghost"
          style={{ paddingVertical: 10 }}
          onPress={() => (confirm ? api('DELETE') : setConfirm(true))}
        />
      </Row>
      {temp ? (
        <Text selectable style={{ color: t.text, fontSize: 14, fontWeight: '700' }}>
          Einmal-Passwort für {a.name}: {temp}
          {'\n'}
          <Text style={{ fontWeight: '400', fontSize: 12, color: t.muted }}>Nur jetzt sichtbar. Persönlich weitergeben; der Azubi sollte es danach ändern. Alte Anmeldungen sind beendet.</Text>
        </Text>
      ) : null}
      <Muted style={{ fontSize: 11 }}>Deaktiviert: kann sich nicht mehr anmelden, erscheint nicht in der Rangliste, Daten bleiben erhalten. Entfernen löscht alle Daten (auch Berichtsheft).</Muted>
      {err ? <Text style={{ color: t.error, fontSize: 13 }}>{err}</Text> : null}
    </View>
  );
}

function printCertificate(a: Azubi, trainer: string) {
  const note = noteExact(a.readiness).toFixed(1).replace('.', ',');
  const passed = a.exams.filter((e) => e.n && e.r / e.n >= 0.5);
  const rows = [...a.exams]
    .reverse()
    .slice(0, 10)
    .map((e) => {
      const p = e.n ? Math.round((e.r / e.n) * 100) : 0;
      const fname = (FACH as Record<string, { short: string }>)[e.f]?.short ?? 'Gemischt';
      return `<tr><td>${dateLabel(e.ts)}</td><td>${esc(examLabel(e.x))} · ${esc(fname)}</td><td>${e.r}/${e.n}</td><td>${p} %</td><td>${ihkNote(p).note}</td></tr>`;
    })
    .join('');
  const body = `
  <div class="box">
    <div class="muted">FiF Trainer · Fachkraft im Fahrbetrieb</div>
    <h1 style="font-size:28pt;margin-top:10px">Lernstandsbescheinigung</h1>
    <p style="font-size:13pt;margin:18px 0 4px">Hiermit wird bescheinigt, dass</p>
    <p style="font-size:20pt;font-weight:800;margin:0">${esc(a.name)}</p>
    <p class="muted" style="margin:4px 0 18px">${a.lehrjahr}. Ausbildungsjahr</p>
    <p>zum ${dateLabel(Date.now())} folgenden Lernstand in der Vorbereitung auf die IHK-Abschlussprüfung erreicht hat:</p>
    <table style="margin:14px 0"><tr>
      <td style="border:0"><div class="big">${note}</div><div class="muted">Note nach IHK-Schlüssel</div></td>
      <td style="border:0"><div class="big">${Math.round(a.readiness)} %</div><div class="muted">Prüfungsreife</div></td>
      <td style="border:0"><div class="big">${passed.length}</div><div class="muted">bestandene Prüfungssimulationen</div></td>
    </tr></table>
    <h2>Fächer</h2>
    <table><tr><th>Fach</th><th>Prüfungsreife</th></tr>
      ${FAECHER.map((f) => `<tr><td>${esc(FACH[f].name)}</td><td>${Math.round(a.perFach[f] ?? 0)} %</td></tr>`).join('')}
    </table>
    <h2>Lernaktivität</h2>
    <p>${a.answered} beantwortete Fragen · ${a.seen} von ${a.total || 1476} Prüfungsfragen bearbeitet · Trefferquote ${a.answered ? Math.round((a.correct / a.answered) * 100) : 0} %</p>
    ${rows ? `<h2>Prüfungssimulationen</h2><table><tr><th>Datum</th><th>Prüfung</th><th>Punkte</th><th>%</th><th>Note</th></tr>${rows}</table>` : ''}
    <div class="sig"><div>Ort, Datum</div><div>${esc(trainer)} (Ausbilder/in)</div></div>
    <p class="muted" style="font-size:8pt;margin-top:24px">Interne Bescheinigung über den Lernstand in der Lern-App. Ersetzt kein IHK-Prüfungszeugnis. Prüfungsreife = Anteil sicher gelernter Fragen aus früheren IHK-Abschlussprüfungen.</p>
  </div>`;
  printHtml(docHtml(`Lernstandsbescheinigung ${a.name}`, body)).catch(() => {});
}

/** Fragen, die gerade die meisten Azubis falsch haben – mit Knopf „als Test schicken". */
/** Ausbilder-Konten: Einmal-Passwort für Kolleginnen und Kollegen, die ihr Passwort vergessen haben. */
function Trainers({ list }: { list: NonNullable<Dash['trainers']> }) {
  const t = useTheme();
  const { account } = useAccount();
  const [temp, setTemp] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const reset = async (id: string) => {
    if (!account) return;
    setErr(null);
    try {
      const r = await call<{ tempPassword: string }>(account.server, `/api/users/${id}`, { token: account.token, body: { resetPassword: true } });
      setTemp((m) => ({ ...m, [id]: r.tempPassword }));
    } catch (e) {
      setErr(errText(e));
    }
  };
  return (
    <Card style={{ gap: 10 }}>
      <Title size={16} accessibilityRole="header">Ausbilder-Konten</Title>
      {list.map((x) => (
        <View key={x.id} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontWeight: '700' }}>{x.name}{x.me ? ' (du)' : ''}</Text>
              <Muted style={{ fontSize: 12 }}>{x.ownPassword ? 'Eigenes Passwort gesetzt' : 'Noch kein eigenes Passwort'}</Muted>
            </View>
            {!x.me ? <Button title="Einmal-Passwort" icon="key-outline" variant="secondary" style={{ paddingVertical: 10 }} onPress={() => reset(x.id)} label={`Einmal-Passwort für ${x.name} erstellen`} /> : null}
          </Row>
          {temp[x.id] ? (
            <Text selectable accessibilityLiveRegion="polite" style={{ color: t.text, fontWeight: '700' }}>
              Einmal-Passwort für {x.name}: {temp[x.id]} (7 Tage gültig, nur jetzt sichtbar)
            </Text>
          ) : null}
        </View>
      ))}
      {err ? <Text style={{ color: t.error }}>{err}</Text> : null}
    </Card>
  );
}

function HardQuestions({ list, lj }: { list: [string, number][]; lj: number }) {
  const t = useTheme();
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(0, 5);
  const top = list.slice(0, 10).map(([id]) => id);
  return (
    <>
      <SectionTitle>Häufigste Fehlerfragen</SectionTitle>
      <Card style={{ gap: 12 }}>
        <Muted style={{ fontSize: 12 }}>Fragen, die mehrere Azubis zuletzt falsch beantwortet haben – nur zusammengezählt, ohne Namen.</Muted>
        {shown.map(([id, n]) => {
          const q = QUESTION_BY_ID[id];
          return (
            <View key={id} style={{ gap: 4 }}>
              <Row style={{ alignItems: 'flex-start', gap: 10 }}>
                <View style={{ minWidth: 34, paddingHorizontal: 6, height: 26, borderRadius: 8, backgroundColor: t.errorSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: t.error, fontWeight: '800', fontSize: 13 }}>{n}×</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.text, fontSize: 13, lineHeight: 18 }} numberOfLines={3}>{q.q}</Text>
                  <Muted style={{ fontSize: 11, marginTop: 2 }}>
                    {THEMEN[q.t]?.icon} {THEMEN[q.t]?.name} · {examLabel(q.x)} Nr. {q.n} · richtig: {correctOf(q).map((i) => String.fromCharCode(65 + i)).join(', ')}
                  </Muted>
                </View>
              </Row>
            </View>
          );
        })}
        {!list.length ? <Muted>Noch keine Daten – erscheint, sobald mindestens zwei Azubis dieselbe Frage falsch haben.</Muted> : null}
        {list.length > 5 ? (
          <Pressable accessibilityRole="button" onPress={() => setAll(!all)}>
            <Text style={{ color: t.primary2, fontWeight: '700' }}>{all ? 'weniger anzeigen' : `alle ${list.length} anzeigen`}</Text>
          </Pressable>
        ) : null}
        {top.length >= 3 ? (
          <Button
            title={`Top ${top.length} als Test schicken`}
            icon="paper-plane"
            variant="accent"
            onPress={() => router.push({ pathname: '/test-neu', params: { ids: top.join(','), title: 'Häufigste Fehler der Gruppe', lj: lj ? String(lj) : '' } })}
          />
        ) : null}
      </Card>
    </>
  );
}
