import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { CatalogEmpty } from '../../components/catalog-empty';
import React, { useMemo } from 'react';
import { Platform, Pressable, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, IconBubble, WRAP, Muted, ProgressBar, Row, Screen, SectionTitle, Title, type IconName } from '../../components/ui';
import { AnimatedRing, BrandMark, CountUp, Glow, Shine, Tilt3D } from '../../components/premium';
import { computeReadiness, pct } from '../../lib/readiness';
import { CARDS, FAECHER, QUESTIONS } from '../../data';
import { useAccount } from '../../lib/account';
import { computeBadges } from '../../lib/badges';
import { useNews } from '../../lib/news';
import { STATUS, weekKey, type Report } from '../../lib/reports';
import { useRemote } from '../../lib/remote';
import { dayKey, isMastered, streakDays, useProgress } from '../../lib/progress';
import { dueLabel, useTests } from '../../lib/tests';
import { dueCards, dueReviews, wrongQuestions } from '../../lib/select';
import { computePlan } from '../../lib/studyplan';
import { useDuels } from '../../lib/duels';
import { PopIn } from '../../components/motion';
import { computeXp, levelOf, levelTitle } from '../../lib/xp';
import { FACH, THEMEN, useTheme } from '../../lib/theme';

function greeting() {
  const h = new Date().getHours();
  if (h < 11) return 'Guten Morgen';
  if (h < 18) return 'Hallo';
  return 'Guten Abend';
}

const HERO_SUB = '#E3EBFC'; // ≥ 4,5:1 auf dem gesamten Hero-Verlauf

export default function Home() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { state } = useProgress();
  const today = state.days[dayKey()] ?? 0;
  const streak = streakDays(state.days);
  const wrong = useMemo(() => wrongQuestions(state.q).length, [state.q]);
  const reviews = useMemo(() => dueReviews(state.q), [state.q]);
  const due = useMemo(() => dueCards(state.c).length, [state.c]);
  const ready = useMemo(() => (QUESTIONS.length ? computeReadiness(state) : null), [state.q, state.days]);
  const weak = useMemo(() => weakTopics(state.q), [state.q]);

  const perFach = useMemo(
    () =>
      FAECHER.map((f) => {
        const qs = QUESTIONS.filter((q) => q.f === f);
        const mastered = qs.filter((q) => isMastered(state.q[q.id])).length;
        const seen = qs.filter((q) => state.q[q.id]).length;
        return { f, total: qs.length, mastered, seen };
      }),
    [state.q],
  );
  const lvl = useMemo(() => levelOf(computeXp(state)), [state.q]);
  const goalDone = today >= state.goal;
  const first = (state.name || '').trim().split(/\s+/)[0];
  const compact = width < 360;

  const header = (
    <LinearGradient colors={t.heroGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + 14, paddingHorizontal: 20, paddingBottom: 64, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden' }}>
      {/* Lichtquellen: Cyan oben rechts, Blau unten links – geben dem Kopf Tiefe */}
      <Glow size={300} style={{ top: -120, right: -90 }} />
      <Glow size={240} color="#6EA8FF" style={{ bottom: -140, left: -100 }} />
      <Shine delay={500} />
      <View style={{ width: '100%', maxWidth: 760, alignSelf: 'center' }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <BrandMark size={34} />
          <View
            accessible
            accessibilityLabel={`Lernserie: ${streak} ${streak === 1 ? 'Tag' : 'Tage'}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.22)', borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}
          >
            <Ionicons name="flame" size={16} color={t.accentText} />
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>{streak}</Text>
            <Text style={{ color: HERO_SUB, fontSize: 13 }}>{streak === 1 ? 'Tag' : 'Tage'}</Text>
          </View>
        </Row>

        <Row style={{ marginTop: 22, gap: 18, alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: HERO_SUB, fontSize: 15, fontWeight: '600' }}>{greeting()}{first ? `, ${first}` : ''}</Text>
            <Text accessibilityRole="header" style={{ color: '#fff', fontSize: compact ? 25 : 29, lineHeight: compact ? 31 : 35, fontWeight: '800', marginTop: 4, letterSpacing: -0.6 }}>
              {ready && ready.seen ? 'Weiter geht’s zur Prüfung.' : 'Bereit für die Prüfung?'}
            </Text>
            <View style={{ marginTop: 14, gap: 6 }}>
              <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>
                Level {lvl.level} · {levelTitle(lvl.level)}
                <Text style={{ color: HERO_SUB, fontWeight: '500' }}>  {lvl.into}/{lvl.need} XP</Text>
              </Text>
              <ProgressBar value={lvl.into / lvl.need} height={6} color={t.accent} track="rgba(255,255,255,0.2)" label={`Level ${lvl.level}, Erfahrungspunkte`} />
            </View>
          </View>
          {ready ? (
            <AnimatedRing value={ready.readiness / 100} size={compact ? 96 : 112} stroke={10} track="rgba(255,255,255,0.16)" from="#22D3EE" to="#F2B640" label="Prüfungsreife">
              <Text style={{ color: '#fff', fontSize: compact ? 20 : 24, fontWeight: '800' }}>{pct(ready.readiness)}</Text>
              <Text style={{ color: HERO_SUB, fontSize: 11, fontWeight: '600' }}>prüfungsreif</Text>
            </AnimatedRing>
          ) : null}
        </Row>
      </View>
    </LinearGradient>
  );

  if (!QUESTIONS.length) {
    return (
      <Screen>
        <View style={{ marginBottom: 4 }}>
          <BrandMark size={34} light={false} />
        </View>
        <CatalogEmpty />
      </Screen>
    );
  }

  return (
    <Screen header={header}>
      {/* Hauptaktion: schwebt über dem Kopfbereich und neigt sich beim Antippen räumlich */}
      <PopIn>
        <Tilt3D
          onPress={() => router.push({ pathname: '/quiz', params: { mode: 'smart', n: '10' } })}
          accessibilityLabel={`Weiterlernen. ${reviews ? `${reviews} Wiederholungen fällig. ` : ''}10 Fragen, passend für dich ausgewählt.`}
          style={{ borderRadius: 26, ...depth(t, true) }}
        >
          <LinearGradient colors={t.dark ? ['#132A5E', '#0E1E45'] : ['#FFFFFF', '#F3F7FF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 26, padding: 18, borderWidth: 1, borderColor: t.dark ? '#2A4280' : '#D7E3FA' }}>
            <Row style={{ gap: 14 }}>
              <LinearGradient colors={['#F2C14E', '#E9A21F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="play" size={26} color="#2A1F00" style={{ marginLeft: 3 }} />
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1.1, textTransform: 'uppercase' }}>Deine nächste Runde</Text>
                <Text style={{ color: t.text, fontSize: 20, fontWeight: '800', marginTop: 2 }}>Weiterlernen</Text>
                <Text style={{ color: t.muted, fontSize: 14, marginTop: 2 }}>
                  {reviews ? `${reviews} Wiederholungen fällig · ` : ''}10 Fragen für dich
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={24} color={t.link} />
            </Row>
          </LinearGradient>
        </Tilt3D>
      </PopIn>

      <NewsBanner />
      <TestsBanner />
      <DuelBanner />

      {/* Tagesziel & Serie */}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Card style={{ flex: 1, padding: 16, gap: 10 }}>
          <Row style={{ gap: 10 }}>
            <AnimatedRing value={today / state.goal} size={56} stroke={7} from={goalDone ? '#4ADE80' : undefined} to={goalDone ? '#15803D' : undefined} label="Tagesziel">
              <Ionicons name={goalDone ? 'checkmark' : 'flag'} size={20} color={goalDone ? t.success : t.link} />
            </AnimatedRing>
            <Text style={{ color: t.text, fontSize: 26, fontWeight: '800' }}>
              {today}
              <Text style={{ color: t.muted, fontSize: 15, fontWeight: '600' }}>/{state.goal}</Text>
            </Text>
          </Row>
          <View>
            <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>{goalDone ? 'Tagesziel geschafft' : 'Tagesziel'}</Text>
            <Muted style={{ fontSize: 13, marginTop: 2 }}>{goalDone ? 'Jede weitere Frage zählt.' : `Noch ${state.goal - today} Fragen`}</Muted>
          </View>
        </Card>
        <Card style={{ flex: 1, padding: 16, gap: 10 }} accessibilityLabel={`Diese Woche ${ready?.week ?? 0} Fragen beantwortet`}>
          <Row style={{ gap: 10 }}>
            <IconBubble icon="trending-up" color={t.primary2} size={56} />
            <CountUp value={ready?.week ?? 0} style={{ color: t.text, fontSize: 26, fontWeight: '800' }} />
          </Row>
          <View>
            <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>Diese Woche</Text>
            <Muted style={{ fontSize: 13, marginTop: 2 }}>Fragen beantwortet</Muted>
          </View>
        </Card>
      </View>

      <ExamPlanCard />

      {/* Schwächen – nur aus echten Antworten berechnet */}
      {weak.length ? (
        <>
          <SectionTitle>Hier lohnt sich Üben</SectionTitle>
          <Card style={{ gap: 14 }}>
            {weak.map((w) => (
              <Pressable
                key={w.t}
                accessibilityRole="button"
                accessibilityLabel={`${THEMEN[w.t]?.name ?? w.t}: ${w.pct} Prozent richtig. 10 Fragen üben.`}
                onPress={() => router.push({ pathname: '/quiz', params: { mode: 'smart', t: w.t, n: '10' } })}
              >
                <Row style={{ gap: 12 }}>
                  <Text style={{ fontSize: 20 }}>{THEMEN[w.t]?.icon ?? '📘'}</Text>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={{ color: t.text, fontWeight: '700', fontSize: 14 }}>{THEMEN[w.t]?.name ?? w.t}</Text>
                    <ProgressBar value={w.pct / 100} height={6} color={w.pct < 50 ? t.error : t.primary2} />
                  </View>
                  <Text style={{ color: t.muted, fontWeight: '700', minWidth: 44, textAlign: 'right' }}>{w.pct} %</Text>
                </Row>
              </Pressable>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle>Schnellzugriff</SectionTitle>
      <QuickGrid wrong={wrong} due={due} compact={compact} />

      <SectionTitle>Deine Fächer</SectionTitle>
      {perFach.map(({ f, total, mastered, seen }) => (
        <Card key={f} onPress={() => router.push({ pathname: '/quiz', params: { mode: 'smart', f, n: '10' } })} accessibilityLabel={`${FACH[f].name}: ${Math.round((mastered / total) * 100)} Prozent sicher, ${seen} von ${total} bearbeitet`}>
          <Row>
            <IconBubble icon={FACH[f].icon as IconName} color={FACH[f].color} />
            <View style={{ flex: 1 }}>
              <Title size={16}>{FACH[f].short}</Title>
              <Muted style={{ fontSize: 13, marginTop: 2 }}>
                {total} Fragen · {seen} bearbeitet
              </Muted>
            </View>
            <Text style={{ color: t.text, fontWeight: '800', fontSize: 16 }}>{Math.round((mastered / total) * 100)} %</Text>
          </Row>
          <View style={{ marginTop: 14 }}>
            <ProgressBar value={mastered / total} color={FACH[f].color} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

/** Schatten für schwebende Elemente (Hauptaktion) */
function depth(t: ReturnType<typeof useTheme>, strong = false): ViewStyle {
  return Platform.select({
    ios: { shadowColor: t.dark ? '#000' : '#0B1E46', shadowOpacity: t.dark ? 0.5 : strong ? 0.18 : 0.1, shadowRadius: 24, shadowOffset: { width: 0, height: 14 } },
    android: { elevation: strong ? 10 : 4 },
    default: { boxShadow: `0 2px 4px ${t.shadow}, 0 18px 40px ${t.shadowStrong}` } as ViewStyle,
  }) as ViewStyle;
}

/** Die drei Themen mit der niedrigsten Trefferquote (ab 3 Antworten) */
function weakTopics(q: Record<string, { r: number; w: number }>) {
  const agg: Record<string, { r: number; w: number }> = {};
  for (const x of QUESTIONS) {
    const st = q[x.id];
    if (!st || !x.t) continue;
    const a = (agg[x.t] ??= { r: 0, w: 0 });
    a.r += st.r;
    a.w += st.w;
  }
  return Object.entries(agg)
    .filter(([, a]) => a.r + a.w >= 3)
    .map(([t, a]) => ({ t, pct: Math.round((a.r / (a.r + a.w)) * 100) }))
    .filter((x) => x.pct < 80)
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 3);
}

/** Alle Lernwege als einheitliches Kachelraster */
function QuickGrid({ wrong, due, compact }: { wrong: number; due: number; compact: boolean }) {
  const t = useTheme();
  const { state } = useProgress();
  const { account } = useAccount();
  const azubi = account?.role === 'azubi';
  const { data } = useRemote<{ reports: Report[] }>(azubi ? '/api/reports' : null);
  const badges = useMemo(() => computeBadges(state), [state]);
  const won = badges.filter((b) => b.done).length;
  const cur = data?.reports.find((r) => r.week === weekKey());
  const back = data?.reports.filter((r) => r.status === 'zurueck').length ?? 0;
  const heftSub = !azubi ? 'Lerngruppe nötig' : back ? `${back} zurückgegeben` : cur ? STATUS[cur.status].label : 'Woche eintragen';
  const tiles: { icon: IconName; color: string; title: string; sub: string; go: () => void; disabled?: boolean }[] = [
    { icon: 'refresh', color: t.error, title: 'Fehler', sub: wrong ? `${wrong} offen` : 'keine offen', disabled: !wrong, go: () => router.push({ pathname: '/quiz', params: { mode: 'wrong' } }) },
    { icon: 'albums', color: '#7758F5', title: 'Karten', sub: due ? `${due} fällig` : `${CARDS.length} Karten`, go: () => router.push({ pathname: '/karten-lernen', params: {} }) },
    { icon: 'stopwatch', color: t.primary2, title: 'Prüfung', sub: 'simulieren', go: () => router.push('/pruefung') },
    { icon: 'sparkles', color: '#0B7F98', title: 'KI-Coach', sub: 'fragen & üben', go: () => router.push('/coach') },
    { icon: 'flash', color: '#C2185B', title: 'Blitz', sub: '60 Sekunden', go: () => router.push('/blitz') },
    { icon: 'timer', color: '#466DE3', title: 'Fokus', sub: '25 Minuten', go: () => router.push('/fokus') },
    { icon: 'book', color: t.accentText, title: 'Berichtsheft', sub: heftSub, go: () => router.push('/berichtsheft') },
    { icon: 'medal', color: '#946E14', title: 'Erfolge', sub: `${won}/${badges.length}`, go: () => router.push('/statistik') },
    { icon: 'search', color: t.link, title: 'Suche', sub: 'alle Fragen', go: () => router.push('/suche') },
  ];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {tiles.map((x) => (
        <View key={x.title} style={{ flexBasis: compact ? '46%' : '30%', flexGrow: 1 }}>
          <QuickTile icon={x.icon} color={x.color} title={x.title} sub={x.sub} disabled={x.disabled} onPress={x.go} />
        </View>
      ))}
    </View>
  );
}

/** Countdown bis zur Prüfung + Wochenplan mit Fokus-Themen */
function ExamPlanCard() {
  const t = useTheme();
  const { state, setGoal } = useProgress();
  const plan = useMemo(() => computePlan(state), [state]);
  if (!state.loaded) return null;
  if (!plan) {
    return (
      <Card onPress={() => router.push('/statistik')}>
        <Row>
          <IconBubble icon="calendar" color={t.primary2} />
          <View style={{ flex: 1 }}>
            <Title size={16}>Prüfungstermin eintragen</Title>
            <Muted style={{ fontSize: 13 }}>Für Countdown und persönlichen Wochenplan</Muted>
          </View>
          <Ionicons name="chevron-forward" size={20} color={t.muted} />
        </Row>
      </Card>
    );
  }
  return (
    <Card style={{ gap: 12 }}>
      <Row>
        <View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800' }}>{plan.days}</Text>
          <Text style={{ color: '#DCE7FF', fontSize: 11 }}>{plan.days === 1 ? 'Tag' : 'Tage'}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Title size={16}>{plan.days === 0 ? 'Heute ist Prüfung!' : 'bis zur Prüfung'}</Title>
          <Muted style={{ fontSize: 13, marginTop: 2 }}>{plan.tip}</Muted>
        </View>
      </Row>
      {plan.days > 0 ? (
        <>
          <Muted style={{ fontSize: 13 }}>
            Noch {plan.open} Fragen nicht sicher. Empfehlung: etwa <Text style={{ fontWeight: '800', color: t.text }}>{plan.perDay} Fragen pro Tag</Text>.
          </Muted>
          {plan.perDay !== state.goal ? (
            <Button title={`Als Tagesziel übernehmen (${plan.perDay})`} variant="secondary" icon="flag" onPress={() => setGoal(plan.perDay)} />
          ) : null}
          <Title size={15}>Fokus diese Woche</Title>
          {plan.focus.map((f) => (
            <Pressable accessibilityRole="button" key={f.t} onPress={() => router.push({ pathname: '/quiz', params: { mode: 'smart', t: f.t, n: '10' } })}>
              <Row style={{ gap: 10 }}>
                <Text style={{ fontSize: 20 }}>{THEMEN[f.t].icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.text, fontWeight: '700' }}>{THEMEN[f.t].name}</Text>
                  <ProgressBar value={f.pct / 100} height={6} color={f.pct < 50 ? t.error : t.primary2} />
                </View>
                <Text style={{ color: t.muted, fontWeight: '700', width: 44, textAlign: 'right' }}>{f.pct} %</Text>
                <Ionicons name="play-circle" size={24} color={t.primary2} />
              </Row>
            </Pressable>
          ))}
          {plan.phase !== 'lernen' ? (
            <Button title="Prüfung simulieren" icon="stopwatch" variant="accent" onPress={() => router.push('/pruefung')} />
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

/** Offene Duell-Herausforderungen */
function DuelBanner() {
  const t = useTheme();
  const { account } = useAccount();
  const { data } = useDuels(account?.role === 'azubi');
  const open = (data?.duels ?? []).filter((d) => !d.mine);
  if (!open.length) return null;
  return (
    <Card onPress={() => router.push('/duell')} style={{ borderColor: t.accentText, borderWidth: 1.5 }}>
      <Row>
        <Text style={{ fontSize: 26 }}>⚔️</Text>
        <View style={{ flex: 1 }}>
          <Title size={16}>{open.length === 1 ? `${open[0].opponent.name} fordert dich heraus!` : `${open.length} Duelle warten auf dich`}</Title>
          <Muted style={{ fontSize: 13 }}>10 Fragen – zeig, was du kannst</Muted>
        </View>
        <Ionicons name="chevron-forward" size={20} color={t.text} />
      </Row>
    </Card>
  );
}

/** Neueste ungelesene Nachricht vom Ausbilder */
function NewsBanner() {
  const t = useTheme();
  const { account } = useAccount();
  const { unread } = useNews();
  if (!account || account.role !== 'azubi' || !unread.length) return null;
  const n = unread[0];
  return (
    <Card onPress={() => router.push('/nachrichten')} style={{ borderColor: n.important ? t.accentText : t.primary2, borderWidth: 1.5 }}>
      <Row>
        <IconBubble icon={n.important ? 'alert-circle' : 'megaphone'} color={n.important ? t.accentText : t.primary2} />
        <View style={{ flex: 1 }}>
          <Title size={16}>{unread.length === 1 ? 'Neue Nachricht' : `${unread.length} neue Nachrichten`}</Title>
          <Muted style={{ fontSize: 13 }} >
            {n.title}
          </Muted>
        </View>
        <Ionicons name="chevron-forward" size={20} color={t.text} />
      </Row>
    </Card>
  );
}

/** Offene Tests vom Ausbilder – nur sichtbar, wenn man einer Lerngruppe beigetreten ist */
function TestsBanner() {
  const t = useTheme();
  const { account } = useAccount();
  const { tests } = useTests();
  if (!account) return null;
  if (account.role === 'ausbilder') {
    return (
      <Card onPress={() => router.push('/tests')} style={{ backgroundColor: t.accentSoft, borderColor: t.accentSoft }}>
        <Row>
          <IconBubble icon="paper-plane" color={t.accentText} />
          <View style={{ flex: 1 }}>
            <Title size={16}>Tests an Azubis schicken</Title>
            <Muted style={{ fontSize: 13 }}>{tests ? `${tests.length} verschickt` : 'Tests erstellen und auswerten'}</Muted>
          </View>
          <Ionicons name="chevron-forward" size={20} color={t.muted} />
        </Row>
      </Card>
    );
  }
  const open = (tests ?? []).filter((x) => !x.result);
  if (!open.length) return null;
  const next = [...open].sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity))[0];
  const due = dueLabel(next.due);
  return (
    <Card onPress={() => router.push('/tests')} style={{ backgroundColor: t.accentSoft, borderColor: t.accentText, borderWidth: 1.5 }}>
      <Row>
        <IconBubble icon="document-text" color={t.accentText} />
        <View style={{ flex: 1 }}>
          <Title size={16}>
            {open.length === 1 ? 'Neuer Test vom Ausbilder' : `${open.length} offene Tests vom Ausbilder`}
          </Title>
          <Muted style={{ fontSize: 13 }}>
            {next.title}
            {due ? ` · ${due.text}` : ''}
          </Muted>
        </View>
        <Ionicons name="chevron-forward" size={20} color={t.text} />
      </Row>
    </Card>
  );
}

function QuickTile({ icon, color, title, sub, onPress, disabled }: { icon: IconName; color: string; title: string; sub: string; onPress: () => void; disabled?: boolean }) {
  const t = useTheme();
  // Nicht verfügbar: gestrichelter Rahmen statt blasser Schrift – Text bleibt lesbar (Kontrast WCAG 1.4.3).
  const body = (
    <View style={{ backgroundColor: t.card, borderRadius: 20, padding: 14, minHeight: 112, borderWidth: disabled ? 1.5 : 1, borderStyle: disabled ? 'dashed' : 'solid', borderColor: disabled ? t.inputBorder : t.border, ...(disabled ? {} : depth(t)) }}>
      <IconBubble icon={icon} color={color} size={40} />
      <Text style={[WRAP, { color: t.text, fontSize: 14, fontWeight: '700', marginTop: 10 }]}>
        {title}
      </Text>
      <Muted style={{ fontSize: 12, marginTop: 2 }}>{sub}</Muted>
    </View>
  );
  if (disabled) {
    return (
      <View accessible accessibilityLabel={`${title}, ${sub}, gerade nicht verfügbar`}>
        {body}
      </View>
    );
  }
  return (
    <Tilt3D onPress={onPress} tilt={9} accessibilityLabel={`${title}, ${sub}`}>
      {body}
    </Tilt3D>
  );
}
