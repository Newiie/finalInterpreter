export interface Example {
  id: string;
  name: string;
  source: string;
}

export const EXAMPLES: Example[] = [
  {
    id: "basics",
    name: "Variables and DISPLAY",
    source: `BEGIN CODE
INT x, y, z=5
CHAR a_1='n'
BOOL t="TRUE"
x=y=4
a_1='c'
# this is a comment
DISPLAY: x & t & z & $ & a_1 & [#] & "last"
END CODE
`,
  },
  {
    id: "factorial",
    name: "Factorial (SCAN + WHILE)",
    source: `BEGIN CODE
INT i, result=1, n

# Ask for a number
DISPLAY: "Enter a number: "
SCAN: n

i = n
WHILE (i > 1)
BEGIN WHILE
    result = result * i
    i = i - 1
END WHILE

DISPLAY: "Factorial of " & n & " is: " & result
END CODE
`,
  },
  {
    id: "grades",
    name: "Grades (IF / ELSE IF / ELSE)",
    source: `BEGIN CODE
INT score
DISPLAY: "Score (0-100): "
SCAN: score

IF (score >= 90)
BEGIN IF
    DISPLAY: "Grade: A"
END IF
ELSE IF (score >= 75)
BEGIN IF
    DISPLAY: "Grade: B"
END IF
ELSE
BEGIN IF
    DISPLAY: "Grade: C"
END IF
END CODE
`,
  },
  {
    id: "arithmetic",
    name: "Arithmetic and logic",
    source: `BEGIN CODE
INT a=100, b=200, c=300
BOOL d="FALSE"
FLOAT avg = 0.0
avg = (a + b + c) / 3
d = (a < b AND c <> 200)
DISPLAY: "Average: " & avg & $
DISPLAY: "Remainder: " & c % 7 & $
DISPLAY: "a < b AND c <> 200: " & d & $
DISPLAY: [[] & "done" & []]
END CODE
`,
  },
  {
    id: "table",
    name: "Multiplication table (nested WHILE)",
    source: `BEGIN CODE
INT row=1, col, n
DISPLAY: "Table size: "
SCAN: n
WHILE (row <= n)
BEGIN WHILE
    col = 1
    WHILE (col <= n)
    BEGIN WHILE
        DISPLAY: row * col & " "
        col = col + 1
    END WHILE
    DISPLAY: $
    row = row + 1
END WHILE
END CODE
`,
  },
  {
    id: "multi-scan",
    name: "Several inputs at once",
    source: `BEGIN CODE
INT a, b
FLOAT f
CHAR c
# Type two numbers separated by a comma, e.g. 3, 4
SCAN: a, b
SCAN: f
SCAN: c
DISPLAY: "Sum: " & a + b & $
DISPLAY: "Float: " & f & $
DISPLAY: "Char: " & c
END CODE
`,
  },
];
