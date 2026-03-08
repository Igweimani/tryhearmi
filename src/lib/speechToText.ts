import { supabase } from "@/integrations/supabase/client";

/**
 * Transcribe audio using the speechToText edge function (OpenAI Whisper).
 * Falls back gracefully if the edge function is unavailable.
 *
 * TODO: Configure OPENAI_API_KEY in Lovable Cloud secrets to enable real transcription.
 */
export async function transcribeAudio(audioBlob: Blob): Promise<string> {
  try {
    const formData = new FormData();
    formData.append("audio", audioBlob, "audio.webm");

    // Call the secure edge function — never expose API keys in frontend
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    const projectId = import.meta.env.VITE_SUPABASE_URL?.replace("https://", "").split(".")[0];
    if (!projectId) throw new Error("Supabase project ID not found");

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
      const err = await response.json().catch(() => ({}));
      // If OpenAI key is not configured, return empty rather than crashing
      if (response.status === 503 || (err as { error?: string }).error?.includes("not configured")) {
        console.warn("OpenAI STT not configured. Add OPENAI_API_KEY to Cloud secrets.");
        return "";
      }
      throw new Error((err as { error?: string }).error || `HTTP ${response.status}`);
    }

    const data = await response.json() as { text?: string };
    return data.text || "";
  } catch (err) {
    console.error("transcribeAudio error:", err);
    return "";
  }
}
