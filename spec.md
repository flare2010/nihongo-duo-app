# Nihongo Duo V1.0 — Product & Technical Specification

## 1. Product Goal & Strict Scope
Build a pure-frontend, offline-first Japanese learning Android App (**React + Vite + TypeScript + Capacitor Android**), runnable immediately on a local Windows PC with an interactive Android phone mockup preview (with a toggle for full-screen mobile mode) AND packaged as a standard Capacitor Android project ready for APK builds.

### Strict Exclusions (DO NOT INCLUDE)
- NO backend, NO API calls, NO cloud sync, NO user registration/password/email.
- NO leaderboards (排行榜), NO friends/social (好友/关注), NO leagues, NO shop/gems/hearts paywall, NO ads, NO streaks-pressure popups, NO extra gamification bloat.
- ONLY two learning modules: **五十音 (Kana)** and **每日记单词 (Daily Words)**.

## 2. Visual & Aesthetic Direction (Early Duolingo Style ~2015–2018)
- **Color Palette**:
  - Primary Feather Green: `#58CC02` (bottom 3D lip `#46A302`)
  - Secondary Sky Blue: `#1CB0F6` (bottom 3D lip `#1899D6`)
  - Accent Gold/Amber: `#FFC800` / `#FF9600` (progress highlights, mastery badges)
  - Correct Feedback Green: `#D7FFB8` background, `#58A700` text/button
  - Wrong Feedback Red: `#FFDFE0` background, `#EA2B2B` text/button (`#D33131` lip)
  - Canvas: crisp pure white `#FFFFFF` + soft neutral `#F7F7F7` surfaces, border `#E5E5E5`, text `#3C3C3C` and muted `#777777`.
- **Tactile Early-Duolingo UI Language**:
  - Chunky rounded cards (`border-radius: 16px`, `2px solid #E5E5E5`, `box-shadow: 0 4px 0 #E5E5E5`).
  - Tactile 3D pushable buttons (`border-bottom: 4px solid <darker-shade>`, active state translates `translateY(2px)` and shrinks bottom border).
  - Clean rounded progress bar at top of quiz sessions with glossy inner highlight stripe (classic early Duolingo progress bar).
  - Simple, friendly flat SVG mascot/owl-inspired or cute daruma/shiba study companion icon (original lightweight SVG, no external image dependencies) on login and completion screens.
  - Bottom slide-up feedback banner after choosing an answer (green for correct, red for wrong) with a full-width tactile "继续 / 下一题" button.
- **Desktop Phone-Mockup Simulation**:
  - On desktop viewports (`>= 520px`), render the app inside a realistic Android phone frame (`390×844` viewport with subtle bezel, status bar clock/battery, Android gesture bar) centered on a clean studio backdrop, with a small top-right utility toggle outside the phone frame: `手机模拟框 / 全屏视图` + `重置本地数据` (with confirmation).
  - On narrow/mobile/Capacitor WebView viewports (`< 520px`), automatically fill 100% of the screen natively without the desktop phone bezel.

## 3. Core Features & Flows

### 3.1 Local Username Login (Zero Backend)
- First launch shows a clean early-Duolingo welcome screen: mascot SVG, app title ("日语每日记 · Kana & Words"), username input (`请输入你的昵称`), and big green 3D "开始学习" button.
- Username is persisted in `localStorage`. Returning users go directly to the Home screen.
- Home top bar displays the greeting (`你好，{username}`) and a compact switch/logout button (switches user or clears username without deleting study progress unless user explicitly chooses reset).
- All progress is stored per-username in `localStorage` (JSON).

### 3.2 Simple 2-Tab Navigation
- Clean bottom navigation bar with ONLY 2 tabs (classic early Duolingo flat icon + label):
  1. **五十音** (Kana)
  2. **记单词** (Words)

### 3.3 Module 1: 五十音 (Complete Gojūon: 清音 + 浊音/半浊音)
- **Dataset**:
  - **清音 (46 chars)**: あ行 ~ わ行 + ん, each with `hiragana`, `katakana`, `romaji`, `row`, `col`, `category: 'seion'`, plus a short pronunciation tip or example word.
  - **浊音 & 半浊音 (25 chars)**: が/ざ/だ/ば行 (20) + ぱ行 (5), each with `hiragana`, `katakana`, `romaji`, `row`, `category: 'dakuon' | 'handakuon'`.
- **Two Sub-Modes**:
  1. **五十音图 (Chart & Tap-to-Speak)**:
     - Toggle tabs: `清音 (46)` / `浊音·半浊音 (25)`
     - Script toggle: `平假名` / `片假名` / `对照` (both Hiragana + Katakana visible together)
     - 5-column classic Gojūon grid (`a i u e o`). Tapping any cell plays Japanese pronunciation via Web Speech API (`speechSynthesis`, `lang = 'ja-JP'`, with graceful fallback if speechSynthesis has no Japanese voice) AND opens a clean detail card showing Hiragana, Katakana, Romaji, and a "已掌握" toggle.
  2. **五十音练习 (Quiz)**:
     - 10-question round: supports choosing script (`平假名` / `片假名` / `混合`) and scope (`清音` / `浊音·半浊音` / `全部`).
     - Shows a Kana (with speaker replay button) and 4 Romaji choices (or Romaji -> 4 Kana choices).
     - Classic Duolingo top progress bar + immediate bottom feedback banner + round completion summary.

### 3.4 Module 2: 每日记单词 (Daily Words, N5–N1 Selector, V1.0 = 100 N5 Words)
- **Difficulty Selector (N5 – N1)**:
  - Prominent level selector pills: `N5` (100词 · 可学), `N4`, `N3`, `N2`, `N1`.
  - Selecting `N4`–`N1` clearly displays a friendly "V1.0 词库建设中（当前内置 100 个 N5 核心词）" placeholder card with a quick button to switch back to N5.
- **V1.0 Dataset (`src/data/wordsN5.ts`)**:
  - Exactly **100 high-frequency, accurate JLPT N5 words** covering greetings, daily nouns, verbs, adjectives, time/numbers, and common expressions.
  - Every word object MUST contain:
    - `id: string` (`n5_001` .. `n5_100`)
    - `level: 'N5'`
    - `word: string` (Japanese kanji/standard form, e.g., `食べる`)
    - `kana: string` (Hiragana/Katakana reading, e.g., `たべる`)
    - `romaji: string` (Hepburn romaji / 拼音标注, e.g., `taberu`)
    - `meaning: string` (concise Chinese meaning, e.g., `吃`)
    - `pos: string` (part of speech in Chinese, e.g., `动词`, `名词`, `い形容词`)
    - `example: { jp: string; kana: string; romaji: string; zh: string }` (natural N5 example sentence with reading, romaji, and Chinese translation)
- **Adaptive Frequency / Memory Scheduling (`src/utils/scheduler.ts`)**:
  - Every word tracks per-user memory state:
    - `weight: number` (default `5`, clamped `[1, 20]`)
    - `mastered: boolean` (user confirmed "已记住" or consecutive correct >= 3)
    - `correctCount: number`, `wrongCount: number`, `streak: number`, `lastSeen: number`
  - **Behavioral rules**:
    - Answering **wrong** OR clicking **"还没记住 / 多练几次"**: sets `mastered = false`, `streak = 0`, increases `weight` (e.g., `+4`, capped at `20`), so the word appears much more frequently in upcoming questions/sessions.
    - Answering **correct**: increases `streak`, decreases `weight` (e.g., `-1`).
    - Clicking **"我已记住（减少出现）"** on the post-answer detail card: marks `mastered = true` and drops `weight` to minimum (`1`), drastically reducing future appearance frequency.
    - Weighted random sampling (avoiding immediate back-to-back repeat unless pool size is 1) selects questions for each daily session (e.g., 10 words per round, configurable or continuous).
- **Word Quiz Interaction Flow**:
  1. Top bar: Close (`✕`) + early-Duolingo green progress bar + current session count (`3 / 10`).
  2. Prompt card: Large Japanese word (`word`), speaker button (Web Speech `ja-JP`), and subtle level badge (`N5`). (Do NOT spoil kana/meaning before answering, unless user taps a subtle "提示假名" button? Keep it clean: show the Japanese word + speaker button; after choosing an answer, reveal everything!)
  3. 4 multiple-choice Chinese meaning options (1 correct + 3 distinct distractors from the N5 pool), styled as tactile early-Duolingo option buttons.
  4. **Post-Answer Feedback Panel (CRITICAL REQUIREMENT)**:
     - Immediately upon selecting an option, show whether it is correct (green) or wrong (red), AND clearly display:
       - **日语假名（含罗马音/拼音）**: e.g. `たべる` · `taberu`
       - **中文含义**: e.g. `吃`（动词）
       - **例句**: Japanese sentence + Kana reading + Chinese translation + speaker button to read the example sentence.
       - **记忆确认按钮**: two quick toggle buttons on the feedback panel:
         - `已记住（减少出现）`
         - `没记住（增加频率）`
       - Primary tactile button: `下一题` (or `完成本组`).
  5. **Word List / Progress Overview**:
     - On the Words home screen, show daily progress summary (`今日已学`, `已记住 / 100`, `重点复习词数`) + a big green 3D "开始今日背单词" button + a collapsible/modal "词库与掌握情况 (100词)" list where users can inspect words, filter by `全部 / 未掌握 / 已记住`, and see each word's appearance weight/status.

## 4. Technical Architecture & Capacitor Setup
- Stack: React 19 (or 18) + TypeScript + Vite + CSS (clean custom CSS with design tokens, zero fragile external CDN dependencies so it works 100% offline).
- Capacitor: install `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, configure `capacitor.config.ts` (`appId: 'com.nihongoduo.app'`, `appName: '日语每日记'`, `webDir: 'dist'`), and run `npx cap add android` + `npx cap sync android` (note: do not require local Android SDK/Gradle to succeed if not installed, just ensure the `android/` Capacitor project is cleanly generated and synced).
- Deterministic unit tests (Vitest):
  - Verify `wordsN5.ts` has **exact length === 100**, unique `id` and `word`, and every entry has non-empty `word`, `kana`, `romaji`, `meaning`, `example.jp`, `example.kana`, `example.zh`.
  - Verify `kana.ts` has **46 seion** + **25 dakuon/handakuon** = **71** entries, all unique with valid hiragana/katakana/romaji.
  - Verify `scheduler.ts`: mastered words drop weight and appear significantly less frequently than forgotten/wrong words over statistical sampling; wrong/unremembered words increase weight and appear more frequently.

## 5. Acceptance Criteria
1. `npm run test` passes 100% (Vitest unit tests for 100 N5 words, 71 Kana, and adaptive frequency scheduler).
2. `npm run build` succeeds with zero TypeScript or Vite errors.
3. Visual & interactive self-check on desktop phone-frame preview (`localhost`):
   - Login with username works and persists across reload.
   - Kana tab displays Seion (46) & Dakuon/Handakuon (25), supports Hiragana/Katakana/Both, and Kana Quiz works end-to-end.
   - Words tab has N5–N1 selector (N5 active with 100 words, N4–N1 showing V1.0 placeholder), quiz shows 4 options, and after selecting an answer clearly displays **假名 (罗马音/拼音) + 含义 + 例句** + **已记住 / 没记住** frequency controls.
   - Zero console errors, crisp early-Duolingo tactile aesthetic, no leaderboard/friends/backend bloat.
4. `capacitor.config.ts` and `android/` project exist and are synced with `dist/`.
