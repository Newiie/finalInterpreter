import {
  AssignmentExpr,
  BinaryExpr,
  Block,
  BooleanLiteral,
  CharacterLiteral,
  Display,
  EscapeLiteral,
  Expr,
  FloatLiteral,
  Identifier,
  IfStmt,
  IntegerLiteral,
  NewLine,
  Program,
  Scan,
  Stmt,
  StringLiteral,
  UnaryExpr,
  VarDeclaration,
  WhileStmt,
} from "./ast.ts";
import { Token, tokenize, TokenType } from "./lexer.ts";

/** How a token is named in error messages. */
function describeToken(token?: Token): string {
  if (!token) return "the end of the program";
  switch (token.type) {
    case TokenType.NextLine:
      return "the end of the line";
    case TokenType.EOF:
      return "END";
    case TokenType.Comment:
      return "a comment";
    default:
      return `'${token.value}'`;
  }
}

/*
 * Operator precedence, lowest first:
 *   =   OR   AND   NOT   < > <= >= == <>   + -   * / %   unary + -   ( )
 */
export default class Parser {
  private tokens: Token[] = [];
  /** Set once a non-declaration statement is seen; declarations must come before that. */
  private seenStatement = false;

  private not_eof(): boolean {
    return this.at().type != TokenType.EOF;
  }

  private at(): Token {
    // Running out of tokens is treated as the end of the program.
    return this.tokens[0] ?? { value: "", type: TokenType.EOF, dataType: "" };
  }

  private eat() {
    const prev = this.tokens.shift() as Token;
    return prev;
  }

  private expect(type: TokenType, err: any) {
    const prev = this.tokens.shift() as Token;
    if (!prev || prev.type != type) {
      throw new Error(`Parser Error: ${err} Found ${describeToken(prev)}.`);
    }
    return prev;
  }

  private is_operator(...operators: string[]): boolean {
    return this.at().type == TokenType.BinaryOperator && operators.includes(this.at().value);
  }

  private at_line_end(): boolean {
    const type = this.at().type;
    return type == TokenType.NextLine || type == TokenType.EOF || type == TokenType.Comment;
  }

  /** Skips blank lines and comment lines. */
  private skip_blank() {
    while (this.tokens.length > 0 && (this.at().type == TokenType.NextLine || this.at().type == TokenType.Comment)) {
      this.eat();
    }
  }

  /** A statement ends at the end of its line. A trailing comment is allowed. */
  private end_of_statement() {
    if (this.at().type == TokenType.Comment) this.eat();
    if (this.at().type == TokenType.NextLine) {
      this.eat();
      return;
    }
    if (this.at().type == TokenType.EOF) return;
    throw new Error(`Parser Error: Expected end of line but found ${describeToken(this.at())}.`);
  }

  public produceAST(sourceCode: string): Program {
    this.tokens = tokenize(sourceCode);
    this.seenStatement = false;
    const program: Program = {
      kind: "Program",
      body: [],
    };

    this.skip_blank();
    this.expect(TokenType.BEGIN, "The program must start with BEGIN CODE.");
    this.expect(TokenType.CODE, "The program must start with BEGIN CODE.");
    this.end_of_statement();

    while (this.not_eof()) {
      const stmt = this.parse_stmt();
      if (Array.isArray(stmt)) {
        program.body.push(...stmt); // spread the array into the body
      } else if (stmt) {
        program.body.push(stmt);
      }
    }

    this.expect(TokenType.EOF, "The program must end with END CODE.");
    this.expect(TokenType.CODE, "The program must end with END CODE.");
    this.skip_blank();
    if (this.tokens.length > 0) {
      throw new Error(`Parser Error: Nothing is allowed after END CODE, but found ${describeToken(this.at())}.`);
    }

    return program;
  }

  private parse_stmt(): any {
    switch (this.at().type) {
      case TokenType.NextLine:
      case TokenType.Comment:
        this.eat();
        return;
      case TokenType.IntegerType:
      case TokenType.CharacterType:
      case TokenType.FloatType:
      case TokenType.BoolType:
        if (this.seenStatement) {
          throw new Error(
            "Parser Error: Variable declarations must come right after BEGIN CODE, before any other statement."
          );
        }
        return this.parse_var_declaration(); // returns an array of declarations
    }

    this.seenStatement = true;
    switch (this.at().type) {
      case TokenType.IF:
        return this.parse_if_stmt();
      case TokenType.WHILE:
        return this.parse_while_stmt();
      case TokenType.DISPLAY:
        return this.parse_display();
      case TokenType.SCAN:
        return this.parse_scan();
      default: {
        const expr = this.parse_expr();
        this.end_of_statement();
        return expr;
      }
    }
  }

  private parse_expr(): Expr {
    return this.parse_assignment_expr();
  }

  private parse_assignment_expr(): Expr {
    const left = this.parse_or_expr();
    if (this.at().type == TokenType.Equals) {
      this.eat();
      const value = this.parse_assignment_expr();
      return { value, assignee: left, kind: "AssignmentExpr" } as AssignmentExpr;
    }

    return left;
  }

  private parse_or_expr(): Expr {
    let left = this.parse_and_expr();

    while (this.at().type === TokenType.Or) {
      const operator = this.eat().value;
      const right = this.parse_and_expr();
      left = { kind: "BinaryExpr", operator, left, right } as BinaryExpr;
    }

    return left;
  }

  private parse_and_expr(): Expr {
    let left = this.parse_not_expr();

    while (this.at().type === TokenType.And) {
      const operator = this.eat().value;
      const right = this.parse_not_expr();
      left = { kind: "BinaryExpr", operator, left, right } as BinaryExpr;
    }

    return left;
  }

  private parse_not_expr(): Expr {
    if (this.at().type === TokenType.Not) {
      this.eat(); // eat the NOT token
      const operand = this.parse_not_expr();
      return { kind: "UnaryExpr", operator: "NOT", operand } as UnaryExpr;
    }
    return this.parse_comparison();
  }

  private parse_comparison(): Expr {
    let left = this.parse_additive_expr();

    while (this.is_operator("<", ">", "<=", ">=", "==", "<>")) {
      const operator = this.eat().value;
      const right = this.parse_additive_expr();
      left = { kind: "BinaryExpr", left, right, operator } as BinaryExpr;
    }
    return left;
  }

  private parse_additive_expr(): Expr {
    let left = this.parse_multiplicitave_expr();

    while (this.is_operator("+", "-")) {
      const operator = this.eat().value;
      const right = this.parse_multiplicitave_expr();
      left = {
        kind: "BinaryExpr",
        left,
        right,
        operator,
      } as BinaryExpr;
    }

    return left;
  }

  private parse_multiplicitave_expr(): Expr {
    let left = this.parse_unary_expr();

    while (this.is_operator("/", "*", "%")) {
      const operator = this.eat().value;
      const right = this.parse_unary_expr();
      left = {
        kind: "BinaryExpr",
        left,
        right,
        operator,
      } as BinaryExpr;
    }

    return left;
  }

  /** A + or - in front of a value, as in -5, -x or -(a + b). */
  private parse_unary_expr(): Expr {
    if (this.is_operator("+", "-")) {
      const operator = this.eat().value;
      const operand = this.parse_unary_expr();
      // A sign on a plain number is folded into the number itself.
      if (operand.kind == "IntegerLiteral" || operand.kind == "FloatLiteral") {
        const literal = operand as IntegerLiteral | FloatLiteral;
        const signed: IntegerLiteral | FloatLiteral = {
          ...literal,
          value: operator == "-" ? -literal.value : literal.value,
        };
        return signed;
      }
      return { kind: "UnaryExpr", operator, operand } as UnaryExpr;
    }
    return this.parse_primary_expr();
  }

  private parse_primary_expr(): Expr {
    switch (this.at().type) {
      case TokenType.Identifier:
        return { kind: "Identifier", symbol: this.eat().value } as Identifier;
      case TokenType.Integer:
        return { kind: "IntegerLiteral", value: parseInt(this.eat().value) } as IntegerLiteral;
      case TokenType.FloatLiteral:
        return { kind: "FloatLiteral", value: parseFloat(this.eat().value) } as FloatLiteral;
      case TokenType.CharLiteral:
        return { kind: "CharacterLiteral", value: this.eat().value } as CharacterLiteral;
      case TokenType.StringLiteral:
        return { kind: "StringLiteral", value: this.eat().value } as StringLiteral;
      case TokenType.OpenParen: {
        this.eat(); // eat the opening paren
        const value = this.parse_expr();
        this.expect(
          TokenType.CloseParen,
          "Unexpected token found inside parenthesised expression. Expected closing parenthesis."
        ); // closing paren
        return value;
      }
      default:
        throw new Error(`Parser Error: Unexpected ${describeToken(this.at())} found during parsing!`);
    }
  }

  /** DISPLAY: item & item & ...   where an item is a value, $ (new line) or an [escape]. */
  private parse_display(): Display {
    this.expect(TokenType.DISPLAY, "This expects DISPLAY KEYWORD");
    if (this.at_line_end()) {
      throw new Error("Parser Error: DISPLAY: needs something to display.");
    }

    const items: Expr[] = [];
    while (true) {
      items.push(this.parse_display_item());
      if (this.at().type != TokenType.Concatenation) break;
      this.eat(); // eat the &
      if (this.at_line_end()) {
        throw new Error("Parser Error: Expected a value after & in DISPLAY.");
      }
    }

    if (!this.at_line_end()) {
      throw new Error(
        `Parser Error: Expected & or end of line in DISPLAY but found ${describeToken(this.at())}.`
      );
    }
    this.end_of_statement();
    return { kind: "Display", value: items } as Display;
  }

  private parse_display_item(): Expr {
    switch (this.at().type) {
      case TokenType.NewLine:
        this.eat();
        return { kind: "NewLine", value: "\n" } as NewLine;
      case TokenType.EscapeChar:
        return { kind: "EscapeLiteral", value: this.eat().value } as EscapeLiteral;
      default:
        return this.parse_or_expr();
    }
  }

  private parse_scan(): Scan {
    this.expect(TokenType.SCAN, "Expected 'SCAN' keyword.");
    this.expect(TokenType.COLON, "Expected ':' after 'SCAN'.");

    const variables: Identifier[] = [];
    do {
      const identifier = this.expect(TokenType.Identifier, "Expected identifier in SCAN statement.");
      variables.push({ kind: "Identifier", symbol: identifier.value } as Identifier);
      if (this.at().type == TokenType.COMMA) {
        this.eat();
      } else {
        break;
      }
    } while (true);

    this.end_of_statement();

    return { kind: "Scan", variables };
  }

  private parse_if_stmt(): IfStmt {
    this.expect(TokenType.IF, "Expected 'IF' keyword.");
    this.expect(TokenType.OpenParen, "Expected '(' after 'IF'.");

    const condition = this.parse_or_expr();

    this.expect(TokenType.CloseParen, "Expected ')' after condition.");
    const thenBranch = this.parse_block(TokenType.BEGINIF, TokenType.ENDIF, "BEGIN IF", "END IF");

    let elseBranch: Block | IfStmt | undefined = undefined;

    // ELSE may follow END IF directly or after blank lines and comments.
    let next = 0;
    while (
      this.tokens[next] &&
      (this.tokens[next].type == TokenType.NextLine || this.tokens[next].type == TokenType.Comment)
    ) {
      next++;
    }
    if (this.tokens[next]?.type === TokenType.ELSE) {
      this.tokens.splice(0, next + 1); // consume the blank lines and 'ELSE'
      if (this.at().type === TokenType.IF) {
        elseBranch = this.parse_if_stmt();
      } else {
        elseBranch = this.parse_block(TokenType.BEGINIF, TokenType.ENDIF, "BEGIN IF", "END IF");
      }
    }

    return {
      kind: "IfStmt",
      condition,
      thenBranch,
      elseBranch,
    } as IfStmt;
  }

  private parse_while_stmt(): WhileStmt {
    this.expect(TokenType.WHILE, "Expected 'WHILE' keyword.");
    this.expect(TokenType.OpenParen, "Expected '(' after 'WHILE'.");

    const condition = this.parse_or_expr();

    this.expect(TokenType.CloseParen, "Expected ')' after condition.");
    const body = this.parse_block(TokenType.BEGINWHILE, TokenType.ENDWHILE, "BEGIN WHILE", "END WHILE");

    return {
      kind: "WhileStmt",
      condition,
      body,
    } as WhileStmt;
  }

  /** The rest of a header line, then BEGIN x, the statements, and END x, each on its own line. */
  private parse_block(begin: TokenType, end: TokenType, beginName: string, endName: string): Block {
    this.end_of_statement();
    this.skip_blank();
    this.expect(begin, `Expected '${beginName}'.`);
    this.end_of_statement();

    const body: Stmt[] = [];
    while (this.not_eof() && this.at().type !== end) {
      const stmt = this.parse_stmt();
      if (Array.isArray(stmt)) {
        body.push(...stmt); // spread the array into the body
      } else if (stmt) {
        body.push(stmt);
      }
    }

    this.expect(end, `Expected '${endName}'.`);
    this.end_of_statement();
    return { kind: "Block", body } as Block;
  }

  // INT a, b=5, c
  parse_var_declaration(): VarDeclaration[] {
    const DataTypeVariable = this.eat();
    let DataType = "";
    let defaultValue: Expr;
    switch (DataTypeVariable.value) {
      case "CHAR":
        DataType = "CharacterLiteral";
        defaultValue = { kind: "CharacterLiteral", value: "" } as CharacterLiteral;
        break;
      case "FLOAT":
        DataType = "FloatLiteral";
        defaultValue = { kind: "FloatLiteral", value: 0 } as FloatLiteral;
        break;
      case "INT":
        DataType = "IntegerLiteral";
        defaultValue = { kind: "IntegerLiteral", value: 0 } as IntegerLiteral;
        break;
      case "BOOL":
        DataType = "BooleanLiteral";
        defaultValue = { kind: "BooleanLiteral", value: "FALSE" } as BooleanLiteral;
        break;
      default:
        throw new Error(`Unknown data type ${DataTypeVariable.value}`);
    }

    const declarations: VarDeclaration[] = [];

    while (true) {
      const identifier = this.expect(
        TokenType.Identifier,
        "Expected identifier name following DATA TYPES keywords."
      ).value;

      let value: Expr = defaultValue;
      if (this.at().type == TokenType.Equals) {
        this.eat(); // consume the equals token
        value = this.parse_or_expr();
      }

      declarations.push({
        kind: "VarDeclaration",
        identifier,
        dataType: DataType,
        value,
      });

      if (this.at().type == TokenType.COMMA) {
        this.eat(); // consume comma
        continue; // proceed to the next declaration
      }

      if (!this.at_line_end()) {
        throw new Error(
          `Parser Error: Expected comma or end of line after variable declaration but found ${describeToken(this.at())}.`
        );
      }
      this.end_of_statement();
      break;
    }

    return declarations;
  }
}
