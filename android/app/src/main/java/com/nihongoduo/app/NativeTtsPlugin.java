package com.nihongoduo.app;

import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.net.Uri;
import android.speech.tts.TextToSpeech;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@CapacitorPlugin(name = "NativeTts")
public class NativeTtsPlugin extends Plugin implements TextToSpeech.OnInitListener {

    private TextToSpeech tts;
    private MediaPlayer mediaPlayer;
    private boolean isReady = false;
    private boolean initFailed = false;
    private boolean hasJapaneseVoice = false;
    private String pendingText = null;
    private float pendingRate = 0.9f;
    private PluginCall pendingCall = null;

    @Override
    public void load() {
        super.load();
        initTts();
    }

    private AudioAttributes buildSpeechAudioAttributes() {
        return new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build();
    }

    private void initTts() {
        if (tts != null) {
            return;
        }
        try {
            tts = new TextToSpeech(getContext().getApplicationContext(), this);
        } catch (Exception e) {
            initFailed = true;
            isReady = false;
        }
    }

    private void releaseMediaPlayer() {
        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) {
                    mediaPlayer.stop();
                }
                mediaPlayer.reset();
                mediaPlayer.release();
            } catch (Exception ignored) {
                // Ignore cleanup errors
            }
            mediaPlayer = null;
        }
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS && tts != null) {
            try {
                tts.setAudioAttributes(buildSpeechAudioAttributes());
            } catch (Exception ignored) {
                // Fallback to default audio attributes
            }

            int langResult = tts.setLanguage(Locale.JAPAN);
            if (langResult == TextToSpeech.LANG_MISSING_DATA || langResult == TextToSpeech.LANG_NOT_SUPPORTED) {
                langResult = tts.setLanguage(Locale.JAPANESE);
            }
            hasJapaneseVoice =
                langResult != TextToSpeech.LANG_MISSING_DATA &&
                langResult != TextToSpeech.LANG_NOT_SUPPORTED;
            isReady = true;
            initFailed = false;
        } else {
            isReady = false;
            initFailed = true;
            hasJapaneseVoice = false;
        }

        if (pendingCall != null) {
            PluginCall call = pendingCall;
            String text = pendingText;
            float rate = pendingRate;
            pendingCall = null;
            pendingText = null;
            executeSpeak(text, rate, call);
        }
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        Float rateObj = call.getFloat("rate", 0.9f);
        float rate = rateObj != null ? rateObj : 0.9f;

        if (text == null || text.trim().isEmpty()) {
            JSObject res = new JSObject();
            res.put("ok", false);
            res.put("reason", "empty_text");
            call.resolve(res);
            return;
        }

        if (tts == null && !initFailed) {
            initTts();
        }

        if (!isReady && !initFailed) {
            if (pendingCall != null) {
                JSObject prev = new JSObject();
                prev.put("ok", false);
                prev.put("reason", "superseded");
                pendingCall.resolve(prev);
            }
            pendingText = text;
            pendingRate = rate;
            pendingCall = call;
            return;
        }

        executeSpeak(text, rate, call);
    }

    private void executeSpeak(String text, float rate, PluginCall call) {
        JSObject res = new JSObject();
        if (initFailed || tts == null || !isReady) {
            res.put("ok", false);
            res.put("reason", "tts_unavailable");
            call.resolve(res);
            return;
        }

        if (!hasJapaneseVoice) {
            res.put("ok", false);
            res.put("reason", "no_ja_voice");
            call.resolve(res);
            return;
        }

        try {
            releaseMediaPlayer();
            tts.stop();
            tts.setSpeechRate(Math.max(0.5f, Math.min(1.5f, rate)));
            int code = tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, UUID.randomUUID().toString());
            res.put("ok", code == TextToSpeech.SUCCESS);
            res.put("reason", code == TextToSpeech.SUCCESS ? "ok" : "speak_error");
        } catch (Exception e) {
            res.put("ok", false);
            res.put("reason", "speak_exception");
        }
        call.resolve(res);
    }

    /**
     * 使用安卓原生 MediaPlayer 播放在线兜底音频（不发送 Referer，彻底避免 WebView 防盗链拦截）
     */
    @PluginMethod
    public void playUrl(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || url.trim().isEmpty()) {
            JSObject res = new JSObject();
            res.put("ok", false);
            call.resolve(res);
            return;
        }

        getActivity().runOnUiThread(() -> {
            try {
                if (tts != null) {
                    tts.stop();
                }
                releaseMediaPlayer();

                MediaPlayer mp = new MediaPlayer();
                mediaPlayer = mp;
                mp.setAudioAttributes(buildSpeechAudioAttributes());

                Map<String, String> headers = new HashMap<>();
                headers.put("User-Agent", "Mozilla/5.0");
                mp.setDataSource(getContext(), Uri.parse(url), headers);

                final boolean[] settled = { false };

                mp.setOnPreparedListener(player -> {
                    player.start();
                    if (!settled[0]) {
                        settled[0] = true;
                        JSObject res = new JSObject();
                        res.put("ok", true);
                        call.resolve(res);
                    }
                });

                mp.setOnCompletionListener(player -> releaseMediaPlayer());

                mp.setOnErrorListener((player, what, extra) -> {
                    releaseMediaPlayer();
                    if (!settled[0]) {
                        settled[0] = true;
                        JSObject res = new JSObject();
                        res.put("ok", false);
                        call.resolve(res);
                    }
                    return true;
                });

                mp.prepareAsync();
            } catch (Exception e) {
                releaseMediaPlayer();
                JSObject res = new JSObject();
                res.put("ok", false);
                call.resolve(res);
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        releaseMediaPlayer();
        if (tts != null) {
            try {
                tts.stop();
            } catch (Exception ignored) {
                // Ignore stop errors
            }
        }
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        releaseMediaPlayer();
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {
                // Ignore shutdown errors
            }
            tts = null;
        }
        super.handleOnDestroy();
    }
}
