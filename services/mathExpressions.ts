// 랜덤 산술식 생성기 (Weighted + Presence/Frequency Penalty 지원)

export type Operator = '+' | '-' | '*' | '/';

export interface GenerationOptions {
  /** 최소 1회 * 또는 / 포함 여부 */
  includeMultiplication?: boolean;
  /** 연산자 가중치 */
  weights?: Partial<Record<Operator, number>>;
  /** 출현 패널티(presence penalty): 한 번이라도 나오면 가중치에서 감점 */
  presencePenalty?: number;
  /** 빈도 패널티(frequency penalty): 등장 횟수에 비례해 가중치 감점 */
  frequencyPenalty?: number;
  /** /1 회피 (가능할 때만) */
  avoidDivideByOne?: boolean;
}

/* ------------------ 유틸 ------------------ */

const BASIC_OPERATORS: readonly Operator[] = ['+', '-'];
const MULTIPLICATIVE_OPERATORS: readonly Operator[] = ['*', '/'];
const ALL_OPERATORS: readonly Operator[] = ['+', '-', '*', '/'];

function randomInt(min: number, max: number): number {
  const lower = Math.ceil(min);
  const upper = Math.floor(max);
  return Math.floor(Math.random() * (upper - lower + 1)) + lower;
}

function weightedPick<T>(items: readonly T[], weights: readonly number[]): T {
  let total = 0;
  for (let i = 0; i < weights.length; i += 1) total += weights[i];
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i += 1) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function factorCandidates(value: number, avoidDivideByOne: boolean): number[] {
  const abs = Math.abs(value);
  const candidates: number[] = [];
  for (let i = 1; i <= 9; i += 1) {
    if (abs % i === 0) candidates.push(i);
  }
  if (avoidDivideByOne && candidates.length > 1) {
    const filtered = candidates.filter((n) => n !== 1);
    if (filtered.length) return filtered;
  }
  return candidates.length ? candidates : [1];
}

const defaultWeights: Readonly<Record<Operator, number>> = { '+': 1, '-': 1, '*': 1, '/': 1 };

function pickOpWithPenalty(
  available: readonly Operator[],
  counts: Record<Operator, number>,
  base: Partial<Record<Operator, number>>,
  presencePenalty: number,
  frequencyPenalty: number
): Operator {
  const weights = available.map((op) => {
    const baseW = base[op] ?? defaultWeights[op];
    const used = counts[op] > 0 ? 1 : 0;
    const w = baseW - used * presencePenalty - counts[op] * frequencyPenalty;
    return Math.max(w, 0.01); // 하한선
  });
  return weightedPick(available, weights);
}

/* ------------------ 메인 ------------------ */
/** 오버로드: 기존 boolean API와 옵션 객체 동시 지원 */
export function generateMathExpression(termCount: number, includeMultiplication?: boolean): string;
export function generateMathExpression(termCount: number, options?: GenerationOptions): string;

export function generateMathExpression(
  termCount: number,
  includeMultiplicationOrOptions: boolean | GenerationOptions = false
): string {
  if (!Number.isInteger(termCount) || termCount < 2) {
    throw new Error('termCount must be an integer >= 2.');
  }

  const options: GenerationOptions =
    typeof includeMultiplicationOrOptions === 'boolean'
      ? { includeMultiplication: includeMultiplicationOrOptions }
      : (includeMultiplicationOrOptions ?? {});

  const {
    includeMultiplication = false,
    weights = defaultWeights,
    presencePenalty = 0,
    frequencyPenalty = 0,
    avoidDivideByOne = false,
  } = options;

  const tokens: string[] = [String(randomInt(1, 9))];
  let hasMultiplicativeOperator = false;
  let lastMultiplicativeTerm = Number(tokens[0]);

  const counts: Record<Operator, number> = { '+': 0, '-': 0, '*': 0, '/': 0 };

  for (let i = 1; i < termCount; i += 1) {
    const isLastOperator = i === termCount - 1;
    const available: readonly Operator[] = includeMultiplication ? ALL_OPERATORS : BASIC_OPERATORS;

    let operator: Operator;
    // 마지막인데 아직 * 또는 /가 없다면 강제 포함
    if (includeMultiplication && isLastOperator && !hasMultiplicativeOperator) {
      operator = pickOpWithPenalty(
        MULTIPLICATIVE_OPERATORS,
        counts,
        weights,
        presencePenalty,
        frequencyPenalty
      );
    } else {
      operator = pickOpWithPenalty(available, counts, weights, presencePenalty, frequencyPenalty);
    }

    let nextNumber: number;
    const previousMultiplicativeTerm = lastMultiplicativeTerm;

    if (operator === '*') {
      nextNumber = randomInt(1, 9);
      lastMultiplicativeTerm = previousMultiplicativeTerm * nextNumber;
      hasMultiplicativeOperator = true;
    } else if (operator === '/') {
      if (previousMultiplicativeTerm === 0) {
        // 안전장치: 실제로 0이 나오긴 어려움
        operator = '*';
        nextNumber = randomInt(1, 9);
        lastMultiplicativeTerm = previousMultiplicativeTerm * nextNumber;
      } else {
        const factors = factorCandidates(previousMultiplicativeTerm, avoidDivideByOne);
        nextNumber = weightedPick(factors, Array(factors.length).fill(1)); // 균등
        lastMultiplicativeTerm = previousMultiplicativeTerm / nextNumber; // 정수 보장
      }
      hasMultiplicativeOperator = true;
    } else if (operator === '+') {
      nextNumber = randomInt(1, 9);
      lastMultiplicativeTerm = nextNumber; // 새 곱셈 사슬 시작
    } else {
      // operator === '-'
      nextNumber = randomInt(1, 9);
      lastMultiplicativeTerm = -nextNumber; // 음수 사슬 시작
    }

    counts[operator] += 1;
    tokens.push(operator, String(nextNumber));
  }

  return tokens.join(' ');
}

/**
 * 여러 개 수식을 생성 (각 줄 길이 랜덤)
 * @param count     생성 개수
 * @param minTerms  최소 숫자 개수(>=2)
 * @param maxTerms  최대 숫자 개수(>=minTerms)
 * @param options   가중치/패널티/보장 옵션
 * @param compact   true면 공백 제거("3-8*5*3*9/2"), false면 "3 - 8 * 5 * 3 * 9 / 2"
 */
export function generateExpressions(
  count: number,
  minTerms: number,
  maxTerms: number,
  options: GenerationOptions = {},
  compact = true
): string[] {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error('count must be an integer >= 1.');
  }
  if (!Number.isInteger(minTerms) || !Number.isInteger(maxTerms)) {
    throw new Error('minTerms/maxTerms must be integers.');
  }
  const min = Math.max(2, Math.min(minTerms, maxTerms));
  const max = Math.max(2, Math.max(minTerms, maxTerms));

  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const n = randomInt(min, max); // ← 줄마다 길이 랜덤!
    const expr = generateMathExpression(n, options);
    out.push(compact ? expr.replace(/\s+/g, '') : expr);
  }
  return out;
}

/**
 * 간단 호출용 래퍼 (termCount, includeMultiplication) 시그니처 유지
 */
export function makeMathExpression(termCount: number, includeMultiplication = false): string {
  return generateMathExpression(termCount, includeMultiplication);
}

/* ---------- 사용 예 ----------
import { generateMathExpression, generateExpressions } from './services/mathExpressions';

// 단일 수식(최소 1회 * 또는 / 포함)
const one = generateMathExpression(6, {
  includeMultiplication: true,
  weights: { '+': 0.5, '-': 0.5, '*': 2.0, '/': 1.5 },
  presencePenalty: 0.2,
  frequencyPenalty: 0.3,
  avoidDivideByOne: true,
});

// 50개 생성, 각 줄 길이 2~6 랜덤, 공백 제거
const many = generateExpressions(50, 2, 6, {
  includeMultiplication: true,
  weights: { '*': 2, '/': 1.6, '+': 1, '-': 1 },
  presencePenalty: 0.2,
  frequencyPenalty: 0.3,
  avoidDivideByOne: true,
}, true);

console.log(many.join('\n'));
-------------------------------- */
