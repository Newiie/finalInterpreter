import { Program, VarDeclaration } from "../../frontend/ast.ts";
import Environment from "../environment.ts";
import { evaluate } from "../interpreter.ts";
import { coerce, MK_NULL, RuntimeVal, ValueType } from "../values.ts";

/** Maps the parser's declaration type names to runtime value types. */
const DECLARED_TYPES: Record<string, ValueType> = {
  IntegerLiteral: "number",
  FloatLiteral: "float",
  CharacterLiteral: "char",
  BooleanLiteral: "boolean",
};

export function eval_program(program: Program, env: Environment): RuntimeVal {
  let lastEvaluated: RuntimeVal = MK_NULL();
  for (const statement of program.body) {
    lastEvaluated = evaluate(statement, env);
  }
  return lastEvaluated;
}

export function eval_var_declaration(
  declaration: VarDeclaration,
  env: Environment,
): RuntimeVal {
  const type = DECLARED_TYPES[declaration.dataType];
  const value = declaration.value
    ? evaluate(declaration.value, env)
    : MK_NULL();

  // The starting value must fit the declared type: INT x = 'a' is an error.
  return env.declareVar(
    declaration.identifier,
    type ? coerce(type, value, declaration.identifier) : value,
    type,
  );
}
