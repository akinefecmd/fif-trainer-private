import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { CatalogEmpty } from '../../components/catalog-empty';
import React, { useMemo } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, IconBubble, Muted, ProgressBar, Ring, Row, Screen, SectionTitle, Title, type IconName, PageTitle } from '../../components/ui';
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
import { PopIn, Pulse } from '../../components/motion';
import { computeXp, levelOf, levelTitle } from '../../lib/xp';
import { FACH, THEMEN, useTheme } from '../../lib/theme';

function greeting() {
  const h = new Date().getHours();
  if (h < 11) return 'Guten Morgen';
  if (h < 18) return 'Hallo';
  return 'Guten Abend';
}

export default function Home() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { state } = useProgress();
  const today = state.days[dayKey()] ?? 0;
  const streak = streakDays(state.days);
  const wrong = useMemo(() => wrongQuestions(state.q).length, [state.q]);
  const reviews = useMemo(() => dueReviews(state.q), [state.q]);
  const due = useMemo(() => dueCards(state.c).length, [state.c]);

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
  const masteredAll = perFach.reduce((s, x) => s + x.mastered, 0);
  const lvl = useMemo(() => levelOf(computeXp(state)), [state.q]);

  const header = (
    <LinearGradient colors={t.heroGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + 18, paddingHorizontal: 20, paddingBottom: 52, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }}>
      <View style={{ alignItems: 'center', marginBottom: 14 }}>
        <View style={{ width: 172, height: 44, borderRadius: 8, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 }}>
          <Image
            source={require('../../../assets/mobiel-logo.png')}
            style={{ width: 152, height: 35, resizeMode: 'contain' }}
          />
        </View>
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#CFEDE4', fontSize: 15, fontWeight: '600' }}>{greeting()} 👋</Text>
          <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 2, letterSpacing: -0.5 }}>FiF Trainer</Text>
          <Text style={{ color: '#CFEDE4', fontSize: 14, marginTop: 4 }}>Fachkraft im Fahrbetrieb · IHK-Abschlussprüfung</Text>
          <View style={{ marginTop: 10, gap: 4, maxWidth: 260 }}>
            <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>
              ⭐ Level {lvl.level} · {levelTitle(lvl.level)}
              <Text style={{ color: '#CFEDE4', fontWeight: '600' }}>  {lvl.into}/{lvl.need} XP</Text>
            </Text>
            <ProgressBar value={lvl.into / lvl.need} height={6} color={t.accent} track="rgba(255,255,255,0.22)" />
          </View>
        </View>
        <View style={{ backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center' }}>
          <Text style={{ fontSize: 22 }}>🔥</Text>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{streak}</Text>
          <Text style={{ color: '#CFEDE4', fontSize: 11 }}>{streak === 1 ? 'Tag' : 'Tage'}</Text>
        </View>
      </Row>
    </LinearGradient>
  );

  if (!QUESTIONS.length) {
    return (
      <Screen>
        <PageTitle title="Start" />
        <CatalogEmpty />
      </Screen>
    );
  }

  return (
    <Screen header={header}>
      <NewsBanner />
      <TestsBanner />
      <DuelBanner />
      <Card>
        <Row style={{ gap: 18 }}>
          <Ring value={today / state.goal} size={92} stroke={10} color={today >= state.goal ? t.accent : t.primary2}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: t.text }}>{today}</Text>
            <Text style={{ fontSize: 11, color: t.muted }}>von {state.goal}</Text>
          </Ring>
          <View style={{ flex: 1 }}>
            <Title>{today >= state.goal ? 'Tagesziel geschafft! 🎉' : 'Dein Tagesziel'}</Title>
            <Muted style={{ marginTop: 4 }}>
              {today >= state.goal ? 'Stark! Jede weitere Frage festigt dein Wissen.' : `Noch ${state.goal - today} Fragen bis zum Ziel.`}
            </Muted>
            <Muted style={{ marginTop: 8, fontSize: 13 }}>
              {masteredAll} von {QUESTIONS.length} Fragen sicher
            </Muted>
          </View>
        </Row>
      </Card>

      <Pulse active={today < state.goal}>
      <Card onPress={() => router.push({ pathname: '/quiz', params: { mode: 'smart', n: '10' } })} style={{ backgroundColor: t.primary, borderColor: t.primary }}>
        <Row>
          <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="flash" size={28} color={t.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800' }}>Weiterlernen</Text>
            <Text style={{ color: '#E3EEF8', fontSize: 14, marginTop: 2 }}>
              {reviews ? `${reviews} Wiederholungen fällig · ` : ''}10 Fragen – passend für dich ausgewählt
            </Text>
          </View>
          <Ionicons name="arrow-forward-circle" size={34} color="#fff" />
        </Row>
      </Card>
      </Pulse>

      <CoachCard />

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <QuickTile
          icon="refresh"
          color={t.error}
          title="Fehler"
          sub={wrong ? `${wrong} wiederholen` : 'keine offen'}
          disabled={!wrong}
          onPress={() => router.push({ pathname: '/quiz', params: { mode: 'wrong' } })}
        />
        <QuickTile
          icon="albums"
          color="#8457EA"
          title="Karten"
          sub={due ? `${due} fällig` : `${CARDS.length} Karten`}
          onPress={() => router.push({ pathname: '/karten-lernen', params: {} })}
        />
        <QuickTile icon="stopwatch" color={t.accent} title="Prüfung" sub="simulieren" onPress={() => router.push('/pruefung')} />
      </View>

      <ExamPlanCard />

      <FunRow />

      <ExtrasRow />

      <SectionTitle>Deine Fächer</SectionTitle>
      {perFach.map(({ f, total, mastered, seen }) => (
        <Card key={f} onPress={() => router.push({ pathname: '/quiz', params: { mode: 'smart', f, n: '10' } })}>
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
          <IconBubble icon="calendar" color="#2F6EEB" />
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
        <View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: '#2F6EEB', alignItems: 'center', justifyContent: 'center' }}>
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
    <Card onPress={() => router.push('/duell')} style={{ borderColor: t.accent, borderWidth: 1.5 }}>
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
    <Card onPress={() => router.push('/nachrichten')} style={{ borderColor: n.important ? t.accent : '#2F6EEB', borderWidth: 1.5 }}>
      <Row>
        <IconBubble icon={n.important ? 'alert-circle' : 'megaphone'} color={n.important ? t.accent : '#2F6EEB'} />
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

/** KI-Lerncoach: Einstieg in den Chat */
function CoachCard() {
  const t = useTheme();
  return (
    <PopIn delay={120}>
      <Card onPress={() => router.push('/coach')} style={{ borderColor: t.primary2, borderWidth: 1.5 }}>
        <Row>
          <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: t.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 28 }}>🤖</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Title size={17}>KI-Lerncoach</Title>
            <Muted style={{ fontSize: 13, marginTop: 2 }}>Frag alles zur Prüfung, lass dich abfragen oder hol dir einen Lernzettel</Muted>
          </View>
          <Ionicons name="chatbubbles" size={26} color={t.primary2} />
        </Row>
      </Card>
    </PopIn>
  );
}

/** Blitz-Runde und Fokus-Timer */
function FunRow() {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <QuickTile icon="flash" color="#E11D74" title="Blitz-Runde" sub="60 Sek. Speed-Quiz" onPress={() => router.push('/blitz')} />
      <QuickTile icon="timer" color="#0EA5E9" title="Fokus-Timer" sub="25 Min. konzentriert" onPress={() => router.push('/fokus')} />
    </View>
  );
}

/** Berichtsheft, Erfolge und Suche als kleine Kacheln */
function ExtrasRow() {
  const { state } = useProgress();
  const { account } = useAccount();
  const azubi = account?.role === 'azubi';
  const { data } = useRemote<{ reports: Report[] }>(azubi ? '/api/reports' : null);
  const badges = useMemo(() => computeBadges(state), [state]);
  const won = badges.filter((b) => b.done).length;
  const cur = data?.reports.find((r) => r.week === weekKey());
  const back = data?.reports.filter((r) => r.status === 'zurueck').length ?? 0;
  const heftSub = !azubi ? 'Lerngruppe nötig' : back ? `${back} zurückgegeben` : cur ? STATUS[cur.status].label : 'Woche eintragen';
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <QuickTile icon="book" color="#B35C09" title="Berichtsheft" sub={heftSub} onPress={() => router.push('/berichtsheft')} />
      <QuickTile icon="medal" color="#F2A900" title="Erfolge" sub={`${won}/${badges.length}`} onPress={() => router.push('/statistik')} />
      <QuickTile icon="search" color="#2F6EEB" title="Suche" sub="alle Fragen" onPress={() => router.push('/suche')} />
    </View>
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
          <IconBubble icon="paper-plane" color={t.accent} />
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
    <Card onPress={() => router.push('/tests')} style={{ backgroundColor: t.accentSoft, borderColor: t.accent, borderWidth: 1.5 }}>
      <Row>
        <IconBubble icon="document-text" color={t.accent} />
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
  return (
    // Nicht verfügbar: gestrichelter Rahmen statt blasser Schrift – Text bleibt lesbar (Kontrast WCAG 1.4.3).
    <Card
      onPress={disabled ? undefined : onPress}
      accessibilityLabel={disabled ? `${title}, ${sub}, gerade nicht verfügbar` : undefined}
      style={{ flex: 1, padding: 14, ...(disabled ? { borderStyle: 'dashed' as const, borderWidth: 1.5, shadowOpacity: 0, elevation: 0 } : {}) }}
    >
      <IconBubble icon={icon} color={color} size={40} />
      <Title size={15} style={{ marginTop: 10 }}>
        {title}
      </Title>
      <Muted style={{ fontSize: 12, marginTop: 2 }}>{sub}</Muted>
    </Card>
  );
}
