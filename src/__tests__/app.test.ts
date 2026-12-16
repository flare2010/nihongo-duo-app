import { describe, expect, it } from 'vitest';
import { GRAMMAR_BY_LEVEL, GRAMMAR_N3, GRAMMAR_N4, GRAMMAR_N5 } from '../data/grammarCatalog';
import { KANA_LIST } from '../data/kana';
import { WORDS_BY_LEVEL, WORDS_N3, WORDS_N4, WORDS_N5 } from '../data/wordsCatalog';
import type { WordMemoryState } from '../types';
import {
  buildWordChoices,
  computeLevelStats,
  markWordForgotten,
  markWordMastered,
  MIN_WEIGHT,
  pickWeightedWord,
  recordWordAnswer,
} from '../utils/scheduler';
import { buildSplashSummary } from '../utils/splash';
import { advanceLoginTracker, createEmptyProgress } from '../utils/storage';

describe('V1.2 Data Integrity (N5 800 + N4 700 + N3 1500 + Grammar 300 + Kana 71)', () => {
  it('contains exact unique word counts: N5=800, N4=700, N3=1500 with zero cross-level word overlap', () => {
    expect(WORDS_N5).toHaveLength(800);
    expect(WORDS_N4).toHaveLength(700);
    expect(WORDS_N3).toHaveLength(1500);

    const all = [...WORDS_N5, ...WORDS_N4, ...WORDS_N3];
    expect(new Set(all.map((w) => w.id)).size).toBe(3000);
    expect(new Set(all.map((w) => w.word)).size).toBe(3000);

    for (const w of all) {
      expect(w.word.trim().length).toBeGreaterThan(0);
      expect(w.kana.trim().length).toBeGreaterThan(0);
      expect(w.romaji.trim().length).toBeGreaterThan(0);
      expect(w.meaning.trim().length).toBeGreaterThan(0);
      expect(w.example.jp.trim().length).toBeGreaterThan(0);
      expect(w.example.kana.trim().length).toBeGreaterThan(0);
      expect(w.example.romaji.trim().length).toBeGreaterThan(0);
      expect(w.example.zh.trim().length).toBeGreaterThan(0);
    }
  });

  it('contains exact unique grammar counts: N5=80, N4=100, N3=120', () => {
    expect(GRAMMAR_N5).toHaveLength(80);
    expect(GRAMMAR_N4).toHaveLength(100);
    expect(GRAMMAR_N3).toHaveLength(120);

    const allG = [...GRAMMAR_N5, ...GRAMMAR_N4, ...GRAMMAR_N3];
    expect(new Set(allG.map((g) => g.id)).size).toBe(300);
    for (const g of allG) {
      expect(g.pattern.trim().length).toBeGreaterThan(0);
      expect(g.connection.trim().length).toBeGreaterThan(0);
      expect(g.meaning.trim().length).toBeGreaterThan(0);
      expect(g.example.jp.trim().length).toBeGreaterThan(0);
      expect(g.example.kana.trim().length).toBeGreaterThan(0);
      expect(g.example.zh.trim().length).toBeGreaterThan(0);
    }
  });

  it('contains complete Gojūon: 46 seion + 20 dakuon + 5 handakuon = 71 kana', () => {
    expect(KANA_LIST).toHaveLength(71);
    expect(KANA_LIST.filter((k) => k.category === 'seion')).toHaveLength(46);
    expect(KANA_LIST.filter((k) => k.category === 'dakuon')).toHaveLength(20);
    expect(KANA_LIST.filter((k) => k.category === 'handakuon')).toHaveLength(5);
  });
});

describe('Focus Logic, Login Streak & Splash Priority', () => {
  it('adds word/grammar to focus after 3 consecutive wrong answers and removes after 3 consecutive correct', () => {
    let st: WordMemoryState | undefined = undefined;
    st = recordWordAnswer(st, false);
    st = recordWordAnswer(st, false);
    expect(st.isFocus).toBe(false);
    st = recordWordAnswer(st, false);
    expect(st.isFocus).toBe(true);

    st = recordWordAnswer(st, true);
    st = recordWordAnswer(st, true);
    expect(st.isFocus).toBe(true);
    st = recordWordAnswer(st, true);
    expect(st.isFocus).toBe(false);
  });

  it('prioritizes higher difficulty level in Splash summary (N3 over N4/N5)', () => {
    const prog = createEmptyProgress('小明');
    prog.wordStates[WORDS_N5[0].id] = markWordMastered(undefined);
    prog.wordStates[WORDS_N4[0].id] = markWordMastered(undefined);
    prog.wordStates[WORDS_N3[0].id] = markWordMastered(undefined);
    prog.wordStates[WORDS_N3[1].id] = markWordMastered(undefined);

    const summary = buildSplashSummary(prog, WORDS_BY_LEVEL);
    expect(summary.highestLevelLabel).toBe('N3');
    expect(summary.headline).toContain('2 个 N3 日语单词');
    expect(summary.totalMasteredWords).toBe(4);
  });

  it('tracks total learning days and consecutive login streak accurately', () => {
    const day1 = advanceLoginTracker(undefined, '2026-12-15');
    expect(day1).toEqual({ totalDays: 1, consecutiveDays: 1, lastLoginDate: '2026-12-15' });

    const sameDay = advanceLoginTracker(day1, '2026-12-15');
    expect(sameDay).toEqual(day1);

    const day2 = advanceLoginTracker(day1, '2026-12-16');
    expect(day2).toEqual({ totalDays: 2, consecutiveDays: 2, lastLoginDate: '2026-12-16' });

    const skippedDay = advanceLoginTracker(day2, '2026-12-18');
    expect(skippedDay).toEqual({ totalDays: 3, consecutiveDays: 1, lastLoginDate: '2026-12-18' });
  });

  it('computes independent per-level stats for words and grammar and samples focus items more frequently', () => {
    const states: Record<string, WordMemoryState> = {
      [WORDS_N3[0].id]: markWordMastered(undefined),
      [WORDS_N3[1].id]: markWordForgotten(undefined),
    };
    expect(states[WORDS_N3[0].id].weight).toBe(MIN_WEIGHT);
    expect(computeLevelStats(WORDS_BY_LEVEL.N3, states)).toEqual({
      total: 1500,
      mastered: 1,
      focusCount: 1,
    });
    expect(computeLevelStats(GRAMMAR_BY_LEVEL.N3, {})).toEqual({
      total: 120,
      mastered: 0,
      focusCount: 0,
    });

    const pool = WORDS_N3.slice(0, 2);
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    let masteredHits = 0;
    let forgottenHits = 0;
    for (let i = 0; i < 1000; i++) {
      const picked = pickWeightedWord(pool, states, undefined, rng);
      if (picked.id === pool[0].id) masteredHits++;
      else forgottenHits++;
    }
    expect(forgottenHits).toBeGreaterThan(masteredHits * 5);
    expect(buildWordChoices(GRAMMAR_N3[0], GRAMMAR_N3)).toHaveLength(4);
  });
});
