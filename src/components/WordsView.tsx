import React, { useMemo, useState } from 'react';
import { WORDS_BY_LEVEL } from '../data/wordsCatalog';
import type { JlptLevel, WordItem, WordMemoryState } from '../types';
import {
  buildWordChoices,
  buildWordSession,
  computeLevelStats,
  FOCUS_ENTER_WRONG_STREAK,
  FOCUS_EXIT_CORRECT_STREAK,
  getWordState,
} from '../utils/scheduler';
import { speakJapanese } from '../utils/speech';
import { Mascot } from './Mascot';

interface WordsViewProps {
  wordStates: Record<string, WordMemoryState>;
  todayWordsReviewed: number;
  onAnswerWord: (wordId: string, isCorrect: boolean) => void;
  onMarkMastered: (wordId: string) => void;
  onMarkForgotten: (wordId: string) => void;
}

const LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export const WordsView: React.FC<WordsViewProps> = ({
  wordStates,
  todayWordsReviewed,
  onAnswerWord,
  onMarkMastered,
  onMarkForgotten,
}) => {
  const [level, setLevel] = useState<JlptLevel>('N5');

  // Quiz state
  const [quizActive, setQuizActive] = useState(false);
  const [sessionWords, setSessionWords] = useState<WordItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [choices, setChoices] = useState<WordItem[]>([]);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [manualMark, setManualMark] = useState<'mastered' | 'forgot' | null>(null);
  const [roundCorrect, setRoundCorrect] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const activePool = WORDS_BY_LEVEL[level];

  const summary = useMemo(
    () => computeLevelStats(activePool, wordStates),
    [activePool, wordStates]
  );

  const startSession = () => {
    if (activePool.length === 0) return;
    const picked = buildWordSession(activePool, wordStates, 10);
    setSessionWords(picked);
    setCurrentIdx(0);
    setChoices(buildWordChoices(picked[0], activePool));
    setSelectedChoiceId(null);
    setManualMark(null);
    setRoundCorrect(0);
    setQuizDone(false);
    setQuizActive(true);
    speakJapanese(picked[0].word, 0.9);
  };

  if (quizActive) {
    if (quizDone) {
      return (
        <div
          className="quiz-container"
          style={{ alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}
        >
          <Mascot size={96} mood="cheer" />
          <h2 style={{ margin: '14px 0 6px', fontSize: 24, fontWeight: 900, color: '#58CC02' }}>
            {level} 单词完成一组！
          </h2>
          <p style={{ margin: '0 0 8px', color: '#3c3c3c', fontWeight: 800, fontSize: 15 }}>
            本组正确率：{roundCorrect} / {sessionWords.length}
          </p>
          <p style={{ margin: '0 0 22px', color: '#777', fontSize: 13, lineHeight: 1.5 }}>
            连续答错 3 次或标记「记忆模糊」的词会加入高频重点词；
            <br />
            高频重点词连续答对 3 遍将自动移出。
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
            <button className="duo-btn duo-btn-green duo-btn-full" onClick={startSession}>
              继续背下一组 (10词)
            </button>
            <button className="duo-btn duo-btn-outline duo-btn-full" onClick={() => setQuizActive(false)}>
              返回单词主页
            </button>
          </div>
        </div>
      );
    }

    const currentWord = sessionWords[currentIdx];
    const currentMem = getWordState(wordStates, currentWord.id);
    const isAnswered = selectedChoiceId !== null;
    const isCorrect = selectedChoiceId === currentWord.id;
    const progressPct = Math.round(
      ((currentIdx + (isAnswered ? 1 : 0)) / sessionWords.length) * 100
    );

    const handleChoose = (opt: WordItem) => {
      if (isAnswered) return;
      const correct = opt.id === currentWord.id;
      setSelectedChoiceId(opt.id);
      if (correct) setRoundCorrect((c) => c + 1);
      onAnswerWord(currentWord.id, correct);
      speakJapanese(currentWord.word, 0.9);
    };

    const handleNext = () => {
      if (currentIdx + 1 >= sessionWords.length) {
        setQuizDone(true);
      } else {
        const nextIdx = currentIdx + 1;
        setCurrentIdx(nextIdx);
        setChoices(buildWordChoices(sessionWords[nextIdx], activePool));
        setSelectedChoiceId(null);
        setManualMark(null);
        speakJapanese(sessionWords[nextIdx].word, 0.9);
      }
    };

    return (
      <div className="quiz-container">
        <div className="quiz-topbar">
          <button className="quiz-close-btn" onClick={() => setQuizActive(false)} aria-label="退出背词">
            ✕
          </button>
          <div className="duo-progress-track">
            <div className="duo-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="quiz-counter">
            {currentIdx + 1}/{sessionWords.length}
          </div>
        </div>

        <div className="quiz-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 14, fontWeight: 800, color: '#777' }}>
              选择该日语单词的正确含义
            </span>
            <span
              className={`freq-badge ${
                currentMem.isFocus
                  ? 'freq-high'
                  : currentMem.mastered
                    ? 'freq-mastered'
                    : 'freq-normal'
              }`}
            >
              {currentMem.isFocus
                ? `高频重点 · 连对 ${currentMem.streak}/${FOCUS_EXIT_CORRECT_STREAK}`
                : currentMem.mastered
                  ? '已记住 · 低频'
                  : currentMem.wrongStreak > 0
                    ? `${level} · 连错 ${currentMem.wrongStreak}/${FOCUS_ENTER_WRONG_STREAK}`
                    : `${level} · 权重 ${currentMem.weight}`}
            </span>
          </div>

          <div className="quiz-prompt-card">
            <div className="quiz-word-main">{currentWord.word}</div>
            <button
              className="speaker-pill"
              onClick={() => speakJapanese(currentWord.word, 0.9)}
            >
              🔊 播放发音
            </button>
          </div>

          <div className="options-grid">
            {choices.map((opt, idx) => {
              let cls = 'option-btn';
              if (isAnswered) {
                if (opt.id === currentWord.id) cls += ' correct';
                else if (opt.id === selectedChoiceId) cls += ' wrong';
              }
              return (
                <button
                  key={opt.id}
                  className={cls}
                  disabled={isAnswered}
                  onClick={() => handleChoose(opt)}
                >
                  <span className="option-index">{idx + 1}</span>
                  <span>{opt.meaning}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 选出答案后：显示日语假名（拼音/罗马音）、含义、例句，以及记忆频率确认按钮 */}
        {isAnswered && (
          <div className={`feedback-panel ${isCorrect ? 'correct' : 'wrong'}`}>
            <div className="feedback-header">
              <div className="feedback-status">
                {isCorrect
                  ? '回答正确！'
                  : currentMem.isFocus
                    ? '已加入「高频重点词」'
                    : `答错啦（连错 ${currentMem.wrongStreak}/${FOCUS_ENTER_WRONG_STREAK} 次将加入高频重点词）`}
              </div>
              <button
                className="icon-btn-sm"
                onClick={() => speakJapanese(currentWord.example.jp, 0.9)}
                style={{ background: '#ffffff' }}
              >
                🔊 读例句
              </button>
            </div>

            <div className="feedback-detail-box">
              <div className="feedback-kana-row">
                <span className="feedback-kana">
                  {currentWord.word}（{currentWord.kana}）
                </span>
                <span className="feedback-romaji">{currentWord.romaji}</span>
                <span className="feedback-pos">{currentWord.pos}</span>
              </div>
              <div className="feedback-meaning">含义：{currentWord.meaning}</div>
              <div className="feedback-example">
                <div className="feedback-example-jp">例句：{currentWord.example.jp}</div>
                <div className="feedback-example-kana">
                  {currentWord.example.kana} · {currentWord.example.romaji}
                </div>
                <div className="feedback-example-zh">{currentWord.example.zh}</div>
              </div>
            </div>

            <div className="memory-actions">
              <button
                className={`mem-btn ${manualMark === 'mastered' ? 'selected-mastered' : ''}`}
                onClick={() => {
                  onMarkMastered(currentWord.id);
                  setManualMark('mastered');
                }}
              >
                ✓ 已记住（减少出现）
              </button>
              <button
                className={`mem-btn ${manualMark === 'forgot' ? 'selected-forgot' : ''}`}
                onClick={() => {
                  onMarkForgotten(currentWord.id);
                  setManualMark('forgot');
                }}
              >
                ↺ 记忆模糊（加入高频）
              </button>
            </div>

            <button
              className={`duo-btn duo-btn-full ${isCorrect ? 'duo-btn-green' : 'duo-btn-red'}`}
              onClick={handleNext}
            >
              {currentIdx + 1 >= sessionWords.length ? '完成本组' : '下一题'}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="main-scroll">
      {/* 难度选择器 N5 - N1 */}
      <div style={{ fontSize: 13, fontWeight: 800, color: '#777', marginBottom: 8 }}>
        选择日语等级（JLPT N5 – N1）
      </div>
      <div className="level-pills">
        {LEVELS.map((lv) => {
          const count = WORDS_BY_LEVEL[lv].length;
          return (
            <button
              key={lv}
              className={`level-pill ${level === lv ? 'active' : ''}`}
              onClick={() => setLevel(lv)}
            >
              {lv}
              <span className="level-pill-sub">{count > 0 ? `${count}词` : '待开放'}</span>
            </button>
          );
        })}
      </div>

      {activePool.length === 0 ? (
        <div className="duo-card" style={{ padding: 24, textAlign: 'center', marginTop: 12 }}>
          <Mascot size={76} mood="happy" />
          <h3 style={{ margin: '12px 0 6px', fontSize: 18, fontWeight: 900 }}>
            {level} 词库建设中
          </h3>
          <p style={{ margin: '0 0 16px', fontSize: 13, color: '#777', lineHeight: 1.6 }}>
            当前 V1.2 已内置完整 <b>N5（800 词）</b>、<b>N4（700 词）</b> 与 <b>N3（1,500 词）</b>，共 3,000 词。
            <br />
            N2–N1 词库将在后续版本陆续上线。
          </p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="duo-btn duo-btn-green" onClick={() => setLevel('N5')}>
              N5 (800词)
            </button>
            <button className="duo-btn duo-btn-blue" onClick={() => setLevel('N4')}>
              N4 (700词)
            </button>
            <button className="duo-btn duo-btn-outline" onClick={() => setLevel('N3')}>
              N3 (1500词)
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 当前层级学习进度概览 */}
          <div className="stats-grid">
            <div className="duo-card stat-box">
              <div className="stat-num blue">{todayWordsReviewed}</div>
              <div className="stat-label">今日已练</div>
            </div>
            <div className="duo-card stat-box">
              <div className="stat-num green">
                {summary.mastered}/{summary.total}
              </div>
              <div className="stat-label">{level} 已记住</div>
            </div>
            <div className="duo-card stat-box">
              <div className="stat-num amber">{summary.focusCount}</div>
              <div className="stat-label">{level} 高频重点词</div>
            </div>
          </div>

          {/* 主行动卡片 */}
          <div className="duo-card" style={{ padding: 22, textAlign: 'center' }}>
            <Mascot size={80} mood="happy" />
            <h2 style={{ margin: '12px 0 6px', fontSize: 21, fontWeight: 900 }}>
              {level} 每日记单词
            </h2>
            <p style={{ margin: '0 0 18px', fontSize: 13, color: '#777', lineHeight: 1.6 }}>
              本级共 <b>{summary.total}</b> 词 · 每组 10 词
              <br />
              连续答错 3 次或标记模糊 → 进入高频重点词；
              <br />
              高频重点词连续答对 3 遍 → 自动移出。
            </p>
            <button className="duo-btn duo-btn-green duo-btn-full" onClick={startSession}>
              开始今日 {level} 背单词
            </button>
          </div>
        </>
      )}
    </div>
  );
};
