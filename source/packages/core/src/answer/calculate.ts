import { all, create } from 'mathjs';

if (!all) throw new Error('mathjs factories unavailable');
const math = create(all);
const limitedEvaluate = math.evaluate.bind(math);
const disabled = (name: string) => () => {
  throw new Error(`Function ${name} is disabled`);
};
math.import(
  Object.fromEntries([
    'import', 'createUnit', 'evaluate', 'parse', 'simplify', 'simplifyConstant', 'simplifyCore',
    'rationalize', 'derivative', 'compile', 'resolve', 'reviver', 'replacer', 'leafCount', 'symbolicEqual',
    'help', 'parser',
  ].map((n) => [n, disabled(n)])),
  { override: true },
);

const ALLOWED_CHARS = /^[0-9a-z+\-*/().,% \t]+$/i;
const MAX_LENGTH = 500;
/** A digit or `)` directly before `(`, e.g. `2(3)` or `(1)(2)`; function calls follow a letter and stay allowed. */
const IMPLICIT_MULTIPLY = /[\d.)]\s*\(/;
const ALLOWED_NAMES = new Set(['round', 'min', 'max', 'abs']);

/**
 * Evaluate a plain arithmetic expression: digits, + - * / ( ) . , % and round/min/max/abs only.
 * mathjs semantics for `%`: postfix is percent (`50%` = 0.5), binary is modulo (`10 % 3` = 1).
 * The result is rounded to 12 significant digits to drop float noise.
 */
export function calculate(expr: string): number {
  if (expr.length > MAX_LENGTH) throw new Error(`Expression longer than ${MAX_LENGTH} characters`);
  if (IMPLICIT_MULTIPLY.test(expr)) throw new Error('Implicit multiplication is not allowed; use *');
  if (!ALLOWED_CHARS.test(expr)) throw new Error('Only numbers, + - * / ( ) % and round, min, max, abs are allowed');
  for (const name of expr.match(/[a-z_]+/gi) ?? []) {
    if (!ALLOWED_NAMES.has(name)) throw new Error(`Unknown name: ${name}`);
  }
  const r: unknown = limitedEvaluate(expr, {});
  if (typeof r !== 'number' || !Number.isFinite(r)) throw new Error('Result is not a finite number');
  return Number(r.toPrecision(12));
}
