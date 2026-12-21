import { useEffect, useRef, useState, type FormEvent } from "react";
import type { TokenInfo } from "./protocol";
import type { RunState } from "./useRunner";

export function OutputPanel({ state, onSubmitInput }: { state: RunState; onSubmitInput(value: string): void }) {
  const [value, setValue] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [state.transcript, state.status]);

  useEffect(() => {
    if (state.status === "waiting") input.current?.focus();
  }, [state.status]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmitInput(value);
    setValue("");
  };

  if (state.status === "idle") {
    return (
      <div className="empty">
        <p>
          Press <strong>Run</strong> or <kbd>Ctrl</kbd> <kbd>Enter</kbd> to run the program.
        </p>
        <p className="faint">Output from DISPLAY appears here. SCAN asks for input in this panel.</p>
      </div>
    );
  }

  return (
    <div className="terminal" ref={scroller} onClick={() => input.current?.focus()}>
      <pre aria-live="polite">
        {state.transcript.map((segment, i) =>
          segment.kind === "out" ? (
            <span key={i}>{segment.text}</span>
          ) : (
            <span key={i} className="typed">
              {segment.text + "\n"}
            </span>
          )
        )}
      </pre>

      {state.status === "waiting" && (
        <form className="scan" onSubmit={submit}>
          <label htmlFor="scan-input">{state.prompt}</label>
          <div className="scan-row">
            <span aria-hidden="true">&gt;</span>
            <input
              id="scan-input"
              ref={input}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
            <button type="submit">Enter</button>
          </div>
        </form>
      )}

      {state.status === "error" && state.error && (
        <div className="error" role="alert">
          <strong>{state.error.stage} error</strong>
          <span>{state.error.message}</span>
        </div>
      )}
    </div>
  );
}

function showValue(value: string) {
  return value === "\n" ? "↵" : value;
}

export function TokensPanel({ tokens }: { tokens: TokenInfo[] | null }) {
  if (!tokens) return <Unavailable what="Tokens" />;
  return (
    <div className="scroll">
      <table className="tokens">
        <thead>
          <tr>
            <th>#</th>
            <th>Type</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          {tokens.map((token, i) => (
            <tr key={i} className={token.type === "NextLine" ? "dim" : undefined}>
              <td>{i + 1}</td>
              <td>{token.type}</td>
              <td>
                <code>{showValue(token.value)}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function isNode(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function AstNode({ label, value }: { label?: string; value: unknown }) {
  if (!isNode(value)) {
    return (
      <div className="ast-leaf">
        {label && <span className="ast-key">{label}: </span>}
        <code>{JSON.stringify(value)}</code>
      </div>
    );
  }
  const entries = Array.isArray(value)
    ? value.map((v, i) => [String(i), v] as const)
    : Object.entries(value).filter(([key]) => key !== "kind");
  const title = Array.isArray(value) ? `[${value.length}]` : String(value.kind ?? "{}");
  return (
    <details open className="ast-node">
      <summary>
        {label && <span className="ast-key">{label}: </span>}
        <span className={Array.isArray(value) ? "ast-count" : "ast-kind"}>{title}</span>
      </summary>
      {entries.map(([key, child]) => (
        <AstNode key={key} label={key} value={child} />
      ))}
    </details>
  );
}

export function AstPanel({ ast }: { ast: unknown }) {
  if (!ast) return <Unavailable what="The syntax tree" />;
  return (
    <div className="scroll ast">
      <AstNode value={ast} />
    </div>
  );
}

function Unavailable({ what }: { what: string }) {
  return (
    <div className="empty">
      <p className="faint">{what} will show here after a run that gets through this stage.</p>
    </div>
  );
}

const REFERENCE: { title: string; note: string; code: string }[] = [
  {
    title: "Program structure",
    note: "Everything sits between BEGIN CODE and END CODE, one statement per line. Lines starting with # are comments.",
    code: `BEGIN CODE\n# a comment\nINT x = 1\nEND CODE`,
  },
  {
    title: "Variables",
    note: "Four types: INT, FLOAT, CHAR and BOOL. Declarations go at the top, before any other statement. Declare several on one line, with or without a starting value. BOOL values are \"TRUE\" or \"FALSE\" in double quotes.",
    code: `INT x, y, z=5\nFLOAT price = 9.5\nCHAR letter='a'\nBOOL ready="TRUE"\nx = y = 4`,
  },
  {
    title: "Operators",
    note: "Arithmetic: + - * / %. Dividing two INTs gives a whole number. Comparison: > < >= <= == and <> (not equal). Logic: NOT, then AND, then OR. Use parentheses to group.",
    code: `avg = (a + b + c) / 3\nx = -y * 2\nd = (a < b AND NOT c == 200)`,
  },
  {
    title: "DISPLAY",
    note: "Join parts with &. $ starts a new line. Put a special character in square brackets to print it as is.",
    code: `DISPLAY: "Total: " & x & $\nDISPLAY: [#] & [[] & "ok" & []]`,
  },
  {
    title: "SCAN",
    note: "Reads input into declared variables. For several variables, type the values separated by commas. For a BOOL, type TRUE or FALSE.",
    code: `SCAN: n\nSCAN: a, b`,
  },
  {
    title: "IF",
    note: "Each branch is wrapped in BEGIN IF and END IF. ELSE IF and ELSE are optional.",
    code: `IF (score >= 90)\nBEGIN IF\n    DISPLAY: "A"\nEND IF\nELSE IF (score >= 75)\nBEGIN IF\n    DISPLAY: "B"\nEND IF\nELSE\nBEGIN IF\n    DISPLAY: "C"\nEND IF`,
  },
  {
    title: "WHILE",
    note: "Repeats the block while the condition is true.",
    code: `WHILE (i > 1)\nBEGIN WHILE\n    result = result * i\n    i = i - 1\nEND WHILE`,
  },
];

export function ReferencePanel() {
  return (
    <div className="scroll reference">
      {REFERENCE.map((item) => (
        <section key={item.title}>
          <h3>{item.title}</h3>
          <p>{item.note}</p>
          <pre>{item.code}</pre>
        </section>
      ))}
    </div>
  );
}
