import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TierBadge, TierList, type Entry } from '../components/rank';
import { Card, Chip, Muted, ProgressBar, Row, SectionTitle, Title } from '../components/ui';
import { FAECHER, type Fach } from '../data';
import { agoLabel, call, useAccount } from '../lib/account';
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
}
interface Dash {
  groupName: string;
  groupCode: string;
  azubis: Azubi[];
  themes: Record<string, { n: number; ok: number }>;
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
    const all = data.azubis.filter((a) => !lj || a.lehrjahr === lj);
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
    return { all, active, avg, ready, act7, weekSum, inactive, perFach, list, themeList, now };
  }, [data, sort, lj]);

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
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/rangliste'))} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center' }}>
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
            <Kpi wide={wide} icon="pulse" color="#2F6FED" value={`${view.act7}/${view.all.length}`} label="aktiv (7 Tage)" />
            <Kpi wide={wide} icon="flash" color={t.accent} value={`${view.weekSum}`} label="Fragen diese Woche" />
          </View>

          <Card onPress={() => router.push('/tests')} style={{ backgroundColor: t.primary, borderColor: t.primary }}>
            <Row>
              <Ionicons name="paper-plane" size={26} color="#fff" />
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>Tests</Text>
                <Text style={{ color: '#ffffffcc', fontSize: 13 }}>Test nach Fach, Thema und Lehrjahr zusammenstellen, verschicken und Ergebnisse ansehen</Text>
              </View>
              <Ionicons name="chevron-forward" size={22} color="#fff" />
            </Row>
          </Card>

          {view.inactive.length ? (
            <Card style={{ backgroundColor: t.accentSoft, borderColor: t.accentSoft }}>
              <Row style={{ alignItems: 'flex-start' }}>
                <Ionicons name="alert-circle" size={22} color={t.accent} />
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
                      <Pressable key={s} onPress={() => setSort(s)}>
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
                <AzubiRow key={a.id} a={a} now={view.now} open={open === a.id} onPress={() => setOpen(open === a.id ? null : a.id)} />
              ))}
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
                      <ProgressBar value={p} height={6} color={p < 0.5 ? t.error : p < 0.7 ? t.accent : t.primary2} />
                    </View>
                  );
                })}
                {!view.themeList.length ? <Muted>Noch keine Daten.</Muted> : null}
              </Card>
              <Muted style={{ fontSize: 11 }}>
                Note = „wenn heute Prüfung wäre“: Anteil sicher gelernter Fragen (2× richtig in Folge = 100 %, zuletzt richtig = 60 %) über alle {view.active[0]?.total || 1476} Fragen, Mittel der drei Fächer, umgerechnet mit dem IHK-Notenschlüssel.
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

function AzubiRow({ a, now, open, onPress }: { a: Azubi; now: number; open: boolean; onPress: () => void }) {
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
    <Card onPress={onPress} style={{ padding: 14, gap: 10 }}>
      <Row>
        <TierBadge tier={a.tier} size={38} />
        <View style={{ flex: 1, gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ color: t.text, fontSize: 15, fontWeight: '700', flex: 1 }} numberOfLines={1}>
              {a.name} <Text style={{ color: t.muted, fontWeight: '500', fontSize: 12 }}>· {a.lehrjahr}. LJ</Text>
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
