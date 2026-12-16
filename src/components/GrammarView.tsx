import React, { useMemo, useState } from 'react';
import { GRAMMAR_BY_LEVEL } from '../data/grammarCatalog';
import type { GrammarItem, JlptLevel, WordMemoryState } from '../types';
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

interface GrammarViewProps {
  grammarStates: Record<string, WordMemoryState>;
  todayGrammarReviewed: number;
  onAnswerGrammar: (grammarId: string, isCorrect: boolean) => void;
  onMarkMastered: (grammarId: string) => void;
  onMarkForgotten: (grammarId: string) => void;
}

const LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export const GrammarView: React.FC<GrammarViewProps> = ({
  grammarStates,
  todayGrammarReviewed,
  onAnswerGrammar,
  onMarkMastered,
  onMarkForgotten,
}) => {
  const [level, setLevel] = useState<JlptLevel>('N5');

  const [quizActive, setQuizActive] = useState(false);
  const [sessionItems, setSessionItems] = useState<GrammarItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [choices, setChoices] = useState<GrammarItem[]>([]);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [manualMark, setManualMark] = useState<'mastered' | 'forgot' | null>(null);
  const [roundCorrect, setRoundCorrect] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const activePool = GRAMMAR_BY_LEVEL[level];

  const summary = useMemo(
    () => computeLevelStats(activePool, grammarStates),
    [activePool, grammarStates]
  );

  const startSession = () => {
    if (activePool.length === 0) return;
    const picked = buildWordSession(activePool, grammarStates, 10);
    setSessionItems(picked);
    setCurrentIdx(0);
    setChoices(buildWordChoices(picked[0], activePool));
    setSelectedChoiceId(null);
    setManualMark(null);
    setRoundCorrect(0);
    setQuizDone(false);
    setQuizActive(true);
    speakJapanese(picked[0].example.jp, 0.9);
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
            {level} 语法完成一组！
          </h2>
          <p style={{ margin: '0 0 8px', color: '#3c3c3c', fontWeight: 800, fontSize: 15 }}>
            本组正确率：{roundCorrect} / {sessionItems.length}
          </p>
          <p style={{ margin: '0 0 22px', color: '#777', fontSize: 13, lineHeight: 1.5 }}>
            通过简单例句理解句型含义；
            <br />
            高频重点语法连续答对 3 遍将自动移出。
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
            <button className="duo-btn duo-btn-green duo-btn-full" onClick={startSession}>
              继续学下一组 (10条)
            </button>
            <button className="duo-btn duo-btn-outline duo-btn-full" onClick={() => setQuizActive(false)}>
              返回语法主页
            </button>
          </div>
        </div>
      );
    }

    const currentItem = sessionItems[currentIdx];
    const currentMem = getWordState(grammarStates, currentItem.id);
    const isAnswered = selectedChoiceId !== null;
    const isCorrect = selectedChoiceId === currentItem.id;
    const progressPct = Math.round(
      ((currentIdx + (isAnswered ? 1 : 0)) / sessionItems.length) * 100
    );

    const handleChoose = (opt: GrammarItem) => {
      if (isAnswered) return;
      const correct = opt.id === currentItem.id;
      setSelectedChoiceId(opt.id);
      if (correct) setRoundCorrect((c) => c + 1);
      onAnswerGrammar(currentItem.id, correct);
      speakJapanese(currentItem.example.jp, 0.9);
    };

    const handleNext = () => {
      if (currentIdx + 1 >= sessionItems.length) {
        setQuizDone(true);
      } else {
        const nextIdx = currentIdx + 1;
        setCurrentIdx(nextIdx);
        setChoices(buildWordChoices(sessionItems[nextIdx], activePool));
        setSelectedChoiceId(null);
        setManualMark(null);
        speakJapanese(sessionItems[nextIdx].example.jp, 0.9);
      }
    };

    return (
      <div className="quiz-container">
        <div className="quiz-topbar">
          <button className="quiz-close-btn" onClick={() => setQuizActive(false)} aria-label="退出语法练习">
            ✕
          </button>
          <div className="duo-progress-track">
            <div className="duo-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="quiz-counter">
            {currentIdx + 1}/{sessionItems.length}
          </div>
        </div>

        <div className="quiz-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: '#777' }}>
              结合例句，选择该语法句型的正确含义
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
                    : `${level} 语法`}
            </span>
          </div>

          {/* 以简单例句呈现语法 */}
          <div className="quiz-prompt-card" style={{ padding: '16px 14px' }}>
            <div className="grammar-pattern-chip">{currentItem.pattern}</div>
            <div className="grammar-example-lead">{currentItem.example.jp}</div>
            <div className="grammar-example-sub">{currentItem.example.kana}</div>
            <button
              className="speaker-pill"
              onClick={() => speakJapanese(currentItem.example.jp, 0.9)}
            >
              🔊 听例句发音
            </button>
          </div>

          <div className="options-grid">
            {choices.map((opt, idx) => {
              let cls = 'option-btn';
              if (isAnswered) {
                if (opt.id === currentItem.id) cls += ' correct';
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

        {isAnswered && (
          <div className={`feedback-panel ${isCorrect ? 'correct' : 'wrong'}`}>
            <div className="feedback-header">
              <div className="feedback-status">
                {isCorrect
                  ? '回答正确！'
                  : currentMem.isFocus
                    ? '已加入「高频重点语法」'
                    : `答错啦（连错 ${currentMem.wrongStreak}/${FOCUS_ENTER_WRONG_STREAK} 次将加入高频重点）`}
              </div>
              <button
                className="icon-btn-sm"
                onClick={() => speakJapanese(currentItem.example.jp, 0.9)}
                style={{ background: '#ffffff' }}
              >
                🔊 重读例句
              </button>
            </div>

            <div className="feedback-detail-box">
              <div className="feedback-kana-row">
                <span className="feedback-kana">{currentItem.pattern}</span>
                <span className="feedback-romaji">{currentItem.connection}</span>
              </div>
              <div className="feedback-meaning">含义：{currentItem.meaning}</div>
              <div className="feedback-example">
                <div className="feedback-example-jp">例句：{currentItem.example.jp}</div>
                <div className="feedback-example-kana">
                  {currentItem.example.kana} · {currentItem.example.romaji}
                </div>
                <div className="feedback-example-zh">{currentItem.example.zh}</div>
              </div>
            </div>

            <div className="memory-actions">
              <button
                className={`mem-btn ${manualMark === 'mastered' ? 'selected-mastered' : ''}`}
                onClick={() => {
                  onMarkMastered(currentItem.id);
                  setManualMark('mastered');
                }}
              >
                ✓ 已记住（减少出现）
              </button>
              <button
                className={`mem-btn ${manualMark === 'forgot' ? 'selected-forgot' : ''}`}
                onClick={() => {
                  onMarkForgotten(currentItem.id);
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
              {currentIdx + 1 >= sessionItems.length ? '完成本组' : '下一题'}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="main-scroll">
      <div style={{ fontSize: 13, fontWeight: 800, color: '#777', marginBottom: 8 }}>
        选择语法等级（JLPT N5 – N1）
      </div>
      <div className="level-pills">
        {LEVELS.map((lv) => {
          const count = GRAMMAR_BY_LEVEL[lv].length;
          return (
            <button
              key={lv}
              className={`level-pill ${level === lv ? 'active' : ''}`}
              onClick={() => setLevel(lv)}
            >
              {lv}
              <span className="level-pill-sub">{count > 0 ? `${count}条` : '待开放'}</span>
            </button>
          );
        })}
      </div>

      {activePool.length === 0 ? (
        <div className="duo-card" style={{ padding: 24, textAlign: 'center', marginTop: 12 }}>
          <Mascot size={76} mood="happy" />
          <h3 style={{ margin: '12px 0 6px', fontSize: 18, fontWeight: 900 }}>
            {level} 语法库建设中
          </h3>
          <p style={{ margin: '0 0 16px', fontSize: 13, color: '#777', lineHeight: 1.6 }}>
            当前 V1.2 已内置完整 <b>N5（80 条）</b>、<b>N4（100 条）</b> 与 <b>N3（120 条）</b> 核心语法。
            <br />
            N2–N1 语法将在后续版本陆续开放。
          </p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="duo-btn duo-btn-green" onClick={() => setLevel('N5')}>
              N5 语法
            </button>
            <button className="duo-btn duo-btn-blue" onClick={() => setLevel('N4')}>
              N4 语法
            </button>
            <button className="duo-btn duo-btn-outline" onClick={() => setLevel('N3')}>
              N3 语法
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="stats-grid">
            <div className="duo-card stat-box">
              <div className="stat-num blue">{todayGrammarReviewed}</div>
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
              <div className="stat-label">{level} 高频重点</div>
            </div>
          </div>

          <div className="duo-card" style={{ padding: 22, textAlign: 'center' }}>
            <Mascot size={80} mood="happy" />
            <h2 style={{ margin: '12px 0 6px', fontSize: 21, fontWeight: 900 }}>
              {level} 每日学语法
            </h2>
            <p style={{ margin: '0 0 18px', fontSize: 13, color: '#777', lineHeight: 1.6 }}>
              本级共 <b>{summary.total}</b> 条核心句型 · 以简单例句直观呈现
              <br />
              连续答错 3 次或标记模糊 → 进入高频重点；
              <br />
              高频重点连续答对 3 遍 → 自动移出。
            </p>
            <button className="duo-btn duo-btn-green duo-btn-full" onClick={startSession}>
              开始今日 {level} 学语法
            </button>
          </div>
        </>
      )}
    </div>
  );
};
