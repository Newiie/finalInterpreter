import { useCallback, useRef, useState } from "react";
import Editor from "./Editor";
import { EXAMPLES } from "./examples";
import { AstPanel, OutputPanel, ReferencePanel, TokensPanel } from "./panels";
import { useRunner, type RunState } from "./useRunner";

const STORAGE_KEY = "code-playground:source";
const TABS = ["Output", "Tokens", "AST", "Reference"] as const;
type Tab = (typeof TABS)[number];

function loadSource() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? EXAMPLES[0].source;
  } catch {
    return EXAMPLES[0].source;
  }
}

function statusText(state: RunState) {
  switch (state.status) {
    case "idle":
      return "Ready";
    case "running":
      return "Running…";
    case "waiting":
      return "Waiting for input";
    case "done":
      return `Finished in ${state.elapsedMs} ms`;
    case "error":
      return `${state.error?.stage ?? "Runtime"} error`;
    case "stopped":
      return "Stopped";
  }
}

export default function App() {
  const [doc, setDoc] = useState(() => ({ version: 0, source: loadSource() }));
  const source = useRef(doc.source);
  const [tab, setTab] = useState<Tab>("Output");
  const { state, run, submitInput, stop } = useRunner();

  const handleChange = useCallback((value: string) => {
    source.current = value;
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Storage can be unavailable (private mode); the editor still works.
    }
  }, []);

  const handleRun = useCallback(() => {
    setTab("Output");
    run(source.current);
  }, [run]);

  const loadExample = (id: string) => {
    const example = EXAMPLES.find((e) => e.id === id);
    if (!example) return;
    handleChange(example.source);
    setDoc((d) => ({ version: d.version + 1, source: example.source }));
  };

  const busy = state.status === "running" || state.status === "waiting";

  return (
    <div className="app">
      <header className="topbar">
        <h1>
          <span className="mark">CODE</span> Playground
        </h1>
        <div className="actions">
          <select
            aria-label="Load an example program"
            value=""
            onChange={(e) => loadExample(e.target.value)}
          >
            <option value="" disabled>
              Examples
            </option>
            {EXAMPLES.map((example) => (
              <option key={example.id} value={example.id}>
                {example.name}
              </option>
            ))}
          </select>
          {busy && (
            <button className="button" onClick={stop}>
              Stop
            </button>
          )}
          <button className="button primary" onClick={handleRun} title="Run (Ctrl+Enter)">
            <span aria-hidden="true">▶</span> Run
          </button>
        </div>
      </header>

      <main className="workspace">
        <section className="pane" aria-label="Editor">
          <div className="pane-head">
            <span className="file">program.code</span>
          </div>
          <Editor key={doc.version} initialValue={doc.source} onChange={handleChange} onRun={handleRun} />
        </section>

        <section className="pane" aria-label="Results">
          <div className="pane-head">
            <div className="tabs" role="tablist">
              {TABS.map((name) => (
                <button
                  key={name}
                  role="tab"
                  aria-selected={tab === name}
                  className={tab === name ? "tab active" : "tab"}
                  onClick={() => setTab(name)}
                >
                  {name}
                </button>
              ))}
            </div>
            <span className={`status is-${state.status}`}>
              <span className="dot" aria-hidden="true" />
              {statusText(state)}
            </span>
          </div>
          <div className="pane-body" role="tabpanel">
            {tab === "Output" && <OutputPanel state={state} onSubmitInput={submitInput} />}
            {tab === "Tokens" && <TokensPanel tokens={state.tokens} />}
            {tab === "AST" && <AstPanel ast={state.ast} />}
            {tab === "Reference" && <ReferencePanel />}
          </div>
        </section>
      </main>
    </div>
  );
}
