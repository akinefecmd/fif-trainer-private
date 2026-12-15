export declare function ihkGrade(percent: number): 1 | 2 | 3 | 4 | 5 | 6;
export type Answer = number | number[] | null | undefined;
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
export declare function score(ids: string[], solution: (id: string) => number | number[] | undefined, answers: Record<string, Answer> | undefined): ScoreResult;
export declare function isCorrect(solution: number | number[], answer: Answer): boolean;
export declare function solutionSet(solution: number | number[]): number[];
export declare function chosenSet(answer: Answer): number[] | null;
export declare function shuffleOrder(length: number, seed: number): number[];
export declare function remaining(limitSecs: number, startedAt: number, now: number): number;
