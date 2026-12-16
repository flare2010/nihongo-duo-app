import React, { useMemo, useState } from 'react';
import { DAKUON_ROWS, KANA_LIST, SEION_ROWS } from '../data/kana';
import type { KanaItem } from '../types';
import { speakJapanese } from '../utils/speech';
import { Mascot } from './Mascot';

interface KanaViewProps {
  masteredIds: string[];
  onToggleMastered: (kanaId: string) => void;
  onRecordKanaReview: () => void;
}

type KanaTab = 'seion' | 'dakuon';
type ScriptMode = 'hiragana' | 'katakana' | 'both';
type QuizScope = 'seion' | 'dakuon' | 'all';

interface KanaQuizQuestion {
  target: KanaItem;
  displayChar: string;
  options: KanaItem[];
}

function createKanaQuiz(scope: QuizScope, script: ScriptMode, count = 10): KanaQuizQuestion[] {
  const pool = KANA_LIST.filter((k) => {
    if (scope === 'seion') return k.category === 'seion';
    if (scope === 'dakuon') return k.category !== 'seion';
    return true;
  });

  const questions: KanaQuizQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const target = pool[Math.floor(Math.random() * pool.length)];
    const useKatakana =
      script === 'katakana' || (script === 'both' && Math.random() > 0.5);
    const displayChar = useKatakana ? target.katakana : target.hiragana;

    const usedRomaji = new Set([target.romaji]);
    const distractors: KanaItem[] = [];
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    for (const item of shuffled) {
      if (distractors.length >= 3) break;
      if (!usedRomaji.has(item.romaji)) {
        usedRomaji.add(item.romaji);
        distractors.push(item);
      }
    }
    const options = [target, ...distractors].sort(() => Math.random() - 0.5);
    questions.push({ target, displayChar, options });
  }
  return questions;
}

export const KanaView: React.FC<KanaViewProps> = ({
  masteredIds,
  onToggleMastered,
  onRecordKanaReview,
}) => {
  const [categoryTab, setCategoryTab] = useState<KanaTab>('seion');
  const [scriptMode, setScriptMode] = useState<ScriptMode>('both');
  const [selectedKana, setSelectedKana] = useState<KanaItem | null>(null);

  // Quiz state
  const [quizActive, setQuizActive] = useState(false);
  const [quizScope, setQuizScope] = useState<QuizScope>('all');
  const [questions, setQuestions] = useState<KanaQuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const masteredSet = useMemo(() => new Set(masteredIds), [masteredIds]);

  const rowsToRender = categoryTab === 'seion' ? SEION_ROWS : DAKUON_ROWS;

  const startQuiz = (scope: QuizScope) => {
    setQuizScope(scope);
    const qs = createKanaQuiz(scope, scriptMode, 10);
    setQuestions(qs);
    setCurrentIdx(0);
    setChosenId(null);
    setScore(0);
    setQuizDone(false);
    setQuizActive(true);
    if (qs[0]) {
      speakJapanese(qs[0].target.hiragana, 0.85);
    }
  };

  if (quizActive) {
    if (quizDone) {
      return (
        <div className="quiz-container" style={{ alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}>
          <Mascot size={92} mood="cheer" />
          <h2 style={{ margin: '14px 0 6px', fontSize: 24, fontWeight: 900, color: '#58CC02' }}>
            五十音练习完成！
          </h2>
          <p style={{ margin: '0 0 20px', color: '#777', fontWeight: 700 }}>
            本轮答对 {score} / {questions.length} 题
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
            <button className="duo-btn duo-btn-green duo-btn-full" onClick={() => startQuiz(quizScope)}>
              再来一组
            </button>
            <button className="duo-btn duo-btn-outline duo-btn-full" onClick={() => setQuizActive(false)}>
              返回五十音图
            </button>
          </div>
        </div>
      );
    }

    const q = questions[currentIdx];
    const isAnswered = chosenId !== null;
    const isCorrect = chosenId === q.target.id;
    const progressPct = Math.round(((currentIdx + (isAnswered ? 1 : 0)) / questions.length) * 100);

    const handleSelect = (opt: KanaItem) => {
      if (isAnswered) return;
      setChosenId(opt.id);
      onRecordKanaReview();
      if (opt.id === q.target.id) {
        setScore((s) => s + 1);
      }
      speakJapanese(q.target.hiragana, 0.85);
    };

    const handleNext = () => {
      if (currentIdx + 1 >= questions.length) {
        setQuizDone(true);
      } else {
        const nextIdx = currentIdx + 1;
        setCurrentIdx(nextIdx);
        setChosenId(null);
        speakJapanese(questions[nextIdx].target.hiragana, 0.85);
      }
    };

    return (
      <div className="quiz-container">
        <div className="quiz-topbar">
          <button className="quiz-close-btn" onClick={() => setQuizActive(false)} aria-label="退出练习">
            ✕
          </button>
          <div className="duo-progress-track">
            <div className="duo-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="quiz-counter">
            {currentIdx + 1}/{questions.length}
          </div>
        </div>

        <div className="quiz-body">
          <div style={{ fontSize: 14, fontWeight: 800, color: '#777', marginBottom: 10 }}>
            选择这个假名对应的读音（罗马音）
          </div>

          <div className="quiz-prompt-card">
            <div className="quiz-word-main" style={{ fontSize: 54 }}>
              {q.displayChar}
            </div>
            <button
              className="speaker-pill"
              onClick={() => speakJapanese(q.target.hiragana, 0.85)}
            >
              🔊 听发音
            </button>
          </div>

          <div className="options-grid-2col">
            {q.options.map((opt, idx) => {
              let cls = 'option-btn';
              if (isAnswered) {
                if (opt.id === q.target.id) cls += ' correct';
                else if (opt.id === chosenId) cls += ' wrong';
              }
              return (
                <button
                  key={opt.id}
                  className={cls}
                  disabled={isAnswered}
                  onClick={() => handleSelect(opt)}
                  style={{ justifyContent: 'center', fontSize: 20, padding: '16px 12px' }}
                >
                  <span className="option-index">{idx + 1}</span>
                  <span>{opt.romaji}</span>
                </button>
              );
            })}
          </div>
        </div>

        {isAnswered && (
          <div className={`feedback-panel ${isCorrect ? 'correct' : 'wrong'}`}>
            <div className="feedback-header">
              <div className="feedback-status">{isCorrect ? '回答正确！' : '答错啦，记一下：'}</div>
              <div style={{ fontSize: 13, fontWeight: 800 }}>
                {q.target.hiragana} / {q.target.katakana} · {q.target.romaji}
              </div>
            </div>
            <div style={{ fontSize: 12, color: '#555', marginBottom: 10 }}>
              示例词：{q.target.sample}
            </div>
            <button
              className={`duo-btn duo-btn-full ${isCorrect ? 'duo-btn-green' : 'duo-btn-red'}`}
              onClick={handleNext}
            >
              {currentIdx + 1 >= questions.length ? '查看成绩' : '下一题'}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="main-scroll">
      {/* 顶部进度与练习入口 */}
      <div className="duo-card" style={{ padding: 14, marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 900 }}>完整五十音</div>
            <div style={{ fontSize: 12, color: '#777', fontWeight: 700 }}>
              已掌握 {masteredIds.length} / {KANA_LIST.length}（点击任意假名发声）
            </div>
          </div>
          <button
            className="duo-btn duo-btn-green"
            style={{ padding: '9px 14px', fontSize: 13 }}
            onClick={() => startQuiz(categoryTab === 'seion' ? 'seion' : 'dakuon')}
          >
            开始测验
          </button>
        </div>

        {/* 清音 / 浊音半浊音切换 */}
        <div className="segment-row" style={{ marginBottom: 8 }}>
          <button
            className={`seg-btn ${categoryTab === 'seion' ? 'active-green' : ''}`}
            onClick={() => setCategoryTab('seion')}
          >
            清音 (46)
          </button>
          <button
            className={`seg-btn ${categoryTab === 'dakuon' ? 'active-green' : ''}`}
            onClick={() => setCategoryTab('dakuon')}
          >
            浊音·半浊音 (25)
          </button>
        </div>

        {/* 平假名 / 片假名 / 对照切换 */}
        <div className="segment-row" style={{ marginBottom: 0 }}>
          <button
            className={`seg-btn ${scriptMode === 'both' ? 'active' : ''}`}
            onClick={() => setScriptMode('both')}
          >
            平/片对照
          </button>
          <button
            className={`seg-btn ${scriptMode === 'hiragana' ? 'active' : ''}`}
            onClick={() => setScriptMode('hiragana')}
          >
            平假名
          </button>
          <button
            className={`seg-btn ${scriptMode === 'katakana' ? 'active' : ''}`}
            onClick={() => setScriptMode('katakana')}
          >
            片假名
          </button>
        </div>
      </div>

      {/* 五十音 5 列元音表头 */}
      <div className="kana-col-headers">
        <span>a</span>
        <span>i</span>
        <span>u</span>
        <span>e</span>
        <span>o</span>
      </div>

      {/* 按行渲染五十音表 */}
      {rowsToRender.map((rowName) => {
        const rowItems = KANA_LIST.filter((k) => k.row === rowName);
        return (
          <div key={rowName} className="kana-grid">
            {[0, 1, 2, 3, 4].map((colIdx) => {
              const item = rowItems.find((k) => k.col === colIdx);
              if (!item) {
                return <div key={colIdx} className="kana-cell empty" />;
              }
              const isMastered = masteredSet.has(item.id);
              return (
                <button
                  key={item.id}
                  className={`kana-cell ${isMastered ? 'mastered' : ''}`}
                  onClick={() => {
                    speakJapanese(item.hiragana, 0.85);
                    setSelectedKana(item);
                  }}
                >
                  {isMastered && <span className="kana-check-dot" />}
                  <div className="kana-char-main">
                    {scriptMode === 'hiragana' && item.hiragana}
                    {scriptMode === 'katakana' && item.katakana}
                    {scriptMode === 'both' && (
                      <>
                        {item.hiragana}
                        <span className="kana-char-sub">{item.katakana}</span>
                      </>
                    )}
                  </div>
                  <div className="kana-romaji">{item.romaji}</div>
                </button>
              );
            })}
          </div>
        );
      })}

      {/* 底部弹窗：单个假名详情 */}
      {selectedKana && (
        <div className="sheet-backdrop" onClick={() => setSelectedKana(null)}>
          <div className="sheet-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 800, color: '#777' }}>
                {selectedKana.row} ·{' '}
                {selectedKana.category === 'seion'
                  ? '清音'
                  : selectedKana.category === 'dakuon'
                    ? '浊音'
                    : '半浊音'}
              </span>
              <button className="quiz-close-btn" onClick={() => setSelectedKana(null)}>
                ✕
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', marginBottom: 14 }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 44, fontWeight: 900 }}>{selectedKana.hiragana}</div>
                <div style={{ fontSize: 12, color: '#777', fontWeight: 700 }}>平假名</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 44, fontWeight: 900, color: '#1899D6' }}>{selectedKana.katakana}</div>
                <div style={{ fontSize: 12, color: '#777', fontWeight: 700 }}>片假名</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 28, fontWeight: 900, color: '#58CC02' }}>{selectedKana.romaji}</div>
                <div style={{ fontSize: 12, color: '#777', fontWeight: 700 }}>罗马音</div>
              </div>
            </div>

            <div
              style={{
                background: '#f7f7f7',
                borderRadius: 12,
                padding: '10px 12px',
                fontSize: 13,
                fontWeight: 700,
                marginBottom: 14,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>记忆词：{selectedKana.sample}</span>
              <button
                className="speaker-pill"
                style={{ marginTop: 0, padding: '4px 10px', fontSize: 12 }}
                onClick={() => speakJapanese(selectedKana.hiragana, 0.85)}
              >
                🔊 朗读
              </button>
            </div>

            <button
              className={`duo-btn duo-btn-full ${
                masteredSet.has(selectedKana.id) ? 'duo-btn-outline' : 'duo-btn-green'
              }`}
              onClick={() => onToggleMastered(selectedKana.id)}
            >
              {masteredSet.has(selectedKana.id) ? '已掌握（点击取消标记）' : '标记为已掌握'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
