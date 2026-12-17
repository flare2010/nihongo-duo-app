import { Capacitor, registerPlugin } from '@capacitor/core';

interface NativeTtsSpeakResult {
  ok: boolean;
  reason?: string;
}

interface NativeTtsPlugin {
  speak(options: { text: string; rate?: number }): Promise<NativeTtsSpeakResult>;
  playUrl(options: { url: string }): Promise<NativeTtsSpeakResult>;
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

function isSentenceText(text: string): boolean {
  return text.length > 8 || /[。、？！?!\s]/.test(text);
}

function buildFallbackUrls(text: string): string[] {
  const encoded = encodeURIComponent(text);
  const baiduUrl = `https://fanyi.baidu.com/gettts?lan=jp&text=${encoded}&spd=3&source=web`;
  const youdaoUrl = `https://dict.youdao.com/dictvoice?audio=${encoded}&le=jap`;

  // 整句例句优先用百度（有道 dictvoice 对整句返回 500）；单个单词/假名优先用有道高音质，百度兜底
  return isSentenceText(text) ? [baiduUrl, youdaoUrl] : [youdaoUrl, baiduUrl];
}

function playHtmlAudioUrl(url: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    try {
      if (activeAudio) {
        activeAudio.pause();
        activeAudio = null;
      }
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

async function playOnlineFallback(text: string, useNativePlayer: boolean): Promise<boolean> {
  const urls = buildFallbackUrls(text);
  for (const url of urls) {
    if (useNativePlayer) {
      try {
        const res = await NativeTts.playUrl({ url });
        if (res && res.ok) return true;
      } catch {
        // Continue to next URL or HTML audio fallback
      }
    }
    const htmlOk = await playHtmlAudioUrl(url);
    if (htmlOk) return true;
  }
  return false;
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
 * 2. 若手机未安装系统日语语音包：通过安卓原生 MediaPlayer 播放在线兜底音频
 *    （单词优先有道、整句例句优先百度，无 Referer 拦截）；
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
        const onlineOk = await playOnlineFallback(clean, true);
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
        const onlineOk = await playOnlineFallback(clean, true);
        if (!onlineOk) {
          emitNotice('发音失败：请检查手机媒体音量或系统 TTS 语音引擎设置。');
        }
      }
    })();
    return true;
  }

  return speakWithWebSpeech(clean, rate);
}
