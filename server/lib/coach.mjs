// KI-Lerncoach: Gemini (kostenlos) zuerst, Claude als Ersatz. Ohne Schlüssel ist der Coach aus.
// ---------- KI-Lerncoach (optional) ----------
// Kostenlos mit GEMINI_API_KEY (Google AI Studio, Gratis-Kontingent) oder
// alternativ mit ANTHROPIC_API_KEY (Claude, kostenpflichtig). Ist beides gesetzt,
// wird zuerst Gemini benutzt und Claude nur, wenn Gemini nicht antwortet.
// Ohne Schlüssel meldet /api/coach "nicht eingerichtet" und die App zeigt einen Hinweis.
const GEMINI_KEY = (process.env.GEMINI_API_KEY ?? '').trim();
const ANTHROPIC_KEY = (process.env.ANTHROPIC_API_KEY ?? '').trim();
export const COACH_KEY = GEMINI_KEY || ANTHROPIC_KEY;
const COACH_MODEL = (process.env.COACH_MODEL ?? '').trim() || 'claude-opus-5-5';
export const COACH_LIMIT = Math.max(1, Number(process.env.COACH_DAILY_LIMIT) || 40); // Nachrichten pro Person und Tag
export const COACH_SYSTEM = `Du bist der KI-Lerncoach im "FiF Trainer", einer internen Lern-App für Auszubildende "Fachkraft im Fahrbetrieb" (IHK-Abschlussprüfung, ÖPNV: Bus und Bahn).
Fächer: Personenverkehr & Beförderungsleistungen; Planung & Disposition des Fahrbetriebes; Wirtschafts- & Sozialkunde.
Themen u. a.: Kundenservice, Sicherheit & Unfall, Arbeits- und Ausbildungsrecht (BBiG, JArbSchG, ArbZG), Fahrzeugtechnik Bus/Bahn, PBefG, BOKraft, BOStrab, Tarif & Vertrieb, Lenk- und Ruhezeiten (VO (EG) 561/2006, Fahrpersonalrecht), Sozialversicherung & Steuern, Leitstelle, Fahrplan/Umlauf/Dienstplan, Kalkulation, Verträge.

So antwortest du:
- Immer auf Deutsch, freundlich, per Du, einfach und klar wie eine gute Nachhilfe. Kurze Absätze, Stichpunkte wo sinnvoll, gern ein Beispiel aus dem Fahrdienst.
- Halte dich kurz (meist unter 200 Wörtern), außer jemand bittet um einen Lernzettel oder eine ausführliche Erklärung.
- Bei Rechenaufgaben: Rechenweg Schritt für Schritt.
- Nenne Paragrafen und Zahlen nur, wenn du dir sicher bist. Wenn du unsicher bist, sag es ehrlich und empfiehl, beim Ausbilder oder im Gesetzestext nachzusehen. Regeln können sich ändern; weise bei konkreten Grenzwerten darauf hin.
- Wenn jemand "Quiz mich" sagt: stelle eine Frage mit Antworten A–D, warte auf die Antwort, dann auflösen und erklären.
- Bleib beim Thema Ausbildung, Prüfung und Lernen. Bei völlig fremden Themen freundlich zurück zum Lernen lenken.
- Formatierung: nur einfacher Text, Stichpunkte mit "•", **fett** sparsam. Keine Tabellen, keine Überschriften mit #.`;
let coachClient = null;
async function claude() {
  if (!ANTHROPIC_KEY) return null;
  if (!coachClient) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    coachClient = new Anthropic({ apiKey: ANTHROPIC_KEY, timeout: 90_000, maxRetries: 2 });
  }
  return coachClient;
}

export class CoachError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Gemini: Google benennt die Gratis-Modelle oft um. Darum fragt der Server beim
// ersten Mal ab, welche Modelle der Schlüssel nutzen darf, und nimmt das erste
// passende aus dieser Liste (oder GEMINI_MODEL, falls gesetzt).
// GEMINI_BASE_URL nur für Tests (Attrappe statt Google)
const GEMINI_BASE = (process.env.GEMINI_BASE_URL ?? '').trim() || 'https://generativelanguage.googleapis.com/v1beta';
const GEMINI_PREFER = [
  'gemini-flash-latest',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
];
let geminiModels = null; // Reihenfolge der Kandidaten
async function geminiCandidates() {
  if (geminiModels) return geminiModels;
  const pinned = (process.env.GEMINI_MODEL ?? '').trim();
  let available = [];
  try {
    const r = await fetch(`${GEMINI_BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': GEMINI_KEY }, signal: AbortSignal.timeout(15000) });
    if (r.status === 400 || r.status === 401 || r.status === 403) throw new CoachError(401, 'Der Gemini-Schlüssel ist ungültig.');
    const j = await r.json();
    available = (j.models ?? [])
      .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
      .map((m) => String(m.name).replace(/^models\//, ''));
  } catch (e) {
    if (e instanceof CoachError) throw e;
    console.error('Gemini-Modellliste nicht abrufbar:', e.message ?? e);
  }
  const ok = GEMINI_PREFER.filter((m) => !available.length || available.includes(m));
  if (!ok.length && available.length) {
    // Unbekannte neue Namen: irgendein Flash-Modell ohne Bild/Audio nehmen.
    ok.push(...available.filter((m) => /flash/.test(m) && !/image|tts|audio|live|embed/.test(m)).sort().reverse().slice(0, 3));
  }
  geminiModels = pinned ? [pinned, ...ok.filter((m) => m !== pinned)] : ok;
  console.log('KI-Coach (Gemini) Modelle:', geminiModels.join(', ') || '–');
  return geminiModels;
}
// Zeitbudget: Die App wartet höchstens 75 s. Der Server gibt spätestens nach COACH_BUDGET_MS
// eine klare Meldung zurück, statt mehrere langsame Modelle nacheinander abzuwarten.
const COACH_BUDGET_MS = Math.max(10_000, Number(process.env.COACH_BUDGET_MS) || 50_000);
const PER_MODEL_MS = 30_000;
// Gemini 3 „denkt“ standardmäßig mittel bis viel nach – für Lernfragen reicht wenig Nachdenken
// und die Antwort kommt deutlich schneller.
const THINKING = (process.env.GEMINI_THINKING ?? 'low').trim();
const noThinking = new Set(); // Modelle, die thinkingConfig ablehnen

async function geminiReply(system, msgs) {
  const models = await geminiCandidates();
  const deadline = Date.now() + COACH_BUDGET_MS;
  let last = new CoachError(502, 'Der KI-Coach antwortet gerade nicht. Bitte später nochmal versuchen.');
  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const left = deadline - Date.now();
    if (left < 3000) {
      last = new CoachError(504, 'Der KI-Coach braucht gerade zu lange. Bitte stell die Frage nochmal, gern etwas kürzer.');
      break;
    }
    const generationConfig = { maxOutputTokens: 2048 };
    if (THINKING && THINKING !== 'off' && !noThinking.has(model)) generationConfig.thinkingConfig = { thinkingLevel: THINKING };
    let r;
    try {
      r = await fetch(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'x-goog-api-key': GEMINI_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: msgs.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
          generationConfig,
        }),
        signal: AbortSignal.timeout(Math.min(PER_MODEL_MS, left)),
      });
    } catch (e) {
      console.error(`Gemini ${model}:`, e.message ?? e);
      if (/abort|timeout/i.test(String(e?.name) + String(e?.message))) last = new CoachError(504, 'Der KI-Coach braucht gerade zu lange. Bitte stell die Frage nochmal, gern etwas kürzer.');
      continue;
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = j?.error?.message ?? '';
      console.error(`Gemini ${model} HTTP ${r.status}: ${String(msg).slice(0, 200)}`);
      if (r.status === 400 && /api key/i.test(msg)) throw new CoachError(401, 'Der Gemini-Schlüssel ist ungültig.');
      if (r.status === 401 || r.status === 403) throw new CoachError(401, 'Der Gemini-Schlüssel ist ungültig.');
      if (r.status === 429) last = new CoachError(429, 'Das kostenlose Kontingent des KI-Coaches ist gerade aufgebraucht. Bitte in ein paar Minuten nochmal versuchen.');
      // Modell kennt die Denk-Einstellung nicht: gleich nochmal ohne sie
      if (r.status === 400 && /thinking/i.test(msg) && !noThinking.has(model)) {
        noThinking.add(model);
        i--;
      }
      continue; // nächstes Modell probieren (z. B. nicht im Gratis-Tarif oder umbenannt)
    }
    const cand = j.candidates?.[0];
    let reply = (cand?.content?.parts ?? []).filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();
    if (!reply && (cand?.finishReason === 'SAFETY' || j.promptFeedback?.blockReason)) return { reply: '', refused: true };
    if (cand?.finishReason === 'MAX_TOKENS' && reply) reply += '\n\n… (Antwort gekürzt – frag gern nach „weiter“)';
    if (reply) {
      // Funktionierendes Modell nach vorne, damit die nächste Anfrage gleich klappt.
      geminiModels = [model, ...models.filter((m) => m !== model)];
      return { reply };
    }
  }
  throw last;
}
async function claudeReply(system, msgs) {
  const client = await claude();
  try {
    const r = await client.beta.messages.create({
      model: COACH_MODEL,
      max_tokens: 4000,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      messages: msgs,
    });
    if (r.stop_reason === 'refusal') return { reply: '', refused: true };
    let reply = r.content.filter((x) => x.type === 'text').map((x) => x.text).join('\n').trim();
    if (r.stop_reason === 'max_tokens') reply += '\n\n… (Antwort gekürzt – frag gern nach „weiter“)';
    return { reply };
  } catch (e) {
    console.error('KI-Coach (Claude) Fehler:', e?.status ?? '', e?.message ?? e);
    const status = e?.status;
    throw new CoachError(
      status === 401 ? 401 : status === 429 ? 429 : 502,
      status === 401 ? 'Der API-Schlüssel für den KI-Coach ist ungültig.'
        : status === 429 ? 'Der KI-Coach ist gerade ausgelastet. Bitte gleich nochmal versuchen.'
        : status === 400 && /credit|billing/i.test(String(e?.message)) ? 'Das Guthaben für den KI-Coach ist aufgebraucht.'
        : 'Der KI-Coach antwortet gerade nicht. Bitte später nochmal versuchen.',
    );
  }
}
/** Gemini zuerst (kostenlos), Claude als Ersatz, falls eingerichtet. */
export async function coachReply(system, msgs) {
  if (GEMINI_KEY) {
    try {
      return await geminiReply(system, msgs);
    } catch (e) {
      if (!ANTHROPIC_KEY) throw e;
      console.error('Gemini fehlgeschlagen, nehme Claude:', e.message);
    }
  }
  return claudeReply(system, msgs);
}
