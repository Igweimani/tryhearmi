/**
 * Text-to-speech for HearMi.
 *
 * Mobile strategy (CRITICAL):
 *  Mobile browsers (Safari, Chrome) require speechSynthesis.speak() to be called
 *  synchronously within the user gesture call stack. Any await before speak()
 *  breaks this requirement and causes silent failures.
 *
 *  Therefore on mobile: skip OpenAI entirely, call browserSpeak() synchronously.
 *  On desktop: try OpenAI first, fall back to browser if it fails or times out.
 */

import { supabase } from "@/integrations/supabase/client";

/** Detect mobile browsers (iOS Safari, Android Chrome, etc.) */
function isMobileDevice(): boolean {
  const ua = navigator.userAgent;
  const mobile = /Android|iPhone|iPad|iPod|Mobile|CriOS|FxiOS/i.test(ua);
  console.log("[TTS] Mobile device detected:", mobile, "| UA:", ua.substring(0, 80));
  return mobile;
}

/**
 * Main entry point. Called directly from the Speak button tap handler.
 * On mobile: browserSpeak() is called synchronously (no awaits before speak).
 * On desktop: OpenAI first, browser fallback.
 *
 * NOTE: This function must be called directly from a user gesture handler.
 * Do NOT call it from inside a setTimeout, Promise chain, or effect.
 */
export function speakText(text: string): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return Promise.resolve();

  if (isMobileDevice()) {
    console.log("[TTS] Mobile path → using browser speechSynthesis directly");
    // On mobile, call speak() synchronously within the user gesture.
    // browserSpeak starts speech immediately, then resolves when done.
    return browserSpeak(trimmed);
  }

  // Desktop: try OpenAI, fall back to browser
  console.log("[TTS] Desktop path → trying OpenAI first");
  return desktopSpeakWithFallback(trimmed);
}

/** Desktop: race OpenAI TTS against a 3-second timeout, then browser fallback */
async function desktopSpeakWithFallback(text: string): Promise<void> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    const fetchPromise = fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/text-to-speech`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({ text }),
      }
    );

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("TTS_TIMEOUT")), 3000)
    );

    let response: Response;
    try {
      response = await Promise.race([fetchPromise, timeoutPromise]);
    } catch (e) {
      console.warn("[TTS] OpenAI timed out or failed:", e);
      return browserSpeak(text);
    }

    if (!response.ok) {
      console.warn("[TTS] OpenAI returned non-OK status:", response.status);
      return browserSpeak(text);
    }

    const contentType = response.headers.get("Content-Type") || "";
    if (!contentType.includes("audio")) {
      return browserSpeak(text);
    }

    const audioBlob = await response.blob();
    const audioUrl = URL.createObjectURL(audioBlob);

    return new Promise((resolve, reject) => {
      const audio = new Audio(audioUrl);
      audio.onended = () => { URL.revokeObjectURL(audioUrl); resolve(); };
      audio.onerror = () => {
        URL.revokeObjectURL(audioUrl);
        browserSpeak(text).then(resolve).catch(reject);
      };
      audio.play().catch(() => {
        URL.revokeObjectURL(audioUrl);
        browserSpeak(text).then(resolve).catch(reject);
      });
    });
  } catch (err) {
    console.warn("[TTS] Desktop OpenAI path error:", err);
    return browserSpeak(text);
  }
}

/**
 * Browser speechSynthesis.
 *
 * MOBILE CRITICAL: speak() must be called within the synchronous user gesture
 * call stack. We call speak() immediately with a temporary utterance if needed,
 * then replace it — but the safest approach is to start speech right away.
 *
 * Voice loading: on mobile getVoices() may return [] until onvoiceschanged fires.
 * We start speak() immediately (browser accepts this) and also attach voices
 * once they're available. The utterance already queued will use whatever voice
 * the browser picks.
 */
function browserSpeak(text: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!window.speechSynthesis) {
      console.error("[TTS] speechSynthesis not available");
      reject(new Error("Voice playback is not supported on this device."));
      return;
    }

    console.log("[TTS] browserSpeak() called with text:", text.substring(0, 40));

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    utterance.lang = "en-US";

    // Try to pick a voice — this works immediately on desktop.
    // On mobile, voices may not be loaded yet; we set lang and let browser choose.
    const voices = window.speechSynthesis.getVoices();
    console.log("[TTS] Voices available at speak time:", voices.length);

    if (voices.length > 0) {
      const pick =
        voices.find(v => v.lang.startsWith("en") && !v.name.toLowerCase().includes("compact")) ??
        voices.find(v => v.lang.startsWith("en")) ??
        null;
      if (pick) {
        utterance.voice = pick;
        utterance.lang = pick.lang;
        console.log("[TTS] Voice selected:", pick.name, pick.lang);
      }
    }

    // Timeout guard: if onstart hasn't fired within 2s, stop spinner (resolve)
    // so the UI never hangs. Speech may still play or fail silently after this.
    let started = false;
    let resolved = false;

    const safeResolve = () => {
      if (!resolved) {
        resolved = true;
        resolve();
      }
    };

    const safeReject = (err: Error) => {
      if (!resolved) {
        resolved = true;
        reject(err);
      }
    };

    const timeoutId = setTimeout(() => {
      if (!started) {
        console.warn("[TTS] onstart never fired within 2s — resolving to unblock UI");
        safeResolve();
      }
    }, 2000);

    utterance.onstart = () => {
      started = true;
      clearTimeout(timeoutId);
      console.log("[TTS] utterance.onstart fired ✓");
    };

    utterance.onend = () => {
      console.log("[TTS] utterance.onend fired ✓");
      clearTimeout(timeoutId);
      safeResolve();
    };

    utterance.onerror = (e) => {
      clearTimeout(timeoutId);
      console.warn("[TTS] utterance.onerror:", e.error);
      if (e.error === "interrupted" || e.error === "canceled") {
        safeResolve();
      } else {
        safeReject(new Error("Voice playback is not supported on this device."));
      }
    };

    console.log("[TTS] Calling speechSynthesis.speak() now…");
    window.speechSynthesis.speak(utterance);

    // Chrome mobile bug: can stall silently after locking screen or backgrounding.
    // Re-resume periodically until done.
    const resumeInterval = setInterval(() => {
      if (resolved) {
        clearInterval(resumeInterval);
        return;
      }
      if (window.speechSynthesis.paused) {
        console.log("[TTS] speechSynthesis paused — resuming…");
        window.speechSynthesis.resume();
      }
    }, 250);

    // Clean up resume interval when promise settles
    const originalResolve = resolve;
    const originalReject = reject;
    // Already using safeResolve/safeReject which set resolved=true, interval self-clears
  });
}
