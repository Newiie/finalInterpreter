import { useCallback, useEffect, useRef, useState } from "react";
import type { RunEvent, RunRequest, Segment, TokenInfo } from "./protocol";

const TIME_LIMIT_MS = 5000;

export type Status = "idle" | "running" | "waiting" | "done" | "error" | "stopped";

export interface RunState {
  status: Status;
  transcript: Segment[];
  tokens: TokenInfo[] | null;
  ast: unknown;
  /** Text of the SCAN prompt while status is "waiting". */
  prompt: string;
  error: { stage: string; message: string } | null;
  elapsedMs: number | null;
}

/** Append new segments, joining output that continues the previous segment. */
function appendSegments(current: Segment[], added: Segment[]): Segment[] {
  const last = current[current.length - 1];
  if (last?.kind === "out" && added[0]?.kind === "out") {
    return [...current.slice(0, -1), { kind: "out", text: last.text + added[0].text }, ...added.slice(1)];
  }
  return current.concat(added);
}

const initial: RunState = {
  status: "idle",
  transcript: [],
  tokens: null,
  ast: null,
  prompt: "",
  error: null,
  elapsedMs: null,
};

/**
 * Runs CODE programs in a Web Worker so an infinite loop can't freeze the page.
 * SCAN is handled by replay: when the program asks for input the run ends, and
 * once the user answers, the program is run again with all answers so far.
 */
export function useRunner() {
  const [state, setState] = useState<RunState>(initial);
  const worker = useRef<Worker | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const session = useRef({ runId: 0, source: "", inputs: [] as string[], startedAt: 0 });
  const incoming = useRef<Segment[]>([]);

  const killWorker = useCallback(() => {
    window.clearTimeout(timer.current);
    worker.current?.terminate();
    worker.current = null;
  }, []);

  useEffect(() => killWorker, [killWorker]);

  const handle = useCallback((event: RunEvent) => {
    if (event.runId !== session.current.runId) return;
    switch (event.type) {
      case "tokens":
        setState((s) => ({ ...s, tokens: event.tokens }));
        break;
      case "ast":
        setState((s) => ({ ...s, ast: event.ast }));
        break;
      case "transcript":
        incoming.current = appendSegments(incoming.current, event.segments);
        setState((s) => ({ ...s, transcript: incoming.current }));
        break;
      case "need-input":
        window.clearTimeout(timer.current);
        setState((s) => ({ ...s, status: "waiting", prompt: event.prompt, transcript: incoming.current }));
        break;
      case "done":
        window.clearTimeout(timer.current);
        setState((s) => ({
          ...s,
          status: "done",
          transcript: incoming.current,
          elapsedMs: Math.round(performance.now() - session.current.startedAt),
        }));
        break;
      case "error":
        window.clearTimeout(timer.current);
        setState((s) => ({
          ...s,
          status: "error",
          transcript: incoming.current,
          error: { stage: event.stage, message: event.message },
        }));
        break;
    }
  }, []);

  const post = useCallback(() => {
    if (!worker.current) {
      worker.current = new Worker(new URL("./runner.worker.ts", import.meta.url), { type: "module" });
      worker.current.onmessage = (e: MessageEvent<RunEvent>) => handle(e.data);
      worker.current.onerror = (e) => {
        killWorker();
        setState((s) => ({
          ...s,
          status: "error",
          error: { stage: "Runtime", message: e.message || "The interpreter crashed." },
        }));
      };
    }
    const s = session.current;
    s.runId += 1;
    s.startedAt = performance.now();
    incoming.current = [];
    const request: RunRequest = { runId: s.runId, source: s.source, inputs: s.inputs };
    worker.current.postMessage(request);

    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      killWorker();
      session.current.runId += 1;
      setState((prev) => ({
        ...prev,
        status: "error",
        error: {
          stage: "Runtime",
          message: `Stopped after ${TIME_LIMIT_MS / 1000} seconds. The program may contain an infinite loop.`,
        },
      }));
    }, TIME_LIMIT_MS);
  }, [handle, killWorker]);

  const run = useCallback(
    (source: string) => {
      session.current.source = source;
      session.current.inputs = [];
      setState({ ...initial, status: "running" });
      post();
    },
    [post]
  );

  const submitInput = useCallback(
    (value: string) => {
      session.current.inputs = [...session.current.inputs, value];
      // Keep the current transcript on screen; the replay overwrites it.
      setState((s) => ({ ...s, status: "running", prompt: "" }));
      post();
    },
    [post]
  );

  const stop = useCallback(() => {
    killWorker();
    session.current.runId += 1;
    setState((s) => ({ ...s, status: "stopped", prompt: "" }));
  }, [killWorker]);

  return { state, run, submitInput, stop };
}
