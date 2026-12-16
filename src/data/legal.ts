/**
 * Angaben für Impressum und Datenschutzerklärung.
 *
 * ACHTUNG: Vor einer öffentlichen Veröffentlichung (App Store, Google Play, öffentliche Web-Adresse)
 * müssen alle Felder mit „BITTE_EINTRAGEN“ ausgefüllt und der Text rechtlich geprüft werden.
 * Die App zeigt einen deutlichen Hinweis, solange Angaben fehlen. Siehe docs/RELEASE_CHECKLIST.md.
 */
export const LEGAL = {
  /** Verantwortliche Person (Name, Anschrift) – bei privaten Projekten die Person, die die App betreibt */
  verantwortlich: 'BITTE_EINTRAGEN: Vor- und Nachname',
  anschrift: 'BITTE_EINTRAGEN: Straße Hausnummer, PLZ Ort',
  email: 'BITTE_EINTRAGEN: Kontakt-E-Mail',
  /** Wo der Server läuft (z. B. „Render, Region Frankfurt (EU)“) */
  hosting: 'BITTE_EINTRAGEN: Anbieter und Region des Servers',
  /** Dauerhafte Datenbank, falls genutzt (z. B. „Turso, Region …“) – sonst leer lassen */
  datenbank: 'BITTE_EINTRAGEN oder leer lassen',
  /** KI-Anbieter des Lerncoachs (Google Gemini und/oder Anthropic Claude) – leer, wenn der Coach aus ist */
  kiAnbieter: 'BITTE_EINTRAGEN: z. B. Google (Gemini API) – oder leer lassen',
  stand: 'Dezember 2026',
};

export const legalIncomplete = () => Object.values(LEGAL).some((v) => String(v).startsWith('BITTE_EINTRAGEN'));
