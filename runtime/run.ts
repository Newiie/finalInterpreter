import { Program } from "../frontend/ast.ts";
import { Token, TokenType, tokenize } from "../frontend/lexer.ts";
import Parser from "../frontend/parser.ts";
import Environment from "./environment.ts";
import { evaluate } from "./interpreter.ts";
import { Host, setHost } from "./io.ts";
import { MK_BOOL, MK_NULL } from "./values.ts";

export const STRUCTURE_ERROR =
  "All codes must be placed inside BEGIN CODE and END CODE, and there should be exactly one BEGIN and one END!";

export function lex(source: string): Token[] {
  const tokens = tokenize(source) as Token[];
  const eofCount = tokens.filter((t) => t.type === TokenType.EOF).length;
  const beginCount = tokens.filter((t) => t.type === TokenType.BEGIN).length;
  if (eofCount != 1 || beginCount != 1) {
    throw new Error(STRUCTURE_ERROR);
  }
  return tokens;
}

export function parse(source: string): Program {
  const ast = new Parser().produceAST(source);
  ast.body = ast.body.filter((element) => element !== undefined);
  return ast;
}

export function execute(ast: Program, host?: Host): Environment {
  const env = new Environment();
  env.declareVar("null", MK_NULL());
  env.declareVar("true", MK_BOOL(true));
  env.declareVar("false", MK_BOOL(false));

  setHost(host ?? null);
  try {
    evaluate(ast, env);
  } finally {
    setHost(null);
  }
  return env;
}

/** Lex, parse and run a CODE program. Throws on any error. */
export function run(source: string, host?: Host): Environment {
  lex(source);
  return execute(parse(source), host);
}

/** Errors in this codebase are thrown both as Error objects and as plain strings. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
