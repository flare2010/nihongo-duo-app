import React from 'react';
import type { SplashSummary } from '../utils/splash';
import { Mascot } from './Mascot';

interface SplashModalProps {
  username: string;
  summary: SplashSummary;
  onDismiss: () => void;
}

export const SplashModal: React.FC<SplashModalProps> = ({
  username,
  summary,
  onDismiss,
}) => {
  return (
    <div className="splash-overlay" role="dialog" aria-modal="true" aria-label="学习成就提示">
      <div className="duo-card splash-card">
        <Mascot size={88} mood="cheer" />
        <div className="splash-greeting">欢迎回来，{username}！</div>
        {summary.highestLevelLabel && (
          <div className="splash-level-tag">
            高阶突破 · {summary.highestLevelLabel} 优先播报
          </div>
        )}
        <h2 className="splash-headline">{summary.headline}</h2>
        <p className="splash-subline">{summary.subline}</p>

        <div className="splash-metrics">
          <div className="splash-metric-pill">
            <div className="splash-metric-val">{summary.totalDays} 天</div>
            <div className="splash-metric-lbl">累计学习</div>
          </div>
          <div className="splash-metric-pill">
            <div className="splash-metric-val">{summary.consecutiveDays} 天</div>
            <div className="splash-metric-lbl">连续登录</div>
          </div>
          <div className="splash-metric-pill">
            <div className="splash-metric-val">{summary.totalMasteredWords} 词</div>
            <div className="splash-metric-lbl">已记单词</div>
          </div>
        </div>

        <button className="duo-btn duo-btn-green duo-btn-full" onClick={onDismiss}>
          开始今日学习
        </button>
      </div>
    </div>
  );
};
