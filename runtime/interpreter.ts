import {
  NumberVal,
  RuntimeVal,
  MK_NULL,
  DisplayVal,
  FloatVal,
  CharVal,
  StringVal,
  BooleanVal,
  ValueType,
  formatValue,
  typeName,
} from "./values.ts";
import {
  AssignmentExpr,
  BinaryExpr,
  Display,
  Identifier,
  IntegerLiteral,
  FloatLiteral,
  Program,
  Stmt,
  StringLiteral,
  CharacterLiteral,
  EscapeLiteral,
  VarDeclaration,
  Scan,
  IfStmt,
  Block,
  UnaryExpr,
  WhileStmt,
  BooleanLiteral,
} from "../frontend/ast.ts";
import Environment from "./environment.ts";
import { eval_program, eval_var_declaration } from "./eval/statements.ts";
import {
  eval_assignment,
  eval_binary_expr,
  eval_identifier,
  eval_logical_expr,
  eval_unary_expr,
  eval_if_stmt,
  eval_block,
  eval_while_stmt,
} from "./eval/expressions.ts";
import { getHost } from "./io.ts";

export function evaluate(astNode: Stmt, env: Environment): RuntimeVal {
  // console.log("BINOP ", astNode)
  switch (astNode.kind) {
    case "IntegerLiteral":
      return {
        value: (astNode as IntegerLiteral).value,
        type: "number",
      } as NumberVal;
    case "BooleanLiteral":
      if ((astNode as BooleanLiteral).value == "TRUE") {
        return {
          value: true,
          type: "boolean",
        } as BooleanVal;
      } else {
        return {
          value: false,
          type: "boolean",
        } as BooleanVal;
      }
    case "FloatLiteral":
      return {
        value: (astNode as FloatLiteral).value,
        type: "float",
      } as FloatVal;
    case "CharacterLiteral":
      return {
        value: (astNode as CharacterLiteral).value,
        type: "char",
      } as CharVal;
    case "StringLiteral":
      if ((astNode as BooleanLiteral).value == "TRUE") {
        return {
          value: true,
          type: "boolean",
        } as BooleanVal;
      } else if ((astNode as BooleanLiteral).value == "FALSE") {
        return {
          value: false,
          type: "boolean",
        } as BooleanVal;
      }
      return {
        value: (astNode as StringLiteral).value,
        type: "string",
      } as StringVal;

    case "Identifier":
      return eval_identifier(astNode as Identifier, env);
    case "AssignmentExpr":
      return eval_assignment(astNode as AssignmentExpr, env);
    case "UnaryExpr":
      return eval_unary_expr(astNode as UnaryExpr, env);
    case "BinaryExpr":
      // console.log("CHECK 1")
      return eval_binary_expr(astNode as BinaryExpr, env);
    case "IfStmt":
      return eval_if_stmt(astNode as IfStmt, env);
    case "WhileStmt":
      return eval_while_stmt(astNode as WhileStmt, env);
    case "Block":
      return eval_block(astNode as Block, env);
    case "Program":
      return eval_program(astNode as Program, env);
    case "VarDeclaration":
      return eval_var_declaration(astNode as VarDeclaration, env);
    case "Display":
      return eval_display(astNode as Display, env);
    case "Scan":
      return eval_scan(astNode as Scan, env);
    default:
      throw new Error(
        `This AST Node has not yet been setup for interpretation: ${(astNode as Stmt)?.kind}`
      );
  }
}

function eval_display(Node: Display, env: Environment): RuntimeVal {
  let outputString = "";
  for (const item of Node.value) {
    switch (item.kind) {
      case "NewLine":
        outputString += "\n";
        break;
      case "EscapeLiteral":
        outputString += (item as EscapeLiteral).value;
        break;
      case "StringLiteral":
        // Text in double quotes is printed exactly as written.
        outputString += (item as StringLiteral).value;
        break;
      default:
        // Anything else is a value: a variable, a number, a CHAR or an expression.
        outputString += formatValue(evaluate(item, env));
    }
  }
  getHost().write(outputString); // Output the constructed string
  return { type: "display", value: "success" } as DisplayVal;
}

/** Turns one typed-in SCAN value into a value of the variable's declared type. */
function parse_scan_input(text: string, type: ValueType): RuntimeVal {
  switch (type) {
    case "number":
      if (/^[+-]?\d+$/.test(text)) return { value: parseInt(text), type: "number" } as NumberVal;
      break;
    case "float":
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(text)) return { value: parseFloat(text), type: "float" } as FloatVal;
      break;
    case "char":
      if (text.length === 1) return { value: text, type: "char" } as CharVal;
      break;
    case "boolean":
      // TRUE and FALSE are accepted with or without double quotes
      if (text === "TRUE" || text === '"TRUE"') return { value: true, type: "boolean" } as BooleanVal;
      if (text === "FALSE" || text === '"FALSE"') return { value: false, type: "boolean" } as BooleanVal;
      break;
  }
  throw new Error(`Invalid input. '${text}' is not a valid ${typeName(type)} value.`);
}

function eval_scan(node: Scan, env: Environment): RuntimeVal {
  // Checked before asking, so an undeclared variable fails without prompting.
  const types = node.variables.map((variable) => env.typeOf(variable.symbol));

  const input = getHost().read(
    `Enter values for ${node.variables.map((v) => v.symbol).join(", ")}:`
  )
    ?.split(",")
    .map((val) => val.trim());

  if (!input || input.length !== node.variables.length) {
    throw new Error(
      "Input count does not match the number of variables in SCAN statement."
    );
  }

  node.variables.forEach((variable, index) => {
    env.assignVar(variable.symbol, parse_scan_input(input[index], types[index]));
  });
  return { type: "null", value: null } as RuntimeVal;
}
