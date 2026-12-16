// 纯前端离线日语朗读（基于浏览器 / Android WebView 内置 SpeechSynthesis）
export function speakJapanese(text: string, rate = 0.9): boolean {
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
