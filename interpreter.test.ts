// Run with: bun test
import { describe, expect, test } from "bun:test";
import { run, errorMessage } from "./runtime/run.ts";

/** Wraps statements in BEGIN CODE / END CODE. */
const program = (body: string) => `BEGIN CODE\n${body}\nEND CODE\n`;

/** Runs a full source text and returns everything DISPLAY printed. */
function runSource(source: string, inputs: string[] = []): string {
  let output = "";
  const queue = [...inputs];
  run(source, { write: (text) => (output += text), read: () => queue.shift() });
  return output;
}

const out = (body: string, inputs: string[] = []) => runSource(program(body), inputs);

/** Returns the error message a program fails with, or fails the test if it runs. */
function failure(source: string, inputs: string[] = []): string {
  try {
    runSource(source, inputs);
  } catch (err) {
    // A JavaScript TypeError means the interpreter itself crashed.
    expect(err).not.toBeInstanceOf(TypeError);
    return errorMessage(err);
  }
  throw new Error("Expected the program to fail, but it ran.");
}

const fails = (body: string, inputs: string[] = []) => failure(program(body), inputs);

describe("spec samples", () => {
  test("variables, comment and DISPLAY", () => {
    expect(
      out(`INT x, y, z=5\nCHAR a_1='n'\nBOOL t="TRUE"\nx=y=4\na_1='c'\n# this is a comment\nDISPLAY: x & t & z & $ & a_1 & [#] & "last"`)
    ).toBe("4TRUE5\nc#last");
  });
  test("arithmetic with unary minus", () => {
    expect(out(`INT xyz, abc=100\nxyz= ((abc *5)/10 + 10) * -1\nDISPLAY: [[] & xyz & []]`)).toBe("[-60]");
  });
  test("logical operators", () => {
    expect(out(`INT a=100, b=200, c=300\nBOOL d="FALSE"\nd = (a < b AND c <>200)\nDISPLAY: d`)).toBe("TRUE");
  });
});

describe("arithmetic", () => {
  test.each([
    ["x=5+3", "8"],
    ["x=5-3", "2"],
    ["x = 10 -5", "5"],
    ["x = 10 +5", "15"],
    ["x = (y)-1", "3"],
    ["x = (y)+1", "5"],
    ["x = y-1", "3"],
    ["x = -y", "-4"],
    ["x = -(y+1)", "-5"],
    ["x = +y", "4"],
    ["x = 2 - -3", "5"],
    ["x = 2 * -y", "-8"],
    ["x = 2 + 3 * 4", "14"],
    ["x = (2 + 3) * 4", "20"],
    ["x = 17 % 5", "2"],
  ])("%s", (statement, expected) => {
    expect(out(`INT x, y=4\n${statement}\nDISPLAY: x`)).toBe(expected);
  });

  test("negative initial value", () => expect(out(`INT x=-5\nDISPLAY: x`)).toBe("-5"));
  test("division by zero", () => expect(fails(`INT x\nx = 5 / 0`)).toMatch(/divide by 0/));
  test("modulo by zero", () => expect(fails(`INT x\nx = 5 % 0`)).toMatch(/by 0/));
});

describe("INT and FLOAT", () => {
  test("INT division truncates on assignment", () => expect(out(`INT x\nx = 7/2\nDISPLAY: x`)).toBe("3"));
  test("INT division truncates on declaration", () => expect(out(`INT x = 7/2\nDISPLAY: x`)).toBe("3"));
  test("INT division truncates in DISPLAY", () => expect(out(`DISPLAY: 7/2`)).toBe("3"));
  test("FLOAT division keeps decimals", () => expect(out(`DISPLAY: 7.0/2`)).toBe("3.5"));
  test("INT declared with a decimal is truncated", () => expect(out(`INT x = 3.5\nDISPLAY: x`)).toBe("3"));
  test("INT assigned a decimal is truncated", () => expect(out(`INT x\nx = 3.5\nDISPLAY: x`)).toBe("3"));
  test("INT assigned a FLOAT variable is truncated", () => {
    expect(out(`INT x\nFLOAT f = 2.5\nx = f\nDISPLAY: x`)).toBe("2");
  });
  test("FLOAT assigned an INT variable", () => {
    expect(out(`INT x = 5\nFLOAT f\nf = x\nf = f / 2\nDISPLAY: f`)).toBe("2.5");
  });
  test("FLOAT stays a FLOAT after holding a whole number", () => {
    expect(out(`FLOAT f = 0.0\nf = 10 / 5\nf = f / 4\nDISPLAY: f`)).toBe("0.5");
  });
  test("FLOAT declared with a whole number", () => {
    expect(out(`FLOAT f = 5\nf = f / 2\nDISPLAY: f`)).toBe("2.5");
  });
  test("second FLOAT in a declaration list", () => {
    expect(out(`FLOAT a, b = 5\nb = b / 2\nDISPLAY: b`)).toBe("2.5");
  });
  test("average of INTs stored in a FLOAT uses INT division", () => {
    expect(out(`INT a=1, b=2\nFLOAT avg\navg = (a + b) / 2\nDISPLAY: avg`)).toBe("1");
  });
});

describe("type checks", () => {
  test.each([
    [`INT x = 'a'`],
    [`CHAR c = 5`],
    [`BOOL b = 5`],
    [`BOOL b = 'x'`],
    [`INT x = "hello"`],
    [`INT x = "TRUE"`],
    [`CHAR c = "hello"`],
    [`FLOAT f = 'a'`],
    [`INT x\nx = 'a'`],
    [`BOOL b\nb = 5`],
    [`FLOAT f\nf = 'a'`],
    [`FLOAT f\nf = (1 < 2)`],
    [`CHAR c\nc = "hello"`],
    [`INT x\nBOOL b\nx = b + 1`],
    [`BOOL d\nd = (1 AND 2)`],
    [`CHAR c='a'\nDISPLAY: c + 1`],
    [`INT x\nx = NOT 5`],
  ])("rejects %s", (body) => {
    expect(fails(body)).toMatch(/mismatch|cannot be applied|needs/i);
  });

  test("undeclared variable", () => expect(fails(`y = 3`)).toMatch(/does not exist/));
  test("redeclared variable", () => expect(fails(`INT x\nINT x`)).toMatch(/already/));
  test("reserved word as a name", () => expect(fails(`INT IF = 3`)).toMatch(/identifier/i));
  test("name starting with a keyword", () => {
    expect(out(`INT IF1 = 3, ENDx = 4, INTEGER = 5\nDISPLAY: IF1 & ENDx & INTEGER`)).toBe("345");
  });
  test("declarations must come first", () => {
    expect(fails(`INT x\nx = 1\nINT y = 2`)).toMatch(/declaration/i);
  });
  test("BOOL defaults to FALSE", () => expect(out(`BOOL b\nDISPLAY: b`)).toBe("FALSE"));
  test("INT defaults to 0", () => expect(out(`INT x\nDISPLAY: x`)).toBe("0"));
});

describe("comparison and logic", () => {
  const branch = (setup: string, condition: string) =>
    out(`${setup}\nIF (${condition})\nBEGIN IF\nDISPLAY: "yes"\nEND IF\nELSE\nBEGIN IF\nDISPLAY: "no"\nEND IF`);

  test("CHAR ==", () => expect(branch(`CHAR c='a'`, `c == 'a'`)).toBe("yes"));
  test("CHAR == different", () => expect(branch(`CHAR c='a'`, `c == 'b'`)).toBe("no"));
  test("CHAR <>", () => expect(branch(`CHAR c='a'`, `c <> 'b'`)).toBe("yes"));
  test("BOOL ==", () => expect(branch(`BOOL a="TRUE", b="TRUE"`, `a == b`)).toBe("yes"));
  test("BOOL <>", () => expect(branch(`BOOL a="TRUE", b="FALSE"`, `a <> b`)).toBe("yes"));
  test("INT compared with FLOAT", () => expect(branch(`INT a=2\nFLOAT f=2.0`, `a == f`)).toBe("yes"));
  test("CHAR compared with INT is rejected", () => {
    expect(fails(`CHAR c='a'\nIF (c == 1)\nBEGIN IF\nEND IF`)).toMatch(/cannot be applied/);
  });
  test("AND binds tighter than OR", () => {
    expect(out(`BOOL r\nr = ("TRUE" OR "FALSE" AND "FALSE")\nDISPLAY: r`)).toBe("TRUE");
  });
  test("NOT in an assignment", () => expect(out(`BOOL d="FALSE"\nd = NOT d\nDISPLAY: d`)).toBe("TRUE"));
  test("NOT of a comparison", () => {
    expect(out(`INT a=1\nBOOL d\nd = NOT (a > 5)\nDISPLAY: d`)).toBe("TRUE");
  });
  test("NOT without brackets applies to the whole comparison", () => {
    expect(out(`INT a=1\nBOOL d\nd = NOT a > 5\nDISPLAY: d`)).toBe("TRUE");
  });
  test("NOT with AND", () => {
    expect(out(`BOOL a="TRUE", b="FALSE", r\nr = NOT b AND a\nDISPLAY: r`)).toBe("TRUE");
  });
  test("IF needs a BOOL condition", () => {
    expect(fails(`INT x=5\nIF (x)\nBEGIN IF\nDISPLAY: "ran"\nEND IF`)).toMatch(/BOOL/);
  });
  test("WHILE needs a BOOL condition", () => {
    expect(fails(`INT x=5\nWHILE (x)\nBEGIN WHILE\nx = 0\nEND WHILE`)).toMatch(/BOOL/);
  });
});

describe("DISPLAY", () => {
  test.each([
    [`DISPLAY: 5`, "5"],
    [`DISPLAY: -5`, "-5"],
    [`DISPLAY: 2.5`, "2.5"],
    [`DISPLAY: 'c'`, "c"],
    [`DISPLAY: 1 < 2`, "TRUE"],
    [`DISPLAY: "TRUE"`, "TRUE"],
    [`DISPLAY: "a" & $ & "b"`, "a\nb"],
    [`DISPLAY: $`, "\n"],
    [`DISPLAY: []]`, "]"],
    [`DISPLAY: [[] & [&] & [$] & []]`, "[&$]"],
    [`DISPLAY: "x" & 1 + 2 & "y"`, "x3y"],
  ])("%s", (body, expected) => expect(out(body)).toBe(expected));

  test("NOT", () => expect(out(`BOOL d="FALSE"\nDISPLAY: NOT d`)).toBe("TRUE"));
  test("brackets", () => expect(out(`INT a=2, b=3\nDISPLAY: (a+b)*2`)).toBe("10"));
  test("space before the colon", () => expect(out(`DISPLAY : "x"`)).toBe("x"));
  test("missing &", () => expect(fails(`INT a=2\nDISPLAY: "a" a "b"`)).toMatch(/&|end of line/));
  test("trailing &", () => expect(fails(`DISPLAY: "a" &`)).toBeTruthy());
  test("nothing to display", () => expect(fails(`DISPLAY:`)).toBeTruthy());
  test("missing colon", () => expect(fails(`DISPLAY "a"`)).toMatch(/DISPLAY:/));
  test("unknown variable", () => expect(fails(`DISPLAY: nope`)).toMatch(/does not exist/));
  test("unclosed escape", () => expect(fails(`DISPLAY: [#`)).toMatch(/\]/));
});

describe("comments and structure", () => {
  test("comment at the end of a statement", () => {
    expect(out(`INT x # declare\nx = 5 # set x\nDISPLAY: x # show x`)).toBe("5");
  });
  test("comment before BEGIN CODE", () => {
    expect(runSource(`# header\n\nBEGIN CODE\nDISPLAY: "ok"\nEND CODE`)).toBe("ok");
  });
  test("comment after END CODE", () => {
    expect(runSource(`BEGIN CODE\nDISPLAY: "ok"\nEND CODE\n# bye\n`)).toBe("ok");
  });
  test("comments inside blocks", () => {
    expect(out(`INT x=1\nIF (x == 1) # check\nBEGIN IF\n# inside\nDISPLAY: "a" # print\nEND IF # done`)).toBe("a");
  });
  test("code after END CODE", () => {
    expect(failure(`BEGIN CODE\nDISPLAY: "ok"\nEND CODE\nDISPLAY: "after"`)).toMatch(/END CODE/);
  });
  test("lowercase keywords", () => expect(failure(`begin code\nend code`)).toMatch(/BEGIN CODE/));
  test("empty source", () => expect(failure(``)).toMatch(/BEGIN CODE/));
  test("missing END CODE", () => expect(failure(`BEGIN CODE\nINT x`)).toMatch(/END CODE/));
  test("empty program", () => expect(out(``)).toBe(""));
  test("trailing junk on a line", () => expect(fails(`INT x\nx = 5 6`)).toMatch(/end of line/));
  test("unknown character", () => expect(fails(`INT x\nx = 1 @ 2`)).toMatch(/@/));
  test("unclosed string", () => expect(fails(`DISPLAY: "abc`)).toMatch(/"/));
  test("empty CHAR", () => expect(fails(`CHAR c = ''`)).toMatch(/one character/));
  test("CHAR with two characters", () => expect(fails(`CHAR c = 'ab'`)).toMatch(/one character/));
  test("number glued to letters", () => expect(fails(`INT x\nx = 12abc`)).toBeTruthy());
});

describe("IF", () => {
  const grade = (score: number) =>
    out(
      `INT score=${score}\nIF (score >= 90)\nBEGIN IF\nDISPLAY: "A"\nEND IF\nELSE IF (score >= 75)\nBEGIN IF\nDISPLAY: "B"\nEND IF\nELSE\nBEGIN IF\nDISPLAY: "C"\nEND IF`
    );
  test("IF / ELSE IF / ELSE", () => expect([grade(95), grade(80), grade(10)]).toEqual(["A", "B", "C"]));
  test("ELSE after a blank line and a comment", () => {
    expect(
      out(`INT x=1\nIF (x > 5)\nBEGIN IF\nDISPLAY: "big"\nEND IF\n\n# otherwise\nELSE\nBEGIN IF\nDISPLAY: "small"\nEND IF`)
    ).toBe("small");
  });
  test("IF without ELSE followed by more code", () => {
    expect(out(`INT x=1\nIF (x > 5)\nBEGIN IF\nDISPLAY: "big"\nEND IF\n\nDISPLAY: "next"`)).toBe("next");
  });
  test("nested IF", () => {
    expect(
      out(`INT x=7\nIF (x > 5)\nBEGIN IF\nIF (x > 6)\nBEGIN IF\nDISPLAY: "in"\nEND IF\nDISPLAY: "out"\nEND IF`)
    ).toBe("inout");
  });
  test("indented with tabs", () => {
    expect(out(`INT x=1\nIF (x == 1)\n\tBEGIN IF\n\t\tDISPLAY: "a"\n\tEND IF`)).toBe("a");
  });
  test("extra spaces in BEGIN IF", () => {
    expect(out(`INT x=1\nIF (x == 1)\nBEGIN  IF\nDISPLAY: "a"\nEND   IF`)).toBe("a");
  });
  test("missing END IF", () => expect(fails(`INT x=1\nIF (x == 1)\nBEGIN IF\nDISPLAY: "a"`)).toMatch(/END IF/));
  test("missing BEGIN IF", () => expect(fails(`INT x=1\nIF (x == 1)\nDISPLAY: "a"\nEND IF`)).toMatch(/BEGIN IF/));
  test("ELSE without IF", () => expect(fails(`ELSE\nBEGIN IF\nEND IF`)).toBeTruthy());
});

describe("WHILE", () => {
  test("counts", () => {
    expect(out(`INT i=0\nWHILE (i < 3)\nBEGIN WHILE\nDISPLAY: i\ni = i + 1\nEND WHILE`)).toBe("012");
  });
  test("IF inside WHILE", () => {
    expect(
      out(`INT i=0\nWHILE (i < 4)\nBEGIN WHILE\nIF (i % 2 == 0)\nBEGIN IF\nDISPLAY: i\nEND IF\ni = i + 1\nEND WHILE`)
    ).toBe("02");
  });
  test("WHILE inside IF", () => {
    expect(
      out(`INT i=0\nIF (i == 0)\nBEGIN IF\nWHILE (i < 3)\nBEGIN WHILE\ni = i + 1\nEND WHILE\nEND IF\nDISPLAY: i`)
    ).toBe("3");
  });
  test("nested WHILE", () => {
    expect(
      out(
        `INT r=1, c\nWHILE (r <= 2)\nBEGIN WHILE\nc = 1\nWHILE (c <= 2)\nBEGIN WHILE\nDISPLAY: r * c & " "\nc = c + 1\nEND WHILE\nr = r + 1\nEND WHILE`
      )
    ).toBe("1 2 2 4 ");
  });
  test("factorial", () => {
    expect(
      out(`INT i, result=1, n\nSCAN: n\ni = n\nWHILE (i > 1)\nBEGIN WHILE\nresult = result * i\ni = i-1\nEND WHILE\nDISPLAY: result`, ["5"])
    ).toBe("120");
  });
  test("missing END WHILE", () => {
    expect(fails(`INT i=0\nWHILE (i < 1)\nBEGIN WHILE\ni = 1`)).toMatch(/END WHILE/);
  });
});

describe("SCAN", () => {
  test("INT", () => expect(out(`INT n\nSCAN: n\nDISPLAY: n`, ["12"])).toBe("12"));
  test("negative INT", () => expect(out(`INT n\nSCAN: n\nDISPLAY: n`, ["-12"])).toBe("-12"));
  test("several values", () => {
    expect(out(`INT a, b\nSCAN: a, b\nDISPLAY: a + b`, ["3, 4"])).toBe("7");
  });
  test("FLOAT", () => expect(out(`FLOAT f\nSCAN: f\nf = f / 2\nDISPLAY: f`, ["2.5"])).toBe("1.25"));
  test("FLOAT given a whole number stays a FLOAT", () => {
    expect(out(`FLOAT f\nSCAN: f\nf = f / 2\nDISPLAY: f`, ["3"])).toBe("1.5");
  });
  test("CHAR", () => expect(out(`CHAR c\nSCAN: c\nDISPLAY: c`, ["x"])).toBe("x"));
  test("BOOL", () => expect(out(`BOOL b\nSCAN: b\nDISPLAY: b`, ["TRUE"])).toBe("TRUE"));
  test("BOOL in quotes", () => expect(out(`BOOL b="TRUE"\nSCAN: b\nDISPLAY: b`, ['"FALSE"'])).toBe("FALSE"));
  test("as the last statement", () => expect(out(`INT n\nSCAN: n`, ["1"])).toBe(""));

  test.each([
    ["INT", "12abc"],
    ["INT", "1.5"],
    ["INT", ""],
    ["FLOAT", "1.5x"],
    ["FLOAT", "abc"],
    ["CHAR", ""],
    ["CHAR", "ab"],
    ["BOOL", "yes"],
  ])("%s rejects %p", (type, input) => {
    expect(fails(`${type} v\nSCAN: v`, [input])).toMatch(/Invalid input/);
  });

  test("undeclared variable", () => expect(fails(`SCAN: zz`, ["1"])).toMatch(/does not exist/));
  test("too few values", () => expect(fails(`INT a, b\nSCAN: a, b`, ["1"])).toMatch(/count/));
});
