import React, { useEffect, useMemo, useState } from 'react';
import { GrammarView } from './components/GrammarView';
import { KanaView } from './components/KanaView';
import { LoginScreen } from './components/LoginScreen';
import { SplashModal } from './components/SplashModal';
import { WordsView } from './components/WordsView';
import { WORDS_BY_LEVEL } from './data/wordsCatalog';
import type { UserProgress } from './types';
import {
  markWordForgotten,
  markWordMastered,
  recordWordAnswer,
} from './utils/scheduler';
import { buildSplashSummary } from './utils/splash';
import { subscribeSpeechNotice } from './utils/speech';
import {
  getTodayString,
  loadCurrentUsername,
  loadUserProgress,
  restoreFromIndexedDb,
  saveLockedUsername,
  saveUserProgress,
} from './utils/storage';

type AppTab = 'kana' | 'words' | 'grammar';

export const App: React.FC = () => {
  const [username, setUsername] = useState<string | null>(() => loadCurrentUsername());
  const [progress, setProgress] = useState<UserProgress | null>(() => {
    const u = loadCurrentUsername();
    return u ? loadUserProgress(u) : null;
  });
  const [hydrating, setHydrating] = useState<boolean>(() => !loadCurrentUsername());
  const [showSplash, setShowSplash] = useState<boolean>(() => Boolean(loadCurrentUsername()));
  const [activeTab, setActiveTab] = useState<AppTab>('words');
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [phoneFrameMode, setPhoneFrameMode] = useState<boolean>(true);
  const [clockText, setClockText] = useState<string>(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  // 若 localStorage 被部分清理，尝试从 IndexedDB 自动恢复唯一使用者与记录
  useEffect(() => {
    if (username) {
      setHydrating(false);
      return;
    }
    let cancelled = false;
    void restoreFromIndexedDb().then((restored) => {
      if (cancelled) return;
      if (restored) {
        setUsername(restored.username);
        setProgress(restored);
        setShowSplash(true);
      }
      setHydrating(false);
    });
    return () => {
      cancelled = true;
    };
  }, [username]);

  useEffect(() => {
    return subscribeSpeechNotice((msg) => setSpeechNotice(msg));
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const d = new Date();
      setClockText(
        `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      );
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const splashSummary = useMemo(() => {
    if (!progress) return null;
    return buildSplashSummary(progress, WORDS_BY_LEVEL);
  }, [progress]);

  const updateProgress = (updater: (prev: UserProgress) => UserProgress) => {
    setProgress((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveUserProgress(next);
      return next;
    });
  };

  const handleLogin = (name: string) => {
    saveLockedUsername(name);
    const loaded = loadUserProgress(name);
    setUsername(name);
    setProgress(loaded);
    setShowSplash(true);
  };

  const handleToggleKanaMastered = (kanaId: string) => {
    updateProgress((prev) => {
      const exists = prev.masteredKanaIds.includes(kanaId);
      const nextIds = exists
        ? prev.masteredKanaIds.filter((id) => id !== kanaId)
        : [...prev.masteredKanaIds, kanaId];
      return { ...prev, masteredKanaIds: nextIds };
    });
  };

  const handleRecordKanaReview = () => {
    const today = getTodayString();
    updateProgress((prev) => {
      const stats =
        prev.dailyStats.date === today
          ? prev.dailyStats
          : { date: today, wordsReviewed: 0, kanaReviewed: 0, grammarReviewed: 0 };
      return {
        ...prev,
        dailyStats: { ...stats, kanaReviewed: stats.kanaReviewed + 1 },
      };
    });
  };

  const handleAnswerWord = (wordId: string, isCorrect: boolean) => {
    const today = getTodayString();
    updateProgress((prev) => {
      const stats =
        prev.dailyStats.date === today
          ? prev.dailyStats
          : { date: today, wordsReviewed: 0, kanaReviewed: 0, grammarReviewed: 0 };
      return {
        ...prev,
        wordStates: {
          ...prev.wordStates,
          [wordId]: recordWordAnswer(prev.wordStates[wordId], isCorrect),
        },
        dailyStats: { ...stats, wordsReviewed: stats.wordsReviewed + 1 },
      };
    });
  };

  const handleMarkWordMastered = (wordId: string) => {
    updateProgress((prev) => ({
      ...prev,
      wordStates: {
        ...prev.wordStates,
        [wordId]: markWordMastered(prev.wordStates[wordId]),
      },
    }));
  };

  const handleMarkWordForgotten = (wordId: string) => {
    updateProgress((prev) => ({
      ...prev,
      wordStates: {
        ...prev.wordStates,
        [wordId]: markWordForgotten(prev.wordStates[wordId]),
      },
    }));
  };

  const handleAnswerGrammar = (grammarId: string, isCorrect: boolean) => {
    const today = getTodayString();
    updateProgress((prev) => {
      const stats =
        prev.dailyStats.date === today
          ? prev.dailyStats
          : { date: today, wordsReviewed: 0, kanaReviewed: 0, grammarReviewed: 0 };
      return {
        ...prev,
        grammarStates: {
          ...prev.grammarStates,
          [grammarId]: recordWordAnswer(prev.grammarStates[grammarId], isCorrect),
        },
        dailyStats: { ...stats, grammarReviewed: stats.grammarReviewed + 1 },
      };
    });
  };

  const handleMarkGrammarMastered = (grammarId: string) => {
    updateProgress((prev) => ({
      ...prev,
      grammarStates: {
        ...prev.grammarStates,
        [grammarId]: markWordMastered(prev.grammarStates[grammarId]),
      },
    }));
  };

  const handleMarkGrammarForgotten = (grammarId: string) => {
    updateProgress((prev) => ({
      ...prev,
      grammarStates: {
        ...prev.grammarStates,
        [grammarId]: markWordForgotten(prev.grammarStates[grammarId]),
      },
    }));
  };

  return (
    <div className={`desktop-stage ${phoneFrameMode ? '' : 'fullscreen-mode'}`}>
      {phoneFrameMode ? (
        <div className="stage-toolbar">
          <span className="stage-toolbar-badge">
            <span className="stage-toolbar-dot" />
            Android 手机本地模拟 · V1.3.1
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className="stage-toolbar-btn"
              onClick={() => setPhoneFrameMode(false)}
            >
              全屏视图
            </button>
          </div>
        </div>
      ) : (
        <button
          className="floating-frame-toggle"
          onClick={() => setPhoneFrameMode(true)}
        >
          手机模拟框
        </button>
      )}

      <div className="phone-bezel">
        <div className="phone-screen">
          <div className="android-statusbar">
            <span>{clockText}</span>
            <span className="android-camera-dot" />
            <span>离线 · 100%</span>
          </div>

          <div className="app-body">
            {hydrating ? null : !username || !progress ? (
              <LoginScreen onLogin={handleLogin} />
            ) : (
              <>
                <header className="top-header">
                  <div className="header-brand">
                    <span className="header-title">日语每日记</span>
                  </div>
                  <div className="header-user-area">
                    <span className="user-pill" title={username}>
                      {username}
                    </span>
                  </div>
                </header>

                {speechNotice && (
                  <div className="speech-notice-bar">
                    <span>{speechNotice}</span>
                    <button
                      className="speech-notice-close"
                      onClick={() => setSpeechNotice(null)}
                      aria-label="关闭提示"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {activeTab === 'kana' && (
                  <KanaView
                    masteredIds={progress.masteredKanaIds}
                    onToggleMastered={handleToggleKanaMastered}
                    onRecordKanaReview={handleRecordKanaReview}
                  />
                )}

                {activeTab === 'words' && (
                  <WordsView
                    wordStates={progress.wordStates}
                    todayWordsReviewed={progress.dailyStats.wordsReviewed}
                    onAnswerWord={handleAnswerWord}
                    onMarkMastered={handleMarkWordMastered}
                    onMarkForgotten={handleMarkWordForgotten}
                  />
                )}

                {activeTab === 'grammar' && (
                  <GrammarView
                    grammarStates={progress.grammarStates}
                    todayGrammarReviewed={progress.dailyStats.grammarReviewed}
                    onAnswerGrammar={handleAnswerGrammar}
                    onMarkMastered={handleMarkGrammarMastered}
                    onMarkForgotten={handleMarkGrammarForgotten}
                  />
                )}

                <nav className="bottom-nav" aria-label="主导航">
                  <button
                    className={`bottom-nav-item ${activeTab === 'kana' ? 'active' : ''}`}
                    onClick={() => setActiveTab('kana')}
                  >
                    <span className="nav-icon-badge">あ</span>
                    <span>五十音</span>
                  </button>
                  <button
                    className={`bottom-nav-item ${activeTab === 'words' ? 'active' : ''}`}
                    onClick={() => setActiveTab('words')}
                  >
                    <span className="nav-icon-badge">単</span>
                    <span>记单词</span>
                  </button>
                  <button
                    className={`bottom-nav-item ${activeTab === 'grammar' ? 'active' : ''}`}
                    onClick={() => setActiveTab('grammar')}
                  >
                    <span className="nav-icon-badge">文</span>
                    <span>学语法</span>
                  </button>
                </nav>

                {showSplash && splashSummary && (
                  <SplashModal
                    username={username}
                    summary={splashSummary}
                    onDismiss={() => setShowSplash(false)}
                  />
                )}
              </>
            )}
          </div>

          <div className="android-gesture-bar">
            <div className="android-gesture-pill" />
          </div>
        </div>
      </div>
    </div>
  );
};
