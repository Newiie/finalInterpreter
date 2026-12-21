export enum TokenType {
  Integer,
  Identifier,
  Equals,

  // DATA TYPE
  IntegerType,
  CharacterType,
  BoolType,
  StringType,
  FloatType,
  // RESERVED
  BEGIN,
  END,
  DISPLAY,
  SCAN,
  IF,
  ELSE,
  ELSEIF,
  BEGINIF,
  ENDIF,
  // SPECIAL CHARACTERS
  NextLine,
  EscapeChar,
  Comment,
  OpenParen,
  CloseParen,
  BinaryOperator,
  SemiColon,
  Concatenation,
  NewLine,
  EOF,
  CODE,
  COLON,
  COMMA,
  Let,
  And,
  Or,
  Not,
  BEGINWHILE,
  WHILE,
  ENDWHILE,
  // LITERAL VALUES (kept apart from the FLOAT / CHAR / STRING keywords above)
  FloatLiteral,
  CharLiteral,
  StringLiteral,
}

export interface Token {
  value: string;
  type: TokenType;
  dataType: string;
}

export const KEYWORDS: Record<string, TokenType> = {
  INT: TokenType.IntegerType,
  FLOAT: TokenType.FloatType,
  CHAR: TokenType.CharacterType,
  BOOL: TokenType.BoolType,
  STRING: TokenType.StringType,
  BEGIN: TokenType.BEGIN,
  END: TokenType.EOF,
  CODE: TokenType.CODE,
  DISPLAY: TokenType.DISPLAY,
  SCAN: TokenType.SCAN,
  AND: TokenType.And,
  OR: TokenType.Or,
  NOT: TokenType.Not,
  IF: TokenType.IF,
  ELSE: TokenType.ELSE,
  "ELSE IF": TokenType.ELSEIF,
  "BEGIN IF": TokenType.BEGINIF,
  "END IF": TokenType.ENDIF,
  WHILE: TokenType.WHILE,
  "BEGIN WHILE": TokenType.BEGINWHILE,
  "END WHILE": TokenType.ENDWHILE
};

function token(value = "", type: TokenType, dataType = ""): Token {
  return { value, type, dataType };
}

/**
 * Returns true if the character is whitespace like -> [\s, \t, \r]
 */
function isskippable(str: string) {
  return str == " " || str == "\t" || str == "\r";
}

/**
Return whether the character is a valid integer -> [0-9]
*/
function isint(str: string) {
  return /^[0-9]$/.test(str);
}

/**
 * Returns whether the character passed in alphabetic -> [a-zA-Z]
 */
function isalpha(src: string) {
  return src !== undefined && src.toUpperCase() != src.toLowerCase();
}

/** A character that can appear inside a name: letter, digit or underscore. */
function isword(src: string) {
  return src !== undefined && (isalpha(src) || isint(src) || src == "_");
}

export function tokenize(srouceCode: string): any[] {
  const tokens = new Array<Token>();
  const src = srouceCode.split("");

  while (src.length > 0) {
    // BEGIN PARSING ONE CHARACTER TOKENS
    if (src[0] == "(") {
      tokens.push(token(src.shift(), TokenType.OpenParen));
    } else if (src[0] == ")") {
      tokens.push(token(src.shift(), TokenType.CloseParen));
    } else if (src[0] == "&") {
      tokens.push(token(src.shift(), TokenType.Concatenation));
    } else if (src[0] == "$") {
      tokens.push(token(src.shift(), TokenType.NewLine));
    } else if (src[0] == ",") {
      tokens.push(token(src.shift(), TokenType.COMMA));
    } else if (src[0] == ":") {
      tokens.push(token(src.shift(), TokenType.COLON));
    } else if (src[0] == "[") {
      // ESCAPE CODE: exactly one character between [ and ]
      src.shift(); // eats [
      if (src.length < 2 || (src[0] as string) == "\n" || src[1] != "]") {
        throw new Error("Escape code expects one character followed by ']', like [#]");
      }
      tokens.push(token(src.shift(), TokenType.EscapeChar));
      src.shift(); // eats ]
    } else if (src[0] == "#") {
      tokens.push(token(src.shift(), TokenType.Comment));
      while (src.length > 0 && (src[0] as string) != "\n") {
        src.shift();
      }
    } else if (src[0] == "'") {
      src.shift(); // eats opening '
      if (src.length < 2 || src[0] == "'" || src[0] == "\n" || src[1] != "'") {
        throw new Error("A CHAR value must be exactly one character inside single quotes, like 'a'");
      }
      tokens.push(token(src.shift(), TokenType.CharLiteral));
      src.shift(); // eats closing '
    } else if (src[0] == '"') {
      let ident = "";
      src.shift();
      while (src.length > 0 && src[0] != '"' && src[0] != "\n") {
        ident += src.shift();
      }
      if (src[0] != '"') {
        throw new Error('Expected closing "');
      }
      src.shift();
      tokens.push(token(ident, TokenType.StringLiteral));
    } // HANDLE <, >, =, AND POSSIBLE MULTICHARACTER OPERATORS
    else if (["<", ">", "="].includes(src[0])) {
      const operator = src.shift()!;
      if (src[0] === "=" || (operator === "<" && src[0] === ">")) {
        tokens.push(
          token(operator.concat(src.shift()!), TokenType.BinaryOperator)
        );
      } else {
        tokens.push(
          token(
            operator,
            operator === "=" ? TokenType.Equals : TokenType.BinaryOperator
          )
        );
      }
    } // ARITHMETIC OPERATORS. + and - are always operators here; the parser
    // decides whether one is a sign (as in -5 or -x) from where it appears.
    else if (["+", "-", "*", "/", "%"].includes(src[0])) {
      tokens.push(token(src.shift(), TokenType.BinaryOperator));
    } else if (src[0] == "\n") {
      tokens.push(token(src.shift(), TokenType.NextLine));
    } // NUMBERS: 12 is an Integer, 12.5 is a FloatLiteral
    else if (isint(src[0])) {
      let num = "";
      let isFloat = false;
      while (src.length > 0 && isint(src[0])) {
        num += src.shift();
      }
      if (src[0] === "." && isint(src[1])) {
        isFloat = true;
        num += src.shift(); // the decimal point
        while (src.length > 0 && isint(src[0])) {
          num += src.shift();
        }
      }
      if (isword(src[0])) {
        throw new Error(`Invalid number: ${num}${src[0]}`);
      }
      tokens.push(token(num, isFloat ? TokenType.FloatLiteral : TokenType.Integer));
    } // KEYWORDS AND NAMES: read the whole word first, then decide what it is
    else if (isalpha(src[0]) || src[0] == "_") {
      let ident = "";
      while (src.length > 0 && isword(src[0])) {
        ident += src.shift();
      }

      // BEGIN IF, END IF, BEGIN WHILE and END WHILE are two words but one token
      const second =
        ident == "BEGIN" || ident == "END"
          ? src.slice(0, 24).join("").match(/^[ \t]+(IF|WHILE)(?![A-Za-z0-9_])/)
          : null;
      const reserved = KEYWORDS[ident];

      if (second) {
        src.splice(0, second[0].length);
        ident = `${ident} ${second[1]}`;
        tokens.push(token(ident, KEYWORDS[ident]));
      } else if (ident == "DISPLAY") {
        while (src[0] == " " || src[0] == "\t") src.shift();
        if (src.shift() != ":") {
          throw new Error("DISPLAY command not found do you mean DISPLAY: ?");
        }
        tokens.push(token(ident, TokenType.DISPLAY));
      } else if (typeof reserved == "number") {
        tokens.push(token(ident, reserved));
      } else {
        // Unrecognized name must mean user defined symbol.
        tokens.push(token(ident, TokenType.Identifier));
      }
    } else if (isskippable(src[0])) {
      // Skip uneeded chars.
      src.shift();
    } // Handle unreconized characters.
    else {
      throw new Error(
        `Unreconized character found in source: ${src[0]} (char code ${src[0].charCodeAt(0)})`
      );
    }
  }

  return tokens;
}
