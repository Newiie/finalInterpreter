/// <reference lib="webworker" />
import { TokenType } from "../../frontend/lexer.ts";
import { errorMessage, execute, lex, parse } from "../../runtime/run.ts";
import type { RunEvent, RunRequest, Segment } from "./protocol";

const OUTPUT_LIMIT = 200_000;
const FLUSH_MS = 60;

/** Thrown out of the interpreter when SCAN needs an answer we don't have yet. */
class NeedInput {
  constructor(public prompt: string) {}
}

self.onmessage = (event: MessageEvent<RunRequest>) => {
  const { runId, source, inputs } = event.data;
  const send = (message: object) => self.postMessage({ runId, ...message } as RunEvent);

  let stage: "Lexer" | "Parser" | "Runtime" = "Lexer";
  let pending: Segment[] = [];
  let lastFlush = Date.now();
  let written = 0;
  let nextInput = 0;

  const flush = () => {
    if (pending.length) send({ type: "transcript", segments: pending });
    pending = [];
    lastFlush = Date.now();
  };

  try {
    const tokens = lex(source);
    send({
      type: "tokens",
      tokens: tokens.map((t) => ({ type: TokenType[t.type], value: String(t.value) })),
    });

    stage = "Parser";
    const ast = parse(source);
    send({ type: "ast", ast });

    stage = "Runtime";
    execute(ast, {
      write(text) {
        written += text.length;
        if (written > OUTPUT_LIMIT) {
          throw new Error(`Output limit reached (${OUTPUT_LIMIT.toLocaleString()} characters). Program stopped.`);
        }
        // Merge consecutive output so a tight DISPLAY loop stays one segment.
        const last = pending[pending.length - 1];
        if (last?.kind === "out") last.text += text;
        else pending.push({ kind: "out", text });
        if (Date.now() - lastFlush > FLUSH_MS) flush();
      },
      read(prompt) {
        // The program is re-run from the top each time the user answers a SCAN,
        // so earlier answers are replayed from `inputs`.
        if (nextInput >= inputs.length) throw new NeedInput(prompt);
        const answer = inputs[nextInput++];
        pending.push({ kind: "in", text: answer });
        return answer;
      },
    });
    flush();
    send({ type: "done" });
  } catch (err) {
    flush();
    if (err instanceof NeedInput) send({ type: "need-input", prompt: err.prompt });
    else send({ type: "error", stage, message: errorMessage(err).replace(/^Parser Error:\s*/, "") });
  }
};
