export type Difficulty = "Easy" | "Medium" | "Hard";

export type LinkValue = string | Record<string, string> | null | undefined;

export interface Problem {
  id: string;
  title: string;
  difficulty: Difficulty;
  lcLink?: string | null;
  gfgLink?: LinkValue;
  cnLink?: string | null;
}

export interface SubStep {
  subStepNo: number;
  subStepTitle: string;
  problems: Problem[];
}

export interface Step {
  stepNo: number;
  stepTitle: string;
  subSteps: SubStep[];
}

export interface ProblemProgress {
  solved: boolean;
  bookmarked: boolean;
  note: string;
  updatedAt?: string;
}

export type ProgressMap = Record<string, ProblemProgress>;

export interface UserSession {
  id: string;
  name: string;
  email: string;
}
