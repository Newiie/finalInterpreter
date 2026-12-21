/**
 * Where the interpreter sends DISPLAY output and reads SCAN input.
 * The CLI uses the terminal (the default below); the web playground swaps in its own host.
 */
export interface Host {
  write(text: string): void;
  read(promptText: string): string | null | undefined;
}

const terminalHost: Host = {
  write: (text) => (globalThis as any).process.stdout.write(text),
  read: (promptText) => (globalThis as any).prompt(promptText),
};

let current: Host = terminalHost;

export function getHost(): Host {
  return current;
}

export function setHost(host: Host | null) {
  current = host ?? terminalHost;
}
