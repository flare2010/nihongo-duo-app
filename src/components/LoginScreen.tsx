import React, { useState } from 'react';
import { Mascot } from './Mascot';

interface LoginScreenProps {
  onLogin: (username: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onLogin(trimmed);
  };

  return (
    <div className="login-screen">
      <Mascot size={96} mood="cheer" />
      <h1 className="login-title">日语每日记</h1>
      <p className="login-subtitle">
        五十音 · 每日记单词 · 学语法 · 纯本地离线
        <br />
        V1.2 已内置 N5–N3 共 3,000 词 + 300 条语法
      </p>

      <form className="duo-card login-card" onSubmit={handleSubmit}>
        <label className="login-label" htmlFor="username-input">
          请输入你的姓名（首次输入后唯一绑定，不可切换）
        </label>
        <input
          id="username-input"
          className="duo-input"
          type="text"
          placeholder="例如：小明"
          maxLength={20}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <button
          type="submit"
          className="duo-btn duo-btn-green duo-btn-full"
          disabled={!name.trim()}
        >
          绑定并开始学习
        </button>
      </form>

      <div className="login-hint">
        学习记录永久保存在本机并支持安卓自动备份，除非彻底清除安装记录
      </div>
    </div>
  );
};
