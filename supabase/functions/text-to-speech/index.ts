import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // TODO: Add OPENAI_API_KEY in Lovable Cloud → Secrets to enable OpenAI TTS
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

    const { text } = await req.json();

    if (!text || typeof text !== "string" || text.trim().length === 0) {
      return new Response(
        JSON.stringify({ error: "No text provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Limit text length for safety
    const safeText = text.trim().slice(0, 1000);

    if (!OPENAI_API_KEY) {
      // Signal client to use browser TTS fallback
      return new Response(
        JSON.stringify({ error: "OpenAI API key not configured", useFallback: true }),
        {
          status: 503,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Call OpenAI TTS — tts-1 model, nova voice (clear, natural)
    const response = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "tts-1",
        input: safeText,
        voice: "nova",        // Nova: clear, approachable voice
        response_format: "mp3",
        speed: 0.95,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error("OpenAI TTS error:", response.status, errorBody);
      return new Response(
        JSON.stringify({ error: `OpenAI TTS failed: ${response.status}`, useFallback: true }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Stream back the audio
    const audioBuffer = await response.arrayBuffer();
    return new Response(audioBuffer, {
      headers: {
        ...corsHeaders,
        "Content-Type": "audio/mpeg",
        "Content-Length": audioBuffer.byteLength.toString(),
      },
    });
  } catch (err) {
    console.error("text-to-speech function error:", err);
    return new Response(
      JSON.stringify({ error: "Internal error during TTS", useFallback: true }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
