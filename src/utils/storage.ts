import type { LoginTracker, UserProgress, WordMemoryState } from '../types';

const LOCKED_USER_KEY = 'nihongo_duo_current_user_v1';
const USER_DATA_PREFIX = 'nihongo_duo_progress_v1_';
const IDB_NAME = 'nihongo_duo_persistent_store';
const IDB_STORE = 'profile';
const IDB_RECORD_KEY = 'primary_user_progress';

export function getTodayString(dateObj: Date = new Date()): string {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayString(todayStr: string): string {
  const [y, m, d] = todayStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getTodayString(dt);
}

export function createDefaultWordState(): WordMemoryState {
  return {
    weight: 5,
    mastered: false,
    isFocus: false,
    correctCount: 0,
    wrongCount: 0,
    streak: 0,
    wrongStreak: 0,
    lastSeen: 0,
  };
}

function normalizeMemoryMap(
  raw: Record<string, Partial<WordMemoryState>> | undefined
): Record<string, WordMemoryState> {
  const out: Record<string, WordMemoryState> = {};
  if (!raw || typeof raw !== 'object') return out;
  const base = createDefaultWordState();
  for (const [id, st] of Object.entries(raw)) {
    if (!st || typeof st !== 'object') continue;
    out[id] = {
      weight: typeof st.weight === 'number' ? st.weight : base.weight,
      mastered: Boolean(st.mastered),
      isFocus: Boolean(st.isFocus),
      correctCount: typeof st.correctCount === 'number' ? st.correctCount : 0,
      wrongCount: typeof st.wrongCount === 'number' ? st.wrongCount : 0,
      streak: typeof st.streak === 'number' ? st.streak : 0,
      wrongStreak: typeof st.wrongStreak === 'number' ? st.wrongStreak : 0,
      lastSeen: typeof st.lastSeen === 'number' ? st.lastSeen : 0,
    };
  }
  return out;
}

export function advanceLoginTracker(
  prev: LoginTracker | undefined,
  todayStr: string = getTodayString()
): LoginTracker {
  if (!prev || !prev.lastLoginDate) {
    return {
      totalDays: 1,
      consecutiveDays: 1,
      lastLoginDate: todayStr,
    };
  }
  if (prev.lastLoginDate === todayStr) {
    return prev;
  }
  const yesterday = getYesterdayString(todayStr);
  return {
    totalDays: prev.totalDays + 1,
    consecutiveDays: prev.lastLoginDate === yesterday ? prev.consecutiveDays + 1 : 1,
    lastLoginDate: todayStr,
  };
}

export function createEmptyProgress(username: string): UserProgress {
  const today = getTodayString();
  return {
    username,
    masteredKanaIds: [],
    wordStates: {},
    grammarStates: {},
    dailyStats: {
      date: today,
      wordsReviewed: 0,
      kanaReviewed: 0,
      grammarReviewed: 0,
    },
    loginTracker: {
      totalDays: 1,
      consecutiveDays: 1,
      lastLoginDate: today,
    },
  };
}

function normalizeProgress(parsed: Partial<UserProgress>, username: string): UserProgress {
  const today = getTodayString();
  const dailyStats =
    parsed.dailyStats && parsed.dailyStats.date === today
      ? {
          date: today,
          wordsReviewed: parsed.dailyStats.wordsReviewed ?? 0,
          kanaReviewed: parsed.dailyStats.kanaReviewed ?? 0,
          grammarReviewed: parsed.dailyStats.grammarReviewed ?? 0,
        }
      : { date: today, wordsReviewed: 0, kanaReviewed: 0, grammarReviewed: 0 };

  const loginTracker = advanceLoginTracker(parsed.loginTracker, today);

  return {
    username,
    masteredKanaIds: Array.isArray(parsed.masteredKanaIds) ? parsed.masteredKanaIds : [],
    wordStates: normalizeMemoryMap(parsed.wordStates),
    grammarStates: normalizeMemoryMap(parsed.grammarStates),
    dailyStats,
    loginTracker,
  };
}

export function loadCurrentUsername(): string | null {
  try {
    const val = localStorage.getItem(LOCKED_USER_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function saveLockedUsername(username: string): void {
  try {
    if (username.trim()) {
      localStorage.setItem(LOCKED_USER_KEY, username.trim());
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadUserProgress(username: string): UserProgress {
  const key = `${USER_DATA_PREFIX}${encodeURIComponent(username)}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      const fresh = createEmptyProgress(username);
      saveUserProgress(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const normalized = normalizeProgress(parsed, username);
    saveUserProgress(normalized);
    return normalized;
  } catch {
    return createEmptyProgress(username);
  }
}

function openBackupDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function mirrorToIndexedDb(progress: UserProgress): Promise<void> {
  const db = await openBackupDb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(progress, IDB_RECORD_KEY);
  } catch {
    // Ignore IDB errors
  }
}

export async function restoreFromIndexedDb(): Promise<UserProgress | null> {
  const db = await openBackupDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
      req.onsuccess = () => {
        const data = req.result as Partial<UserProgress> | undefined;
        if (data && data.username && data.username.trim()) {
          const restored = normalizeProgress(data, data.username.trim());
          saveLockedUsername(restored.username);
          saveUserProgress(restored);
          resolve(restored);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function saveUserProgress(progress: UserProgress): void {
  const key = `${USER_DATA_PREFIX}${encodeURIComponent(progress.username)}`;
  try {
    localStorage.setItem(key, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
  void mirrorToIndexedDb(progress);
}
