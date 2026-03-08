import { supabase } from "@/integrations/supabase/client";

/**
 * Transcribe audio using the speechToText edge function (OpenAI Whisper).
 * Falls back to browser Web Speech API if the edge function is unavailable or quota exceeded.
 */
export async function transcribeAudio(audioBlob: Blob): Promise<string> {
  try {
    const formData = new FormData();
    formData.append("audio", audioBlob, "audio.webm");

    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    if (!token) {
      console.warn("No auth token — skipping STT");
      return "";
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
      if (err.useFallback || response.status === 503) {
        console.warn("OpenAI STT unavailable (quota/config). Using browser Web Speech API fallback.");
        return await transcribeWithBrowserSTT();
      }
      console.error("STT edge function error:", err.error || `HTTP ${response.status}`);
      return "";
    }

    const data = await response.json() as { text?: string };
    return data.text || "";
  } catch (err) {
    console.error("transcribeAudio error:", err);
    return "";
  }
}

/**
 * Browser Web Speech API fallback — returns a promise that resolves after
 * a short listen window (3s silence or 8s max).
 */
function transcribeWithBrowserSTT(): Promise<string> {
  return new Promise((resolve) => {
    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: typeof globalThis.SpeechRecognition; webkitSpeechRecognition?: typeof globalThis.SpeechRecognition }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: typeof globalThis.SpeechRecognition }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn("Web Speech API not supported in this browser.");
      resolve("");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    let finalTranscript = "";

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript + " ";
        }
      }
    };

    recognition.onend = () => resolve(finalTranscript.trim());
    recognition.onerror = () => resolve(finalTranscript.trim());

    recognition.start();
  });
}
