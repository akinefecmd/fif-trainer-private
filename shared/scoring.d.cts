export declare function ihkGrade(percent: number): 1 | 2 | 3 | 4 | 5 | 6;
export interface ScoreResult {
  n: number;
  r: number;
  wrong: string[];
  unanswered: string[];
  percent: number;
  grade: number;
  passed: boolean;
  complete: boolean;
}
export declare function score(ids: string[], solution: (id: string) => number | undefined, answers: Record<string, number | null | undefined> | undefined): ScoreResult;
export declare function shuffleOrder(length: number, seed: number): number[];
export declare function remaining(limitSecs: number, startedAt: number, now: number): number;
