import type {
  CalculationMethod,
  EvaluationDirection,
  EvaluationResultStatus,
  TargetValueType,
} from '../types/indicatorTarget';

/**
 * Safe Mathematical Formula Engine (Allowlist Recursive-Descent Parser)
 *
 * SECURITY INVARIANT:
 * - NEVER executes JavaScript (`eval`, `new Function`, etc.).
 * - Strictly parses allowlisted numeric literals, identifiers, `+ - * / ( ) ,`
 *   and allowlisted math functions (`SUM`, `AVG`, `MIN`, `MAX`, `ROUND`, `ABS`).
 * - Blocks division by zero, NaN/Infinity, and malformed syntax.
 */

const ALLOWED_FUNCTIONS = new Set(['SUM', 'AVG', 'MIN', 'MAX', 'ROUND', 'ABS']);
const FORBIDDEN_IDENTIFIERS = new Set([
  'constructor',
  'prototype',
  '__proto__',
  'window',
  'document',
  'globalThis',
  'eval',
  'Function',
  'process',
  'fetch',
]);

type TokenType =
  | 'NUMBER'
  | 'IDENT'
  | 'OP'
  | 'LPAREN'
  | 'RPAREN'
  | 'COMMA'
  | 'EOF';

interface Token {
  type: TokenType;
  value: string;
  position: number;
}

export interface FormulaValidationResult {
  valid: boolean;
  variables: string[];
  errorTh?: string;
}

export interface FormulaEvaluationResult {
  ok: boolean;
  value: number | null;
  errorTh?: string;
}

function tokenize(expression: string): { tokens: Token[]; errorTh?: string } {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expression.length) {
    const ch = expression[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      const start = i;
      let dotCount = 0;
      while (i < expression.length && /[0-9.]/.test(expression[i])) {
        if (expression[i] === '.') dotCount += 1;
        i += 1;
      }
      const rawNum = expression.slice(start, i);
      if (dotCount > 1 || rawNum === '.') {
        return {
          tokens: [],
          errorTh: `รูปแบบตัวเลขไม่ถูกต้อง ("${rawNum}") ที่ตำแหน่ง ${start + 1}`,
        };
      }
      tokens.push({ type: 'NUMBER', value: rawNum, position: start });
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      const start = i;
      while (i < expression.length && /[a-zA-Z0-9_]/.test(expression[i])) {
        i += 1;
      }
      const ident = expression.slice(start, i);
      if (FORBIDDEN_IDENTIFIERS.has(ident)) {
        return {
          tokens: [],
          errorTh: `ไม่อนุญาตให้ใช้คำสงวน "${ident}" ในสูตรคำนวณ`,
        };
      }
      tokens.push({ type: 'IDENT', value: ident, position: start });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'OP', value: ch, position: i });
      i += 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'LPAREN', value: ch, position: i });
      i += 1;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'RPAREN', value: ch, position: i });
      i += 1;
      continue;
    }

    if (ch === ',') {
      tokens.push({ type: 'COMMA', value: ch, position: i });
      i += 1;
      continue;
    }

    return {
      tokens: [],
      errorTh: `พบอักขระที่ไม่ได้รับอนุญาต "${ch}" ในสูตรคำนวณ (อนุญาตเฉพาะตัวเลข ตัวแปรอังกฤษ + - * / ( ) และฟังก์ชัน SUM, AVG, MIN, MAX, ROUND, ABS)`,
    };
  }

  tokens.push({ type: 'EOF', value: '', position: expression.length });
  return { tokens };
}

class SafeExpressionParser {
  private pos = 0;
  public readonly variables = new Set<string>();

  constructor(
    private readonly tokens: Token[],
    private readonly variableValues: Record<string, number> | null
  ) {}

  private peek(): Token {
    return this.tokens[this.pos] ?? { type: 'EOF', value: '', position: -1 };
  }

  private consume(): Token {
    const t = this.peek();
    this.pos += 1;
    return t;
  }

  public parse(): number {
    const result = this.parseAddSub();
    if (this.peek().type !== 'EOF') {
      throw new Error(
        `รูปแบบสูตรไม่สมบูรณ์บริเวณ "${this.peek().value}" กรุณาตรวจสอบเครื่องหมายหรือวงเล็บ`
      );
    }
    return result;
  }

  private parseAddSub(): number {
    let left = this.parseMulDiv();
    while (
      this.peek().type === 'OP' &&
      (this.peek().value === '+' || this.peek().value === '-')
    ) {
      const op = this.consume().value;
      const right = this.parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  private parseMulDiv(): number {
    let left = this.parseUnary();
    while (
      this.peek().type === 'OP' &&
      (this.peek().value === '*' || this.peek().value === '/')
    ) {
      const op = this.consume().value;
      const right = this.parseUnary();
      if (op === '*') {
        left *= right;
      } else {
        if (this.variableValues !== null) {
          if (right === 0) {
            throw new Error('ไม่สามารถหารด้วยศูนย์ (Division by zero)');
          }
          left /= right;
        } else {
          // Syntax-only validation: still catch literal `/ 0`
          if (right === 0) {
            throw new Error('สูตรมีการหารด้วยเลขศูนย์โดยตรง (Division by zero)');
          }
          left = 1;
        }
      }
    }
    return left;
  }

  private parseUnary(): number {
    if (
      this.peek().type === 'OP' &&
      (this.peek().value === '+' || this.peek().value === '-')
    ) {
      const op = this.consume().value;
      const val = this.parseUnary();
      return op === '-' ? -val : val;
    }
    return this.parsePrimary();
  }

  private parsePrimary(): number {
    const token = this.peek();

    if (token.type === 'NUMBER') {
      this.consume();
      const num = Number(token.value);
      if (!Number.isFinite(num)) {
        throw new Error(`ค่าตัวเลข "${token.value}" ไม่อยู่ในขอบเขตที่รองรับ`);
      }
      return num;
    }

    if (token.type === 'IDENT') {
      this.consume();
      // Function call?
      if (this.peek().type === 'LPAREN') {
        const fnName = token.value.toUpperCase();
        if (!ALLOWED_FUNCTIONS.has(fnName)) {
          throw new Error(
            `ไม่อนุญาตให้เรียกใช้ฟังก์ชัน "${token.value}" (อนุญาตเฉพาะ SUM, AVG, MIN, MAX, ROUND, ABS)`
          );
        }
        this.consume(); // '('
        const args: number[] = [];
        if (this.peek().type !== 'RPAREN') {
          args.push(this.parseAddSub());
          while (this.peek().type === 'COMMA') {
            this.consume();
            args.push(this.parseAddSub());
          }
        }
        if (this.peek().type !== 'RPAREN') {
          throw new Error(`ขาดวงเล็บปิด ")" สำหรับฟังก์ชัน ${fnName}`);
        }
        this.consume(); // ')'

        if (args.length === 0) {
          throw new Error(`ฟังก์ชัน ${fnName} ต้องมีอาร์กิวเมนต์อย่างน้อย 1 ค่า`);
        }
        if (fnName === 'ABS' && args.length !== 1) {
          throw new Error('ฟังก์ชัน ABS รับอาร์กิวเมนต์ได้ 1 ค่าเท่านั้น');
        }
        if (fnName === 'ROUND' && (args.length < 1 || args.length > 2)) {
          throw new Error('ฟังก์ชัน ROUND รับอาร์กิวเมนต์ 1 หรือ 2 ค่าเท่านั้น');
        }

        if (this.variableValues === null) return 1;

        switch (fnName) {
          case 'SUM':
            return args.reduce((acc, v) => acc + v, 0);
          case 'AVG':
            return args.reduce((acc, v) => acc + v, 0) / args.length;
          case 'MIN':
            return Math.min(...args);
          case 'MAX':
            return Math.max(...args);
          case 'ABS':
            return Math.abs(args[0]);
          case 'ROUND': {
            const digits = Math.max(0, Math.min(6, Math.floor(args[1] ?? 2)));
            const factor = Math.pow(10, digits);
            return Math.round(args[0] * factor) / factor;
          }
          default:
            return 0;
        }
      }

      // Variable identifier
      this.variables.add(token.value);
      if (this.variableValues === null) {
        return 1; // Non-zero placeholder during syntax validation
      }
      const resolved = this.variableValues[token.value];
      if (typeof resolved !== 'number' || !Number.isFinite(resolved)) {
        throw new Error(`ยังไม่ได้ระบุค่าตัวเลขสำหรับตัวแปร "${token.value}"`);
      }
      return resolved;
    }

    if (token.type === 'LPAREN') {
      this.consume();
      const inner = this.parseAddSub();
      if (this.peek().type !== 'RPAREN') {
        throw new Error('วงเล็บไม่สมดุล: ขาดเครื่องหมายวงเล็บปิด ")"');
      }
      this.consume();
      return inner;
    }

    throw new Error(
      `โครงสร้างสูตรไม่ถูกต้องบริเวณ "${token.value || 'ท้ายสูตร'}"`
    );
  }
}

export function validateFormulaSyntax(
  formula: string
): FormulaValidationResult {
  const trimmed = formula.trim();
  if (!trimmed) {
    return {
      valid: false,
      variables: [],
      errorTh: 'กรุณาระบุสูตรคำนวณ',
    };
  }
  if (trimmed.length > 300) {
    return {
      valid: false,
      variables: [],
      errorTh: 'สูตรคำนวณต้องมีความยาวไม่เกิน 300 ตัวอักษร',
    };
  }

  const { tokens, errorTh } = tokenize(trimmed);
  if (errorTh) {
    return { valid: false, variables: [], errorTh };
  }

  try {
    const parser = new SafeExpressionParser(tokens, null);
    parser.parse();
    return {
      valid: true,
      variables: Array.from(parser.variables),
    };
  } catch (err) {
    return {
      valid: false,
      variables: [],
      errorTh: err instanceof Error ? err.message : 'สูตรคำนวณไม่ถูกต้อง',
    };
  }
}

export function evaluateSafeFormula(
  formula: string,
  variables: Record<string, number>
): FormulaEvaluationResult {
  const trimmed = formula.trim();
  if (!trimmed) {
    return { ok: false, value: null, errorTh: 'ไม่มีสูตรคำนวณ' };
  }

  const { tokens, errorTh } = tokenize(trimmed);
  if (errorTh) {
    return { ok: false, value: null, errorTh };
  }

  try {
    const parser = new SafeExpressionParser(tokens, variables);
    const val = parser.parse();
    if (!Number.isFinite(val)) {
      return {
        ok: false,
        value: null,
        errorTh: 'ผลลัพธ์การคำนวณไม่เป็นจำนวนจริงที่ใช้งานได้ (NaN / Infinity)',
      };
    }
    return { ok: true, value: Math.round(val * 10000) / 10000 };
  } catch (err) {
    return {
      ok: false,
      value: null,
      errorTh: err instanceof Error ? err.message : 'ไม่สามารถคำนวณสูตรได้',
    };
  }
}

/**
 * Computes a preview value for standard calculation methods with division-by-zero protection.
 */
export function computeCalculationPreview(params: {
  method: CalculationMethod;
  formula?: string;
  numerator?: number;
  denominator?: number;
  values?: number[];
  variables?: Record<string, number>;
}): FormulaEvaluationResult {
  const { method, formula, numerator, denominator, values, variables } = params;

  switch (method) {
    case 'Manual': {
      const v = values?.[0];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        return { ok: false, value: null, errorTh: 'กรุณาระบุค่าตัวเลขตัวอย่าง' };
      }
      return { ok: true, value: v };
    }
    case 'Sum': {
      if (!values || values.length === 0) {
        return { ok: false, value: null, errorTh: 'ต้องมีข้อมูลอย่างน้อย 1 ค่า' };
      }
      return { ok: true, value: values.reduce((a, b) => a + b, 0) };
    }
    case 'Count': {
      if (!values) {
        return { ok: false, value: null, errorTh: 'ไม่มีรายการข้อมูลสำหรับนับ' };
      }
      return { ok: true, value: values.length };
    }
    case 'Average': {
      if (!values || values.length === 0) {
        return { ok: false, value: null, errorTh: 'ไม่สามารถหาค่าเฉลี่ยของชุดข้อมูลว่าง (หารด้วยศูนย์)' };
      }
      const avg = values.reduce((a, b) => a + b, 0) / values.length;
      return { ok: true, value: Math.round(avg * 10000) / 10000 };
    }
    case 'Percentage': {
      if (typeof numerator !== 'number' || typeof denominator !== 'number') {
        return { ok: false, value: null, errorTh: 'กรุณาระบุตัวตั้งและตัวหาร' };
      }
      if (denominator === 0) {
        return { ok: false, value: null, errorTh: 'ตัวหารเป็น 0 ไม่สามารถคำนวณร้อยละได้ (Division by zero)' };
      }
      const pct = (numerator / denominator) * 100;
      return { ok: true, value: Math.round(pct * 100) / 100 };
    }
    case 'Ratio': {
      if (typeof numerator !== 'number' || typeof denominator !== 'number') {
        return { ok: false, value: null, errorTh: 'กรุณาระบุตัวตั้งและตัวหาร' };
      }
      if (denominator === 0) {
        return { ok: false, value: null, errorTh: 'ตัวหารเป็น 0 ไม่สามารถคำนวณอัตราส่วนได้ (Division by zero)' };
      }
      const ratio = numerator / denominator;
      return { ok: true, value: Math.round(ratio * 10000) / 10000 };
    }
    case 'CustomFormula': {
      return evaluateSafeFormula(formula ?? '', variables ?? {});
    }
  }
}

export function getDefaultFormulaForMethod(method: CalculationMethod): string {
  switch (method) {
    case 'Percentage':
      return '(numerator / denominator) * 100';
    case 'Ratio':
      return 'numerator / denominator';
    case 'Sum':
      return 'SUM(items)';
    case 'Count':
      return 'COUNT(items)';
    case 'Average':
      return 'AVG(items)';
    case 'Manual':
      return 'manual_input';
    case 'CustomFormula':
      return '(numerator / denominator) * 100';
  }
}

/**
 * Validates and normalizes a Target input string/boolean against the Indicator's Data Type.
 */
export function parseAndValidateTargetValue(
  rawInput: string | boolean,
  dataType: string
): { valid: true; value: TargetValueType } | { valid: false; errorTh: string } {
  if (dataType === 'Boolean') {
    if (typeof rawInput === 'boolean') return { valid: true, value: rawInput };
    if (rawInput === 'true') return { valid: true, value: true };
    if (rawInput === 'false') return { valid: true, value: false };
    return {
      valid: false,
      errorTh: 'ตัวชี้วัดประเภท Boolean ต้องระบุค่าเป้าหมายเป็น "ใช่ (true)" หรือ "ไม่ใช่ (false)" เท่านั้น',
    };
  }

  const str = String(rawInput).trim();
  if (!str) {
    return { valid: false, errorTh: 'กรุณาระบุค่าเป้าหมาย (Target Value)' };
  }

  if (dataType === 'Text') {
    if (str.length > 200) {
      return { valid: false, errorTh: 'ข้อความค่าเป้าหมายต้องไม่เกิน 200 ตัวอักษร' };
    }
    return { valid: true, value: str };
  }

  // Numeric Data Types: Number, Decimal, Percentage, Currency, Count (or custom numeric)
  const numericTypes = new Set([
    'Number',
    'Decimal',
    'Percentage',
    'Currency',
    'Count',
  ]);
  if (numericTypes.has(dataType)) {
    const parsed = Number(str);
    if (!Number.isFinite(parsed)) {
      return {
        valid: false,
        errorTh: `ตัวชี้วัดประเภท ${dataType} ต้องกรอกเป็นตัวเลขที่ถูกต้องเท่านั้น`,
      };
    }
    if (dataType === 'Number' && !Number.isInteger(parsed)) {
      return {
        valid: false,
        errorTh: 'ตัวชี้วัดประเภท Number ต้องเป็นตัวเลขจำนวนเต็ม (ห้ามมีทศนิยม)',
      };
    }
    if (dataType === 'Count' && (!Number.isInteger(parsed) || parsed < 0)) {
      return {
        valid: false,
        errorTh: 'ตัวชี้วัดประเภท Count ต้องเป็นจำนวนเต็มที่ไม่ติดลบ (≥ 0)',
      };
    }
    if (dataType === 'Percentage' && (parsed < 0 || parsed > 100)) {
      return {
        valid: false,
        errorTh: 'ตัวชี้วัดประเภท Percentage ต้องอยู่ระหว่าง 0 ถึง 100 เท่านั้น',
      };
    }
    if (dataType === 'Currency' && parsed < 0) {
      return {
        valid: false,
        errorTh: 'ตัวชี้วัดประเภท Currency ต้องมีค่าไม่ติดลบ (≥ 0)',
      };
    }
    return { valid: true, value: parsed };
  }

  // Custom extensible Data Type: accept number if numeric, otherwise text up to 200 chars
  if (str.length > 200) {
    return { valid: false, errorTh: 'ค่าเป้าหมายต้องไม่เกิน 200 ตัวอักษร' };
  }
  const maybeNum = Number(str);
  return { valid: true, value: Number.isFinite(maybeNum) ? maybeNum : str };
}

export function formatTargetValueDisplay(
  value: TargetValueType,
  dataType: string,
  unitName?: string
): string {
  if (typeof value === 'boolean') {
    return value ? 'ใช่ (Yes)' : 'ไม่ใช่ (No)';
  }
  if (typeof value === 'number') {
    const formatted =
      dataType === 'Decimal' || dataType === 'Percentage'
        ? value.toLocaleString('th-TH', { maximumFractionDigits: 4 })
        : value.toLocaleString('th-TH');
    if (dataType === 'Percentage') {
      return `${formatted}%`;
    }
    return unitName ? `${formatted} ${unitName}` : formatted;
  }
  return unitName ? `${value} (${unitName})` : String(value);
}

/**
 * Evaluates Actual vs Target strictly using the indicator's EvaluationDirection.
 * Never aggregates or computes an overall score across indicators.
 */
export function evaluateIndicatorStatus(params: {
  actual: TargetValueType | null | undefined;
  target: TargetValueType | null | undefined;
  direction: EvaluationDirection;
  isApplicable?: boolean;
}): EvaluationResultStatus {
  if (params.isApplicable === false) {
    return 'Not Applicable';
  }
  if (
    params.actual === null ||
    params.actual === undefined ||
    params.actual === '' ||
    params.target === null ||
    params.target === undefined ||
    params.target === ''
  ) {
    return 'Pending';
  }

  if (typeof params.actual === 'boolean' || typeof params.target === 'boolean') {
    return params.actual === params.target ? 'Achieved' : 'Not Achieved';
  }

  if (typeof params.actual === 'number' && typeof params.target === 'number') {
    if (params.direction === 'HIGHER_IS_BETTER') {
      return params.actual >= params.target ? 'Achieved' : 'Not Achieved';
    }
    if (params.direction === 'LOWER_IS_BETTER') {
      return params.actual <= params.target ? 'Achieved' : 'Not Achieved';
    }
    return params.actual === params.target ? 'Achieved' : 'Not Achieved';
  }

  // String comparison (Exact Match)
  return String(params.actual).trim() === String(params.target).trim()
    ? 'Achieved'
    : 'Not Achieved';
}
