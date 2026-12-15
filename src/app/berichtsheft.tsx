import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { BackHeader, Button, Card, Input, Muted, Page, Row, SectionTitle, Title } from '../components/ui';
import { useAccount } from '../lib/account';
import { dateLabel, errText, useApi, useRemote } from '../lib/remote';
import { shiftWeek, STATUS, weekKey, weekLabel, type Report } from '../lib/reports';
import { docHtml, esc, printHtml } from '../lib/share';
import { useTheme } from '../lib/theme';

export default function Berichtsheft() {
  const { account } = useAccount();
  const { user } = useLocalSearchParams<{ user?: string }>();
  if (!account) {
    return (
      <Page>
        <BackHeader title="Berichtsheft" />
        <Muted>Tritt zuerst unter „Rangliste“ deiner Lerngruppe bei – das Berichtsheft wird beim Ausbilder abgezeichnet.</Muted>
      </Page>
    );
  }
  if (account.role === 'ausbilder') return user ? <TrainerAzubi id={user} /> : <TrainerOverview />;
  return <AzubiHeft name={account.name} lehrjahr={account.lehrjahr} />;
}

// ---------------------------------------------------------------- Azubi

const EMPTY = { abteilung: '', betrieb: '', unterweisung: '', schule: '', stunden: '' };

function AzubiHeft({ name, lehrjahr }: { name: string; lehrjahr: number }) {
  const t = useTheme();
  const api = useApi();
  const { data, error, reload } = useRemote<{ reports: Report[] }>('/api/reports');
  const [week, setWeek] = useState(weekKey());
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const reports = useMemo(() => data?.reports ?? [], [data]);
  const cur = reports.find((r) => r.week === week);
  const locked = cur?.status === 'eingereicht' || cur?.status === 'abgezeichnet';
  const isFuture = week > weekKey();

  useEffect(() => {
    setForm(cur ? { abteilung: cur.abteilung, betrieb: cur.betrieb, unterweisung: cur.unterweisung, schule: cur.schule, stunden: cur.stunden ? String(cur.stunden).replace('.', ',') : '' } : EMPTY);
    setMsg(null);
  }, [cur, week]);

  const save = async (submit: boolean) => {
    setBusy(true);
    setMsg(null);
    try {
      await api(`/api/reports/${week}`, { body: { ...form, stunden: Number(form.stunden.replace(',', '.')) || 0, submit } });
      await reload();
      setMsg({ ok: true, text: submit ? 'Eingereicht – dein Ausbilder wird es prüfen.' : 'Entwurf gespeichert.' });
    } catch (e) {
      setMsg({ ok: false, text: errText(e) });
    } finally {
      setBusy(false);
    }
  };
  const set = (k: keyof typeof EMPTY) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const filled = form.betrieb.trim().length >= 10;
  const signed = reports.filter((r) => r.status === 'abgezeichnet').length;

  return (
    <Page>
      <BackHeader title="Berichtsheft" subtitle="Ausbildungsnachweis – wöchentlich" />
      {error ? <Text style={{ color: t.error, fontWeight: '600' }}>{error}</Text> : null}

      <Card style={{ gap: 4 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" onPress={() => setWeek(shiftWeek(week, -1))} hitSlop={12}>
            <Ionicons name="chevron-back-circle" size={34} color={t.primary2} />
          </Pressable>
          <View style={{ alignItems: 'center', flex: 1 }}>
            <Title size={16}>{weekLabel(week)}</Title>
            <StatusPill r={cur} />
          </View>
          <Pressable accessibilityRole="button" onPress={() => !isFuture && setWeek(shiftWeek(week, 1))} hitSlop={12} disabled={shiftWeek(week, 1) > weekKey()}>
            <Ionicons name="chevron-forward-circle" size={34} color={shiftWeek(week, 1) > weekKey() ? t.cardAlt : t.primary2} />
          </Pressable>
        </Row>
      </Card>

      {cur?.comment ? (
        <Card style={{ backgroundColor: cur.status === 'zurueck' ? t.errorSoft : t.successSoft, borderColor: 'transparent' }}>
          <Row style={{ alignItems: 'flex-start' }}>
            <Ionicons name="chatbubble-ellipses" size={20} color={cur.status === 'zurueck' ? t.error : t.success} />
            <View style={{ flex: 1 }}>
              <Title size={14}>Anmerkung vom Ausbilder</Title>
              <Text style={{ color: t.text, marginTop: 2 }}>{cur.comment}</Text>
            </View>
          </Row>
        </Card>
      ) : null}

      <Card style={{ gap: 10 }}>
        <Row style={{ gap: 10 }}>
          <View style={{ flex: 2, gap: 6 }}>
            <Muted style={{ fontSize: 13, fontWeight: '700' }}>Abteilung / Einsatzort</Muted>
            <Input value={form.abteilung} onChange={set('abteilung')} placeholder="z. B. Leitstelle" editable={!locked} />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Muted style={{ fontSize: 13, fontWeight: '700' }}>Stunden</Muted>
            <Input value={form.stunden} onChange={set('stunden')} placeholder="38,5" editable={!locked} />
          </View>
        </Row>
        <Muted style={{ fontSize: 13, fontWeight: '700' }}>Betriebliche Tätigkeiten</Muted>
        <Input value={form.betrieb} onChange={set('betrieb')} placeholder={'Was hast du diese Woche gemacht?\n- …\n- …'} multiline lines={6} editable={!locked} />
        <Muted style={{ fontSize: 13, fontWeight: '700' }}>Unterweisungen, Schulungen</Muted>
        <Input value={form.unterweisung} onChange={set('unterweisung')} placeholder="z. B. Unterweisung Brandschutz" multiline lines={2} editable={!locked} />
        <Muted style={{ fontSize: 13, fontWeight: '700' }}>Berufsschule (Themen)</Muted>
        <Input value={form.schule} onChange={set('schule')} placeholder="z. B. LF 5 Fahrpläne · WiSo Sozialversicherung" multiline lines={2} editable={!locked} />
        {msg ? <Text style={{ color: msg.ok ? t.success : t.error, fontWeight: '600' }}>{msg.text}</Text> : null}
        {locked ? (
          <Muted style={{ textAlign: 'center' }}>
            {cur?.status === 'abgezeichnet' ? `Abgezeichnet von ${cur.signedBy} am ${dateLabel(cur.signedTs ?? 0)}.` : 'Liegt beim Ausbilder zur Prüfung – Änderungen erst nach Rückgabe.'}
          </Muted>
        ) : (
          <Row style={{ gap: 10 }}>
            <Button title="Speichern" variant="secondary" onPress={() => save(false)} disabled={busy} style={{ flex: 1 }} />
            <Button title="Einreichen" icon="checkmark-done" onPress={() => save(true)} disabled={busy || !filled} style={{ flex: 1.3 }} />
          </Row>
        )}
        {!locked && !filled ? <Muted style={{ fontSize: 12 }}>Zum Einreichen die betrieblichen Tätigkeiten ausfüllen (mind. 10 Zeichen).</Muted> : null}
      </Card>

      <SectionTitle right={signed ? <Pressable accessibilityRole="button" onPress={() => printReports(name, lehrjahr, reports)}><Text style={{ color: t.primary2, fontWeight: '700' }}>PDF / Drucken</Text></Pressable> : null}>
        Alle Wochen ({signed} abgezeichnet)
      </SectionTitle>
      {!data && !error ? <ActivityIndicator /> : null}
      {data && !reports.length ? <Muted>Noch keine Einträge. Fang mit dieser Woche an.</Muted> : null}
      {reports.map((r) => (
        <Card key={r.week} onPress={() => setWeek(r.week)} style={{ padding: 14, borderColor: r.week === week ? t.primary2 : t.border }}>
          <Row>
            <Ionicons name={STATUS[r.status].icon} size={22} color={STATUS[r.status].color} />
            <View style={{ flex: 1 }}>
              <Title size={14}>{weekLabel(r.week)}</Title>
              <Muted style={{ fontSize: 12 }} >{r.abteilung || '–'}</Muted>
            </View>
            <Text style={{ color: STATUS[r.status].color, fontWeight: '700', fontSize: 12 }}>{STATUS[r.status].label}</Text>
          </Row>
        </Card>
      ))}
    </Page>
  );
}

function StatusPill({ r }: { r?: Report }) {
  const t = useTheme();
  const s = r ? STATUS[r.status] : { label: 'Noch nicht angelegt', color: '#6B7584' };
  // Text in Textfarbe (Kontrast in hell und dunkel), Status-Farbe als Punkt und Tönung
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: s.color + '22', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, marginTop: 4 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: s.color }} />
      <Text style={{ color: t.text, fontWeight: '700', fontSize: 12 }}>{s.label}</Text>
    </View>
  );
}

// ---------------------------------------------------------------- Ausbilder

interface Overview {
  azubis: { id: string; name: string; lehrjahr: number; inactive: boolean; signed: number; pending: number; returned: number; last: string | null }[];
}

function TrainerOverview() {
  const t = useTheme();
  const { data, error } = useRemote<Overview>('/api/reports');
  const pending = (data?.azubis ?? []).reduce((s, a) => s + a.pending, 0);
  return (
    <Page>
      <BackHeader title="Berichtshefte" subtitle={data ? (pending ? `${pending} ${pending === 1 ? 'Woche wartet' : 'Wochen warten'} auf Abzeichnung` : 'Alles abgezeichnet') : ' '} />
      {error ? <Text style={{ color: t.error, fontWeight: '600' }}>{error}</Text> : null}
      {!data && !error ? <ActivityIndicator /> : null}
      {data?.azubis.map((a) => (
        <Card key={a.id} onPress={() => router.push({ pathname: '/berichtsheft', params: { user: a.id } })} style={{ padding: 14, opacity: a.inactive ? 0.55 : 1 }}>
          <Row>
            <View style={{ flex: 1 }}>
              <Title size={15}>
                {a.name} <Text style={{ color: t.muted, fontSize: 12, fontWeight: '500' }}>· {a.lehrjahr}. LJ{a.inactive ? ' · deaktiviert' : ''}</Text>
              </Title>
              <Muted style={{ fontSize: 12 }}>
                {a.signed} abgezeichnet{a.returned ? ` · ${a.returned} zurückgegeben` : ''} · zuletzt {a.last ? weekLabel(a.last).split(' · ')[0] : '–'}
              </Muted>
            </View>
            {a.pending ? (
              <View style={{ backgroundColor: STATUS.eingereicht.color, borderRadius: 999, minWidth: 26, height: 26, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}>
                <Text style={{ color: '#fff', fontWeight: '800' }}>{a.pending}</Text>
              </View>
            ) : null}
            <Ionicons name="chevron-forward" size={20} color={t.muted} />
          </Row>
        </Card>
      ))}
      {data && !data.azubis.length ? <Muted>Noch keine Azubis in der Gruppe.</Muted> : null}
    </Page>
  );
}

function TrainerAzubi({ id }: { id: string }) {
  const t = useTheme();
  const { data, error, reload } = useRemote<{ user: { id: string; name: string; lehrjahr: number }; reports: Report[] }>(`/api/reports?user=${id}`);
  const [open, setOpen] = useState<string | null>(null);
  const reports = data?.reports ?? [];
  useEffect(() => {
    if (open === null && reports.length) setOpen(reports.find((r) => r.status === 'eingereicht')?.week ?? '');
  }, [reports, open]);
  return (
    <Page>
      <BackHeader
        title={data?.user.name ?? 'Berichtsheft'}
        subtitle={data ? `${data.user.lehrjahr}. Lehrjahr · ${reports.filter((r) => r.status === 'abgezeichnet').length} von ${reports.length} Wochen abgezeichnet` : ' '}
      />
      {error ? <Text style={{ color: t.error, fontWeight: '600' }}>{error}</Text> : null}
      {!data && !error ? <ActivityIndicator /> : null}
      {data && reports.some((r) => r.status === 'abgezeichnet') ? (
        <Button title="Abgezeichnete Wochen als PDF" icon="print-outline" variant="secondary" onPress={() => printReports(data.user.name, data.user.lehrjahr, reports)} />
      ) : null}
      {data && !reports.length ? <Muted>Noch keine Einträge.</Muted> : null}
      {reports.map((r) => (
        <ReviewCard key={r.week} r={r} user={id} open={open === r.week} onToggle={() => setOpen(open === r.week ? '' : r.week)} onDone={reload} />
      ))}
    </Page>
  );
}

function ReviewCard({ r, user, open, onToggle, onDone }: { r: Report; user: string; open: boolean; onToggle: () => void; onDone: () => void }) {
  const t = useTheme();
  const api = useApi();
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const act = async (action: 'sign' | 'return') => {
    setBusy(true);
    setErr(null);
    try {
      await api(`/api/reports/${r.week}/review`, { body: { user, action, comment } });
      setComment('');
      onDone();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card style={{ gap: 10, borderColor: r.status === 'eingereicht' ? STATUS.eingereicht.color : t.border, borderWidth: r.status === 'eingereicht' ? 1.5 : undefined }}>
      <Pressable accessibilityRole="button" onPress={onToggle}>
        <Row>
          <Ionicons name={STATUS[r.status].icon} size={22} color={STATUS[r.status].color} />
          <View style={{ flex: 1 }}>
            <Title size={15}>{weekLabel(r.week)}</Title>
            <Muted style={{ fontSize: 12 }}>
              {r.abteilung || '–'}
              {r.stunden ? ` · ${String(r.stunden).replace('.', ',')} Std.` : ''}
            </Muted>
          </View>
          <Text style={{ color: STATUS[r.status].color, fontWeight: '700', fontSize: 12 }}>{STATUS[r.status].label}</Text>
        </Row>
      </Pressable>
      {open ? (
        <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: t.border, paddingTop: 10 }}>
          <Field label="Betriebliche Tätigkeiten" value={r.betrieb} />
          <Field label="Unterweisungen, Schulungen" value={r.unterweisung} />
          <Field label="Berufsschule" value={r.schule} />
          {r.comment ? <Field label="Anmerkung" value={r.comment} /> : null}
          {r.status === 'abgezeichnet' ? (
            <Text style={{ color: t.success, fontWeight: '700' }}>
              ✓ Abgezeichnet von {r.signedBy} am {dateLabel(r.signedTs ?? 0)}
            </Text>
          ) : null}
          {r.status === 'eingereicht' ? (
            <>
              <Input value={comment} onChange={setComment} placeholder="Anmerkung (optional, beim Zurückgeben empfohlen)" multiline lines={2} />
              {err ? <Text style={{ color: t.error }}>{err}</Text> : null}
              <Row style={{ gap: 10 }}>
                <Button title="Zurückgeben" icon="arrow-undo" variant="secondary" onPress={() => act('return')} disabled={busy} style={{ flex: 1 }} />
                <Button title="Abzeichnen" icon="checkmark-circle" onPress={() => act('sign')} disabled={busy} style={{ flex: 1 }} />
              </Row>
            </>
          ) : null}
          {r.status === 'entwurf' || r.status === 'zurueck' ? <Muted style={{ fontSize: 12 }}>Noch nicht eingereicht – der Azubi bearbeitet diese Woche.</Muted> : null}
        </View>
      ) : null}
    </Card>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  if (!value) return null;
  return (
    <View style={{ gap: 2 }}>
      <Muted style={{ fontSize: 12, fontWeight: '700' }}>{label}</Muted>
      <Text style={{ color: t.text, fontSize: 14, lineHeight: 20 }}>{value}</Text>
    </View>
  );
}

// ---------------------------------------------------------------- PDF

function printReports(name: string, lehrjahr: number, reports: Report[]) {
  const signed = reports.filter((r) => r.status === 'abgezeichnet').sort((a, b) => a.week.localeCompare(b.week));
  const block = (label: string, v: string) => (v ? `<p><b>${esc(label)}:</b><br><span class="pre">${esc(v)}</span></p>` : '');
  const body = `
    <h1>Ausbildungsnachweis</h1>
    <div class="muted">Fachkraft im Fahrbetrieb · ${esc(name)} · ${lehrjahr}. Ausbildungsjahr · erstellt am ${dateLabel(Date.now())}</div>
    <h2>${signed.length} abgezeichnete ${signed.length === 1 ? 'Woche' : 'Wochen'}</h2>
    ${signed
      .map(
        (r) => `<div class="week">
      <b>${esc(weekLabel(r.week))}</b> · ${esc(r.abteilung || '–')}${r.stunden ? ` · ${esc(String(r.stunden).replace('.', ','))} Std.` : ''}
      ${block('Betriebliche Tätigkeiten', r.betrieb)}${block('Unterweisungen, Schulungen', r.unterweisung)}${block('Berufsschule', r.schule)}
      <div class="stamp">✓ Abgezeichnet von ${esc(r.signedBy)} am ${dateLabel(r.signedTs ?? 0)}</div>
    </div>`,
      )
      .join('')}
    <div class="sig"><div>Datum, Unterschrift Auszubildende/r</div><div>Datum, Unterschrift Ausbilder/in</div></div>`;
  printHtml(docHtml(`Ausbildungsnachweis ${name}`, body)).catch(() => {});
}
