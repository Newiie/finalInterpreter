import { RuntimeVal, ValueType } from "./values.ts";

export default class Environment {
  private parent?: Environment;
  public variables: Map<string, RuntimeVal>;
  /** The type each variable was declared with (INT, FLOAT, CHAR or BOOL). It never changes. */
  public types: Map<string, ValueType>;

  constructor(parentENV?: Environment) {
    this.parent = parentENV;
    this.variables = new Map();
    this.types = new Map();
  }

  public declareVar(varname: string, value: RuntimeVal, type: ValueType = value.type): RuntimeVal {
    if (this.variables.has(varname)) {
      throw `Cannot declare variable ${varname}. As it already is defined.`;
    }

    this.variables.set(varname, value);
    this.types.set(varname, type);
    return value;
  }

  public checkVar(varname: string): boolean {
    if (varname == undefined) {
      return false;
    }

    if (this.variables.has(varname)) return true
    return false;
  }
  public assignVar(varname: string, value: RuntimeVal): RuntimeVal {
    const env = this.resolve(varname);
    env.variables.set(varname, value);
    return value;
  }

  public lookupVar(varname: string): RuntimeVal {
    const env = this.resolve(varname);
    return env.variables.get(varname) as RuntimeVal;
  }

  /** The declared type of a variable. */
  public typeOf(varname: string): ValueType {
    const env = this.resolve(varname);
    return env.types.get(varname) as ValueType;
  }

  public resolve(varname: string): Environment {
    if (this.variables.has(varname)) {
      return this;
    }

    if (this.parent == undefined) {
      throw `Variable: '${varname}' does not exist.`;
    }

    return this.parent.resolve(varname);
  }
}
