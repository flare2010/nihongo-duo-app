import type { WordMemoryState } from '../types';
import { createDefaultWordState } from './storage';

export const MIN_WEIGHT = 1;
export const DEFAULT_WEIGHT = 5;
export const MAX_WEIGHT = 20;
export const FOCUS_ENTER_WRONG_STREAK = 3;
export const FOCUS_EXIT_CORRECT_STREAK = 3;

export interface IdentifiableItem {
  id: string;
  meaning: string;
}

export function getWordState(
  states: Record<string, WordMemoryState>,
  itemId: string
): WordMemoryState {
  return states[itemId] ?? createDefaultWordState();
}

/**
 * 答题后更新单词/语法记忆状态与高频重点状态：
 * - 答错：连对清零，连错 +1，取消已记住，权重显著上升（提高出现频率）；
 *         连续答错 3 次自动加入「高频重点」（isFocus = true）。
 * - 答对：连错清零，连对 +1；
 *         若当前在「高频重点」中，连续答对 3 遍后自动移出（isFocus = false）；
 *         普通项连续答对 3 遍自动标记为「已记住」（mastered = true，权重降至最低）。
 */
export function recordWordAnswer(
  prev: WordMemoryState | undefined,
  isCorrect: boolean,
  now = Date.now()
): WordMemoryState {
  const cur = prev ?? createDefaultWordState();

  if (!isCorrect) {
    const nextWrongStreak = cur.wrongStreak + 1;
    const nextFocus = cur.isFocus || nextWrongStreak >= FOCUS_ENTER_WRONG_STREAK;
    return {
      weight: Math.min(MAX_WEIGHT, cur.weight + 4),
      mastered: false,
      isFocus: nextFocus,
      correctCount: cur.correctCount,
      wrongCount: cur.wrongCount + 1,
      streak: 0,
      wrongStreak: nextWrongStreak,
      lastSeen: now,
    };
  }

  const nextStreak = cur.streak + 1;

  if (cur.isFocus) {
    const graduatedFromFocus = nextStreak >= FOCUS_EXIT_CORRECT_STREAK;
    return {
      weight: graduatedFromFocus
        ? Math.max(MIN_WEIGHT, DEFAULT_WEIGHT - 1)
        : Math.max(DEFAULT_WEIGHT + 3, cur.weight - 1),
      mastered: false,
      isFocus: !graduatedFromFocus,
      correctCount: cur.correctCount + 1,
      wrongCount: cur.wrongCount,
      streak: nextStreak,
      wrongStreak: 0,
      lastSeen: now,
    };
  }

  const autoMastered = cur.mastered || nextStreak >= 3;
  const nextWeight = autoMastered
    ? MIN_WEIGHT
    : Math.max(MIN_WEIGHT, cur.weight - 1);

  return {
    weight: nextWeight,
    mastered: autoMastered,
    isFocus: false,
    correctCount: cur.correctCount + 1,
    wrongCount: cur.wrongCount,
    streak: nextStreak,
    wrongStreak: 0,
    lastSeen: now,
  };
}

/**
 * 用户主动确认「已记住（减少出现）」
 */
export function markWordMastered(
  prev: WordMemoryState | undefined,
  now = Date.now()
): WordMemoryState {
  const cur = prev ?? createDefaultWordState();
  return {
    ...cur,
    weight: MIN_WEIGHT,
    mastered: true,
    isFocus: false,
    streak: Math.max(cur.streak, 3),
    wrongStreak: 0,
    lastSeen: now,
  };
}

/**
 * 用户主动标记「记忆模糊（加入高频）」
 */
export function markWordForgotten(
  prev: WordMemoryState | undefined,
  now = Date.now()
): WordMemoryState {
  const cur = prev ?? createDefaultWordState();
  return {
    ...cur,
    weight: Math.min(MAX_WEIGHT, Math.max(cur.weight + 4, 12)),
    mastered: false,
    isFocus: true,
    streak: 0,
    wrongStreak: Math.max(cur.wrongStreak, 1),
    lastSeen: now,
  };
}

/**
 * 按权重随机抽取下一条（适用于单词和语法）
 */
export function pickWeightedWord<T extends IdentifiableItem>(
  pool: T[],
  states: Record<string, WordMemoryState>,
  excludeId?: string,
  rng: () => number = Math.random
): T {
  if (pool.length === 0) {
    throw new Error('Pool cannot be empty');
  }
  const candidates =
    pool.length > 1 && excludeId ? pool.filter((w) => w.id !== excludeId) : pool;

  let totalWeight = 0;
  const weights = candidates.map((w) => {
    const state = getWordState(states, w.id);
    const effective = Math.max(MIN_WEIGHT, Math.min(MAX_WEIGHT, state.weight));
    totalWeight += effective;
    return effective;
  });

  let roll = rng() * totalWeight;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      return candidates[i];
    }
  }
  return candidates[candidates.length - 1];
}

export function buildWordSession<T extends IdentifiableItem>(
  pool: T[],
  states: Record<string, WordMemoryState>,
  count = 10,
  rng: () => number = Math.random
): T[] {
  const result: T[] = [];
  let prevId: string | undefined;
  for (let i = 0; i < count; i++) {
    const picked = pickWeightedWord(pool, states, prevId, rng);
    result.push(picked);
    prevId = picked.id;
  }
  return result;
}

export function buildWordChoices<T extends IdentifiableItem>(
  target: T,
  pool: T[],
  rng: () => number = Math.random
): T[] {
  const distractors: T[] = [];
  const usedMeanings = new Set<string>([target.meaning]);
  const others = pool.filter((w) => w.id !== target.id);

  const copy = [...others];
  for (let i = copy.length - 1; i > 0 && distractors.length < 3; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
    const candidate = copy[i];
    if (!usedMeanings.has(candidate.meaning)) {
      usedMeanings.add(candidate.meaning);
      distractors.push(candidate);
    }
  }

  const options = [target, ...distractors];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}

export function computeLevelStats<T extends { id: string }>(
  levelItems: T[],
  states: Record<string, WordMemoryState>
): { total: number; mastered: number; focusCount: number } {
  let mastered = 0;
  let focusCount = 0;
  for (const item of levelItems) {
    const st = getWordState(states, item.id);
    if (st.mastered) mastered++;
    if (st.isFocus) focusCount++;
  }
  return {
    total: levelItems.length,
    mastered,
    focusCount,
  };
}
