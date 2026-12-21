export type ValueType = "null" | "number" | "boolean" | "display" | "float" | "char" | "string";

export interface RuntimeVal {
  value: any;
  type: ValueType;
}

/**
 * Defines a value of undefined meaning
 */
export interface NullVal extends RuntimeVal {
  type: "null";
  value: null;
}

export interface DisplayVal extends RuntimeVal {
  type: "display";
  value: string;
}

/**
 * Runtime value that has access to the raw native javascript number.
 */
export interface NumberVal extends RuntimeVal {
  type: "number";
  value: number;
}

export interface FloatVal extends RuntimeVal {
  type: "float";
  value: number;
}

export interface CharVal extends RuntimeVal {
  type: "char";
  value: string;
}

export interface StringVal extends RuntimeVal {
  type: "string";
  value: string;
}

export interface BooleanVal extends RuntimeVal {
  type: "boolean";
  value: boolean;
}

export function MK_NUMBER(n = 0) {
  return { type: "number", value: n } as NumberVal;
}

export function MK_BOOL(b = true) {
  return { type: "boolean", value: b } as BooleanVal;
}

export function MK_NULL() {
  return { type: "null", value: null } as NullVal;
}


/** The name a value type goes by in CODE programs, for error messages. */
export function typeName(type: ValueType): string {
  switch (type) {
    case "number":
      return "INT";
    case "float":
      return "FLOAT";
    case "char":
      return "CHAR";
    case "boolean":
      return "BOOL";
    case "string":
      return "text";
    default:
      return "nothing";
  }
}

/**
 * Makes a value fit a variable's declared type, or throws if it can't.
 * INT and FLOAT convert into each other (INT drops the decimals); nothing else converts.
 */
export function coerce(target: ValueType, value: RuntimeVal, varname: string): RuntimeVal {
  const numeric = value.type == "number" || value.type == "float";
  switch (target) {
    case "number":
      if (numeric) return { type: "number", value: Math.trunc(value.value) };
      break;
    case "float":
      if (numeric) return { type: "float", value: value.value };
      break;
    case "char":
    case "boolean":
      if (value.type == target) return { type: target, value: value.value };
      break;
    default:
      return value;
  }
  throw new Error(
    `Data Type mismatch: cannot store ${typeName(value.type)} in ${typeName(target)} variable '${varname}'.`
  );
}

/** How a value is printed by DISPLAY. */
export function formatValue(value: RuntimeVal): string {
  if (value.type == "boolean") return value.value ? "TRUE" : "FALSE";
  if (value.type == "null") return "";
  return String(value.value);
}
