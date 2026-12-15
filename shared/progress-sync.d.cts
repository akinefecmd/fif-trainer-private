export interface SyncQStat { r: number; w: number; last: 0 | 1; streak: number; ts: number }
export interface SyncCStat { box: number; due: number; ts?: number }
export interface SyncSession { ts: number; mode: string; n: number; r: number; secs: number; x?: string; f?: string }
export interface SyncState {
  q: Record<string, SyncQStat>;
  c: Record<string, SyncCStat>;
  days: Record<string, number>;
  hist: SyncSession[];
  prefsTs: number;
  resetTs: number;
  goal?: number;
  name?: string;
  remind?: string;
  examDate?: string;
  examTime?: string;
  examOrder?: string;
}
export declare function merge(a: Partial<SyncState> | null | undefined, b: Partial<SyncState> | null | undefined): SyncState;
export declare function sanitize(s: unknown): SyncState;
export declare function syncable(s: Partial<SyncState>): SyncState;
export declare function fingerprint(s: Partial<SyncState>): string;
export declare function changedSince(s: Partial<SyncState>, since: number): SyncState;
export declare const PREF_KEYS: readonly string[];
