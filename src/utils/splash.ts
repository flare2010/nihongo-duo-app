import type { JlptLevel, UserProgress, WordItem } from '../types';
import { getWordState } from './scheduler';

export interface SplashSummary {
  headline: string;
  subline: string;
  highestLevelLabel: string | null;
  totalDays: number;
  consecutiveDays: number;
  totalMasteredWords: number;
}

const PRIORITY_LEVELS: JlptLevel[] = ['N1', 'N2', 'N3', 'N4', 'N5'];

/**
 * 生成每次开屏激励提示（难度高的优先提示）：
 * 1. 按 N1 -> N2 -> N3 -> N4 -> N5 顺序查找最高难度中已记住的单词，优先高亮提示；
 * 2. 若尚未记住单词，则优先提示连续登录天数或累计学习天数；
 * 3. 同时返回全部三项核心数据供开屏卡片完整展示。
 */
export function buildSplashSummary(
  progress: UserProgress,
  wordsByLevel: Record<JlptLevel, WordItem[]>
): SplashSummary {
  const totalDays = Math.max(1, progress.loginTracker?.totalDays ?? 1);
  const consecutiveDays = Math.max(1, progress.loginTracker?.consecutiveDays ?? 1);

  let highestLevel: JlptLevel | null = null;
  let highestLevelCount = 0;
  let totalMasteredWords = 0;

  for (const lv of PRIORITY_LEVELS) {
    const pool = wordsByLevel[lv] ?? [];
    let lvMastered = 0;
    for (const w of pool) {
      if (getWordState(progress.wordStates, w.id).mastered) {
        lvMastered++;
      }
    }
    totalMasteredWords += lvMastered;
    if (!highestLevel && lvMastered > 0) {
      highestLevel = lv;
      highestLevelCount = lvMastered;
    }
  }

  let headline: string;
  let subline: string;

  if (highestLevel && highestLevelCount > 0) {
    headline = `您已记住 ${highestLevelCount} 个 ${highestLevel} 日语单词`;
    subline =
      consecutiveDays >= 2
        ? `您已连续登录 ${consecutiveDays} 天 · 累计学习日语 ${totalDays} 天`
        : `您已学习日语 ${totalDays} 天 · 共记住 ${totalMasteredWords} 个日语单词`;
  } else if (consecutiveDays >= 2) {
    headline = `您已连续登录 ${consecutiveDays} 天`;
    subline = `您已学习日语 ${totalDays} 天 · 保持节奏，今天背一组新单词吧！`;
  } else {
    headline = `您已学习日语 ${totalDays} 天`;
    subline = `已连续登录 ${consecutiveDays} 天 · 每天进步一点点！`;
  }

  return {
    headline,
    subline,
    highestLevelLabel: highestLevel,
    totalDays,
    consecutiveDays,
    totalMasteredWords,
  };
}
