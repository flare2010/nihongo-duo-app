export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export type KanaCategory = 'seion' | 'dakuon' | 'handakuon';

export interface KanaItem {
  id: string;
  hiragana: string;
  katakana: string;
  romaji: string;
  row: string;
  col: number; // 0:a, 1:i, 2:u, 3:e, 4:o
  category: KanaCategory;
  sample: string;
}

export interface WordExample {
  jp: string;
  kana: string;
  romaji: string;
  zh: string;
}

export interface WordItem {
  id: string;
  level: JlptLevel;
  word: string;
  kana: string;
  romaji: string;
  meaning: string;
  pos: string;
  example: WordExample;
}

export interface GrammarItem {
  id: string;
  level: JlptLevel;
  pattern: string; // 语法句型 e.g. 〜てから
  connection: string; // 接续方式 e.g. 动词て形 + から
  meaning: string; // 中文含义
  example: WordExample;
}

export interface WordMemoryState {
  weight: number; // 1 (mastered, rare) .. 20 (focus, very frequent)
  mastered: boolean;
  isFocus: boolean; // 是否属于「高频重点」：连错3次或手动标记记忆模糊进入；连对3遍移出
  correctCount: number;
  wrongCount: number;
  streak: number; // 当前连续答对次数
  wrongStreak: number; // 当前连续答错次数
  lastSeen: number;
}

export interface DailyStats {
  date: string; // YYYY-MM-DD
  wordsReviewed: number;
  kanaReviewed: number;
  grammarReviewed: number;
}

export interface LoginTracker {
  totalDays: number; // 累计学习/登录天数
  consecutiveDays: number; // 连续登录天数
  lastLoginDate: string; // YYYY-MM-DD
}

export interface UserProgress {
  username: string;
  masteredKanaIds: string[];
  wordStates: Record<string, WordMemoryState>;
  grammarStates: Record<string, WordMemoryState>;
  dailyStats: DailyStats;
  loginTracker: LoginTracker;
}
