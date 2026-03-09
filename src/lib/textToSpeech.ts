import { supabase } from "@/integrations/supabase/client";

/**
 * Speak text using OpenAI TTS via the textToSpeech edge function.
 * Falls back to browser speechSynthesis if OpenAI TTS is unavailable or times out.
 *
 * Mobile notes:
 *  - OpenAI TTS fetch is raced against a 3-second timeout so the button never hangs.
 *  - browserSpeak waits for voices to be loaded before speaking (required on mobile Safari/Chrome).
 *  - Speech is only triggered inside this function which is always called from a direct user tap.
 */
export async function speakText(text: string): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;

  try {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    // Race the OpenAI TTS call against a 3-second timeout
    const fetchPromise = fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/text-to-speech`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({ text: trimmed }),
      }
    );

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("TTS_TIMEOUT")), 3000)
    );

    let response: Response;
    try {
      response = await Promise.race([fetchPromise, timeoutPromise]);
    } catch (e) {
      // Timeout or network error → fallback immediately
      console.warn("OpenAI TTS timed out or failed, using browser fallback:", e);
      return browserSpeak(trimmed);
    }

    if (!response.ok) {
      console.warn("OpenAI TTS unavailable, using browser speechSynthesis fallback.");
      return browserSpeak(trimmed);
    }

    const contentType = response.headers.get("Content-Type") || "";
    if (!contentType.includes("audio")) {
      return browserSpeak(trimmed);
    }

    const audioBlob = await response.blob();
    const audioUrl = URL.createObjectURL(audioBlob);

    return new Promise((resolve, reject) => {
      const audio = new Audio(audioUrl);

      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        resolve();
      };

      audio.onerror = () => {
        URL.revokeObjectURL(audioUrl);
        browserSpeak(trimmed).then(resolve).catch(reject);
      };

      audio.play().catch(() => {
        URL.revokeObjectURL(audioUrl);
        browserSpeak(trimmed).then(resolve).catch(reject);
      });
    });
  } catch (err) {
    console.warn("speakText error, falling back to browser TTS:", err);
    return browserSpeak(trimmed);
  }
}

/**
 * Wait for speechSynthesis voices to be available.
 * On mobile Chrome/Safari, getVoices() returns [] until onvoiceschanged fires.
 */
function waitForVoices(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      resolve(voices);
      return;
    }
    const onChanged = () => {
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.onvoiceschanged = onChanged;
    // Safety timeout — resolve anyway after 1.5 s even if event never fires
    setTimeout(() => {
      window.speechSynthesis.onvoiceschanged = null;
      resolve(window.speechSynthesis.getVoices());
    }, 1500);
  });
}

/**
 * Browser speechSynthesis fallback — always available, no API key needed.
 * Waits for voices to load (mobile requirement) before speaking.
 */
function browserSpeak(text: string): Promise<void> {
  return new Promise(async (resolve, reject) => {
    if (!window.speechSynthesis) {
      reject(new Error("Voice playback is not supported on this device."));
      return;
    }

    // Cancel any ongoing speech first
    window.speechSynthesis.cancel();

    // Wait for voices (critical on mobile Chrome & Safari)
    const voices = await waitForVoices();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    // Prefer an English voice if available
    const englishVoice = voices.find(
      (v) => v.lang.startsWith("en") && !v.name.toLowerCase().includes("compact")
    ) ?? voices.find((v) => v.lang.startsWith("en")) ?? null;

    if (englishVoice) {
      utterance.voice = englishVoice;
      utterance.lang = englishVoice.lang;
    } else {
      utterance.lang = "en-US";
    }

    utterance.onend = () => resolve();

    utterance.onerror = (e) => {
      if (e.error === "interrupted" || e.error === "canceled") {
        resolve(); // not a real error
      } else {
        reject(new Error("Voice playback is not supported on this device."));
      }
    };

    window.speechSynthesis.speak(utterance);

    // Chrome mobile bug: speechSynthesis can stall silently.
    // Re-resume it after a short delay if it gets paused by the OS.
    const resumeTimer = setInterval(() => {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }, 250);

    utterance.onend = () => {
      clearInterval(resumeTimer);
      resolve();
    };
  });
}
