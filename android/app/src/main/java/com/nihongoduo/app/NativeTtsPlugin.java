package com.nihongoduo.app;

import android.media.AudioAttributes;
import android.speech.tts.TextToSpeech;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import java.util.UUID;

@CapacitorPlugin(name = "NativeTts")
public class NativeTtsPlugin extends Plugin implements TextToSpeech.OnInitListener {

    private TextToSpeech tts;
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

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS && tts != null) {
            try {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build();
                tts.setAudioAttributes(attrs);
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

    @PluginMethod
    public void stop(PluginCall call) {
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
