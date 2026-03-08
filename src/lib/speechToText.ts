import { supabase } from "@/integrations/supabase/client";

type SttMode = "openai" | "browser";

// Shared state so AppPage can read/set the mode
let currentMode: SttMode = "openai";
export function getSttMode() { return currentMode; }
export function setSttMode(m: SttMode) { currentMode = m; }

/**
 * Transcribe audio using the speechToText edge function (OpenAI Whisper).
 * Returns null (not "") if OpenAI is unavailable so the caller can switch mode.
 */
export async function transcribeAudio(audioBlob: Blob): Promise<string | null> {
  try {
    const formData = new FormData();
    formData.append("audio", audioBlob, "audio.webm");

    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    if (!token) {
      console.warn("[STT] No auth token — cannot use OpenAI STT");
      return null;
    }

    const response = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/speech-to-text`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: formData,
      }
    );

    if (!response.ok) {
      const err = await response.json().catch(() => ({})) as { error?: string; useFallback?: boolean };
      // Trigger browser fallback on quota/config/auth issues
      if (
        err.useFallback ||
        response.status === 503 ||
        response.status === 401 ||
        (response.status === 502 && (err.error?.includes("429") || err.error?.includes("quota")))
      ) {
        console.warn("[STT] OpenAI unavailable (quota/auth). Switching to browser STT.");
        return null; // Signal to switch mode
      }
      console.error("[STT] Edge function error:", err.error || `HTTP ${response.status}`);
      return "";
    }

    const data = await response.json() as { text?: string };
    console.log("[STT] OpenAI transcription:", data.text?.slice(0, 60));
    return data.text || "";
  } catch (err) {
    console.error("[STT] transcribeAudio error:", err);
    return null;
  }
}
