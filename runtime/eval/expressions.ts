import { AssignmentExpr, BinaryExpr, Block, Identifier, IfStmt, UnaryExpr, WhileStmt } from "../../frontend/ast.ts";
import Environment from "../environment.ts";
import { evaluate } from "../interpreter.ts";
import { BooleanVal, coerce, MK_NULL, NumberVal, RuntimeVal, typeName } from "../values.ts";

function eval_numeric_binary_expr(
  lhs: NumberVal,
  rhs: NumberVal,
  operator: string,
  decimals: boolean
): RuntimeVal {
  let result: number | boolean;

  switch (operator) {
    case "+":
      result = lhs.value + rhs.value;
      break;
    case "-":
      result = lhs.value - rhs.value;
      break;
    case "*":
      result = lhs.value * rhs.value;
      break;
    case "/":
      if (rhs.value === 0) throw new Error("Math Error: can't divide by 0");
      result = lhs.value / rhs.value;
      // INT / INT is whole-number division: 7 / 2 is 3.
      if (!decimals) result = Math.trunc(result);
      break;
    case "%":
      if (rhs.value === 0) throw new Error("Math Error: can't take the remainder of a division by 0");
      result = lhs.value % rhs.value;
      break;
    case "<>":
      result = lhs.value != rhs.value;
      break;
    case "==":
      result = lhs.value == rhs.value;
      break;
    case ">=":
      result = lhs.value >= rhs.value;
      break;
    case "<=":
      result = lhs.value <= rhs.value;
      break;
    case "<":
      result = lhs.value < rhs.value;
      break;
    case ">":
      result = lhs.value > rhs.value;
      break;
    default:
      throw new Error(`Unsupported operator: ${operator}`);
  }

  if (["<", ">", "<=", ">=", "==", "<>"].includes(operator)) {
    return { value: result, type: "boolean" };
  } else {
    return { value: result, type: decimals ? "float" : "number" };
  }
}

/** Evaluates an IF or WHILE condition, which must be a BOOL. */
function eval_condition(condition: IfStmt["condition"], env: Environment, statement: string): boolean {
  const result = evaluate(condition, env);
  if (result.type !== "boolean") {
    throw new Error(`${statement} condition must be a BOOL value, got ${typeName(result.type)}.`);
  }
  return (result as BooleanVal).value;
}

export function eval_if_stmt(stmt: IfStmt, env: Environment): RuntimeVal {
  if (eval_condition(stmt.condition, env, "IF")) {
    return evaluate(stmt.thenBranch, env);
  } else if (stmt.elseBranch) {
    return evaluate(stmt.elseBranch, env);
  }
  return MK_NULL();
}

export function eval_while_stmt(stmt: WhileStmt, env: Environment): RuntimeVal {
  let result: RuntimeVal = MK_NULL();
  while (eval_condition(stmt.condition, env, "WHILE")) {
    result = evaluate(stmt.body, env);
  }
  return result;
}

export function eval_block(block: Block, env: Environment): RuntimeVal {
  let result: RuntimeVal = MK_NULL();
  for (const stmt of block.body) {
    result = evaluate(stmt, env);
  }
  return result;
}

export function eval_logical_expr(
  lhs: BooleanVal,
  rhs: BooleanVal,
  operator: string,
): RuntimeVal {
  let result : boolean;
  switch (operator) {
    case "AND":
      result = lhs.value && rhs.value;
      break;
    case "OR":
      result =  lhs.value || rhs.value;
      break;
    default:
      throw `Unknown logical operator ${operator}`;
  }

  return { value: result, type: "boolean" };
}

/**
 * Evaulates expressions following the binary operation type.
 */
export function eval_binary_expr(
  binop: BinaryExpr,
  env: Environment,
):  RuntimeVal {
  const lhs = evaluate(binop.left, env);
  const rhs = evaluate(binop.right, env);
  const operator = binop.operator;
  const isNumeric = (val: RuntimeVal) => val.type == "number" || val.type == "float";

  // AND / OR work on two BOOLs
  if (operator == "AND" || operator == "OR") {
    if (lhs.type != "boolean" || rhs.type != "boolean") {
      throw new Error(
        `Operator ${operator} needs BOOL values on both sides, got ${typeName(lhs.type)} and ${typeName(rhs.type)}.`
      );
    }
    return eval_logical_expr(lhs as BooleanVal, rhs as BooleanVal, operator);
  }

  // Arithmetic and comparison of numbers. Mixing INT and FLOAT gives a FLOAT.
  if (isNumeric(lhs) && isNumeric(rhs)) {
    return eval_numeric_binary_expr(
      lhs as NumberVal,
      rhs as NumberVal,
      operator,
      lhs.type === "float" || rhs.type === "float"
    );
  }

  // Two CHARs or two BOOLs can be compared for equality
  if (
    (operator == "==" || operator == "<>") &&
    lhs.type == rhs.type &&
    (lhs.type == "char" || lhs.type == "boolean")
  ) {
    const same = lhs.value === rhs.value;
    return { value: operator == "==" ? same : !same, type: "boolean" };
  }

  throw new Error(
    `Operator ${operator} cannot be applied to ${typeName(lhs.type)} and ${typeName(rhs.type)}.`
  );
}

export function eval_unary_expr(expr: UnaryExpr, env: Environment): RuntimeVal {
  const operand = evaluate(expr.operand, env);

  if (expr.operator === "NOT") {
    if (operand.type !== "boolean") {
      throw new Error(`Operator NOT cannot be applied to ${typeName(operand.type)}.`);
    }
    return {
      value: !operand.value,
      type: "boolean",
    } as BooleanVal;
  }

  if (expr.operator === "-" || expr.operator === "+") {
    if (operand.type !== "number" && operand.type !== "float") {
      throw new Error(`Operator ${expr.operator} cannot be applied to ${typeName(operand.type)}.`);
    }
    return {
      value: expr.operator === "-" ? -operand.value : operand.value,
      type: operand.type,
    };
  }

  throw new Error(`Unsupported unary operator ${expr.operator}`);
}


export function eval_identifier(
  ident: Identifier,
  env: Environment,
): RuntimeVal {
  const val = env.lookupVar(ident.symbol);
  return val;
}


export function eval_assignment(node: AssignmentExpr, env: Environment): RuntimeVal {
    if (node.assignee.kind != "Identifier") {
        throw `Invalid assignment expr ${JSON.stringify(node.assignee)}`
    }

    const varname = (node.assignee as Identifier).symbol
    // Looked up first so assigning to an undeclared variable fails before anything runs.
    const declaredType = env.typeOf(varname)
    const value = evaluate(node.value, env)

    // The variable keeps its declared type; the value is converted to fit or rejected.
    return env.assignVar(varname, coerce(declaredType, value, varname))
}
