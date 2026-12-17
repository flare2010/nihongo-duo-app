import { Capacitor, registerPlugin } from '@capacitor/core';

interface NativeTtsSpeakResult {
  ok: boolean;
  reason: string;
}

interface NativeTtsPlugin {
  speak(options: { text: string; rate?: number }): Promise<NativeTtsSpeakResult>;
  stop(): Promise<void>;
}

const NativeTts = registerPlugin<NativeTtsPlugin>('NativeTts');

type NoticeListener = (message: string | null) => void;
const listeners = new Set<NoticeListener>();
let activeAudio: HTMLAudioElement | null = null;

export function subscribeSpeechNotice(listener: NoticeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emitNotice(message: string | null): void {
  for (const fn of listeners) {
    fn(message);
  }
}

function playOnlineFallback(text: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    try {
      if (activeAudio) {
        activeAudio.pause();
        activeAudio = null;
      }
      // 有道词典日语语音接口：国内网络直连可用，适合未安装本地日语语音包的安卓机兜底
      const url = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(text)}&le=jap`;
      const audio = new Audio(url);
      activeAudio = audio;
      audio.onended = () => {
        if (activeAudio === audio) activeAudio = null;
      };
      audio.onerror = () => {
        if (activeAudio === audio) activeAudio = null;
        resolve(false);
      };
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise.then(() => resolve(true)).catch(() => resolve(false));
      } else {
        resolve(true);
      }
    } catch {
      resolve(false);
    }
  });
}

function speakWithWebSpeech(text: string, rate: number): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    utter.rate = rate;

    const voices = window.speechSynthesis.getVoices();
    const jaVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('ja')) ||
      voices.find((v) => v.name.toLowerCase().includes('japan'));
    if (jaVoice) {
      utter.voice = jaVoice;
    }

    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

/**
 * 3 级日语发声引擎：
 * 1. 安卓真机：优先调用原生 TextToSpeech（100% 离线、绕开 WebView 限制）；
 * 2. 若手机未安装系统日语语音包：有网时自动无缝兜底播放日语语音，无网时弹出设置引导；
 * 3. 桌面浏览器模拟：直接调用 Web SpeechSynthesis。
 */
export function speakJapanese(text: string, rate = 0.9): boolean {
  const clean = text.trim();
  if (!clean) return false;

  if (Capacitor.isNativePlatform()) {
    void (async () => {
      try {
        const res = await NativeTts.speak({ text: clean, rate });
        if (res && res.ok) {
          emitNotice(null);
          return;
        }
        // 原生 TTS 缺少日语语音包或不可用：先尝试联网兜底
        const onlineOk = await playOnlineFallback(clean);
        if (onlineOk) {
          emitNotice(null);
          return;
        }
        if (res?.reason === 'no_ja_voice') {
          emitNotice('未检测到手机离线日语语音包：联网可自动发声，或在手机「设置 → 文字转语音(TTS)」安装日语语音。');
        } else {
          emitNotice('当前设备语音引擎未就绪：请调大媒体音量，或在联网状态下重试。');
        }
      } catch {
        const onlineOk = await playOnlineFallback(clean);
        if (!onlineOk) {
          emitNotice('发音失败：请检查手机媒体音量或系统 TTS 语音引擎设置。');
        }
      }
    })();
    return true;
  }

  return speakWithWebSpeech(clean, rate);
}
