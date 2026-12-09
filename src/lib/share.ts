import * as Print from 'expo-print';
import { Platform, Share } from 'react-native';

/** Text-Datei (z. B. CSV oder JSON) speichern: im Browser als Download, am Handy über „Teilen“. */
export async function saveText(filename: string, content: string, mime = 'text/plain'): Promise<void> {
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return;
  }
  await Share.share({ title: filename, message: content });
}

/** HTML drucken bzw. als PDF speichern (Druckdialog → „Als PDF sichern“). */
export async function printHtml(html: string): Promise<void> {
  if (Platform.OS === 'web') {
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f);
    const doc = f.contentWindow?.document;
    if (!doc) return;
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      f.contentWindow?.focus();
      f.contentWindow?.print();
      setTimeout(() => f.remove(), 1000);
    }, 300);
    return;
  }
  await Print.printAsync({ html });
}

export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}

/** Gemeinsames Druck-Layout (A4) für Zertifikate und Berichtsheft. */
export function docHtml(title: string, body: string): string {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
  @page { size: A4; margin: 18mm; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #10201C; font-size: 11pt; }
  h1 { font-size: 22pt; margin: 0 0 4px; color: #0B5E4F; }
  h2 { font-size: 13pt; margin: 18px 0 6px; color: #0B5E4F; }
  .muted { color: #5B6B66; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { text-align: left; border-bottom: 1px solid #DCE5E1; padding: 6px 4px; vertical-align: top; }
  th { font-size: 9pt; text-transform: uppercase; letter-spacing: .5px; color: #5B6B66; }
  .box { border: 2px solid #0B5E4F; border-radius: 14px; padding: 26px 30px; }
  .big { font-size: 40pt; font-weight: 800; color: #0B5E4F; }
  .sig { display: flex; gap: 40px; margin-top: 50px; }
  .sig div { flex: 1; border-top: 1px solid #10201C; padding-top: 4px; font-size: 9pt; color: #5B6B66; }
  .week { page-break-inside: avoid; border: 1px solid #DCE5E1; border-radius: 10px; padding: 10px 14px; margin-bottom: 12px; }
  .pre { white-space: pre-wrap; }
  .stamp { color: #13896F; font-weight: 700; }
  </style></head><body>${body}</body></html>`;
}
