/** Messages between the page and the worker that runs the interpreter. */

export interface Segment {
  /** "out" is DISPLAY output, "in" is a SCAN answer the user typed. */
  kind: "out" | "in";
  text: string;
}

export interface TokenInfo {
  type: string;
  value: string;
}

export interface RunRequest {
  runId: number;
  source: string;
  /** Answers already given to SCAN prompts, in order. */
  inputs: string[];
}

export type RunEvent = { runId: number } & (
  | { type: "tokens"; tokens: TokenInfo[] }
  | { type: "ast"; ast: unknown }
  | { type: "transcript"; segments: Segment[] }
  | { type: "need-input"; prompt: string }
  | { type: "done" }
  | { type: "error"; stage: "Lexer" | "Parser" | "Runtime"; message: string }
);
