import { supabase } from "@/integrations/supabase/client";

/**
 * Speak text using OpenAI TTS via the textToSpeech edge function.
 * Falls back to browser speechSynthesis if OpenAI TTS is unavailable.
 *
 * TODO: Configure OPENAI_API_KEY in Lovable Cloud secrets to enable OpenAI TTS.
 */
export async function speakText(text: string): Promise<void> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    const response = await fetch(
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

    if (!response.ok) {
      // OpenAI TTS unavailable — fall back to browser TTS
      console.warn("OpenAI TTS unavailable, using browser speechSynthesis fallback.");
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
      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        resolve();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(audioUrl);
        // Final fallback: browser TTS
        browserSpeak(text).then(resolve).catch(reject);
      };
      audio.play().catch(() => {
        URL.revokeObjectURL(audioUrl);
        browserSpeak(text).then(resolve).catch(reject);
      });
    });
  } catch (err) {
    console.warn("speakText error, falling back to browser TTS:", err);
    // ── Browser speechSynthesis fallback ──────────────────────────────────────
    // This ensures text-to-speech works even without OpenAI configured.
    return browserSpeak(text);
  }
}

/**
 * Browser speechSynthesis fallback — always available, no API key needed.
 * Used when OpenAI TTS is not configured or fails.
 */
function browserSpeak(text: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!window.speechSynthesis) {
      reject(new Error("Browser speech synthesis not available"));
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    utterance.onend = () => resolve();
    utterance.onerror = (e) => {
      if (e.error === "interrupted" || e.error === "canceled") {
        resolve(); // Not a real error
      } else {
        reject(new Error(`Speech synthesis error: ${e.error}`));
      }
    };

    window.speechSynthesis.speak(utterance);
  });
}
