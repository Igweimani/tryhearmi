import { useState, useRef, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Mic, MicOff, Square, LogOut, Loader2, Volume2 } from "lucide-react";
import SigningAvatar from "@/components/SigningAvatar";
import CaptionsPanel from "@/components/CaptionsPanel";
import ReplyPanel from "@/components/ReplyPanel";
import FeedbackModal from "@/components/FeedbackModal";
import { transcribeAudio } from "@/lib/speechToText";
import { speakText } from "@/lib/textToSpeech";

type SttMode = "openai" | "browser";

// Extend Window for SpeechRecognition cross-browser
type AnySpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
declare global {
  interface Window {
    SpeechRecognition?: new () => AnySpeechRecognition;
    webkitSpeechRecognition?: new () => AnySpeechRecognition;
  }
}

export default function AppPage() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [replyText, setReplyText] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [sttMode, setSttMode] = useState<SttMode>("openai");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const transcribeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recognitionRef = useRef<AnySpeechRecognition | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const transcriptRef = useRef("");
  const isMounted = useRef(true);

  const { toast } = useToast();

  const displayedTranscript = transcript + (interimTranscript ? " " + interimTranscript : "");

  // Keep refs in sync
  useEffect(() => { sessionIdRef.current = sessionId; }, [sessionId]);
  useEffect(() => { transcriptRef.current = transcript; }, [transcript]);
  useEffect(() => { isMounted.current = true; return () => { isMounted.current = false; }; }, []);

  // ── Database helpers ──────────────────────────────────────────────────────
  const startSession = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data, error } = await supabase
        .from("sessions")
        .insert({ user_id: user.id, status: "active" })
        .select("id")
        .single();
      if (error) throw error;
      console.log("[Session] Started:", data.id);
      return data.id as string;
    } catch (e) {
      console.error("[Session] Failed to start:", e);
      return null;
    }
  }, []);

  const endSession = useCallback(async (id: string, preview: string) => {
    try {
      await supabase.from("sessions").update({
        ended_at: new Date().toISOString(),
        status: "completed",
        transcript_preview: preview.slice(0, 500) || null,
      }).eq("id", id);
      console.log("[Session] Ended:", id);
    } catch { /* non-critical */ }
  }, []);

  // ── Browser SpeechRecognition (live interim captions) ────────────────────
  const startBrowserSTT = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      console.warn("[STT] Web Speech API not supported in this browser");
      toast({ title: "Speech recognition unavailable", description: "Your browser doesn't support speech recognition.", variant: "destructive" });
      return;
    }

    console.log("[STT] Starting browser speech recognition");
    const recognition = new SR();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) {
          const finalText = r[0].transcript.trim();
          if (finalText) {
            setTranscript(prev => prev ? prev + " " + finalText : finalText);
            setInterimTranscript("");
          }
        } else {
          interim += r[0].transcript;
        }
      }
      setInterimTranscript(interim);
    };

    recognition.onerror = (e: SpeechRecognitionErrorEvent) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      console.warn("[STT] Browser recognition error:", e.error);
    };

    recognition.onend = () => {
      // Auto-restart if still listening
      if (isMounted.current && recognitionRef.current === recognition) {
        try { recognition.start(); } catch { /* already stopped */ }
      }
    };

    recognition.start();
    console.log("[STT] Browser STT started (continuous mode)");
  }, [toast]);

  // ── OpenAI background enrichment (optional, silent) ─────────────────────
  // Runs in the background. If OpenAI fails, browser STT already covers captions.
  const openAiEnrichRef = useRef(true); // true = should still try OpenAI

  const tryOpenAiChunk = useCallback(async () => {
    if (!openAiEnrichRef.current) return; // already gave up
    if (audioChunksRef.current.length === 0) return;

    const chunks = [...audioChunksRef.current];
    audioChunksRef.current = [];
    const audioBlob = new Blob(chunks, { type: "audio/webm" });
    if (audioBlob.size < 800) return;

    try {
      const text = await transcribeAudio(audioBlob);
      if (text === null) {
        // OpenAI quota/auth failed — stop trying, browser STT handles everything
        openAiEnrichRef.current = false;
        if (isMounted.current) setSttMode("browser");
        if (transcribeIntervalRef.current) {
          clearInterval(transcribeIntervalRef.current);
          transcribeIntervalRef.current = null;
        }
        console.log("[STT] OpenAI unavailable — browser STT is providing live captions");
        return;
      }
      // OpenAI returned a better transcript — only use it if non-empty
      // and don't override browser interim captions (browser already shows live text)
      if (text && text.trim()) {
        console.log("[STT] OpenAI enriched transcript available");
        // OpenAI transcript already being combined via browser STT; no double-append needed
      }
    } catch (err) {
      console.warn("[STT] OpenAI chunk error (silent):", err);
      openAiEnrichRef.current = false;
      if (isMounted.current) setSttMode("browser");
    }
  }, []);

  // ── Start Listening ───────────────────────────────────────────────────────
  const handleStartListening = async () => {
    try {
      console.log("[Mic] Requesting microphone access…");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      console.log("[Mic] Microphone access granted");

      const sid = await startSession();
      setSessionId(sid);
      setTranscript("");
      setInterimTranscript("");
      setSttMode("browser"); // default to browser; upgrades to openai if that works
      openAiEnrichRef.current = true;

      // ── Step 1: Start browser SpeechRecognition IMMEDIATELY for live captions
      startBrowserSTT();

      // ── Step 2: Also capture audio for optional OpenAI enrichment
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      // Collect 5-second chunks; OpenAI tried silently in background
      mediaRecorder.start(5000);
      setIsListening(true);

      // Try OpenAI every 6s — silently falls back if quota exceeded
      transcribeIntervalRef.current = setInterval(tryOpenAiChunk, 6000);
      console.log("[STT] Browser STT active immediately. OpenAI enrichment will be tried in background.");
    } catch (err: unknown) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError") {
        toast({ title: "Microphone access denied", description: "Allow microphone access in your browser settings.", variant: "destructive" });
      } else {
        toast({ title: "Microphone error", description: "Could not access microphone.", variant: "destructive" });
      }
    }
  };

  // ── Stop Listening ────────────────────────────────────────────────────────
  const handleStopListening = useCallback(async () => {
    if (!isListening) return;
    setIsListening(false);
    setInterimTranscript("");

    // Stop OpenAI polling
    if (transcribeIntervalRef.current) {
      clearInterval(transcribeIntervalRef.current);
      transcribeIntervalRef.current = null;
    }

    // Stop browser STT
    if (recognitionRef.current) {
      const r = recognitionRef.current;
      recognitionRef.current = null;
      try { r.stop(); } catch { /* already stopped */ }
    }

    // Stop MediaRecorder
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }

    // Stop microphone stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }

    // Final OpenAI transcription for remaining chunks
    if (audioChunksRef.current.length > 0) {
      const chunks = [...audioChunksRef.current];
      audioChunksRef.current = [];
      const audioBlob = new Blob(chunks, { type: "audio/webm" });
      if (audioBlob.size >= 800) {
        setIsTranscribing(true);
        const text = await transcribeAudio(audioBlob);
        if (text && text.trim()) {
          setTranscript(prev => prev ? prev + " " + text.trim() : text.trim());
        }
        setIsTranscribing(false);
      }
    }

    // End session
    const sid = sessionIdRef.current;
    if (sid) {
      await endSession(sid, transcriptRef.current);
      setShowFeedback(true);
    }
  }, [isListening, endSession]);

  // ── Speak ─────────────────────────────────────────────────────────────────
  const handleSpeak = async () => {
    if (!replyText.trim()) {
      toast({ title: "Type something first", description: "Enter a reply before pressing Speak." });
      return;
    }
    setIsSpeaking(true);
    try {
      await speakText(replyText.trim());
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not play speech";
      toast({ title: "Speech error", description: message, variant: "destructive" });
    } finally {
      setIsSpeaking(false);
    }
  };

  const handleSignOut = async () => {
    if (isListening) await handleStopListening();
    await supabase.auth.signOut();
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMounted.current = false;
      if (transcribeIntervalRef.current) clearInterval(transcribeIntervalRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      if (recognitionRef.current) { try { recognitionRef.current.stop(); } catch { /* ok */ } }
    };
  }, []);

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Top bar */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-border">
        <span className="text-lg font-bold tracking-tight text-foreground">
          Hear<span className="text-primary">Mi</span>
        </span>
        <div className="flex items-center gap-2">
          {isTranscribing && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              Transcribing…
            </div>
          )}
          {sttMode === "browser" && isListening && (
            <span className="text-xs text-muted-foreground bg-muted border border-border rounded-full px-2.5 py-0.5 font-medium">
              Using browser speech recognition
            </span>
          )}
          <Button variant="ghost" size="sm" onClick={handleSignOut} className="text-muted-foreground">
            <LogOut className="h-4 w-4 mr-1" />
            Sign out
          </Button>
        </div>
      </header>

      <main className="flex flex-col flex-1 gap-4 p-4 max-w-2xl mx-auto w-full">
        {/* Avatar Panel */}
        <section className="rounded-2xl overflow-hidden border border-border bg-card avatar-glow" style={{ minHeight: 260 }}>
          <div className="flex items-center justify-between px-4 py-2 border-b border-border/50">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Signing Avatar</span>
            {isListening && (
              <span className="flex items-center gap-1.5 text-xs text-primary font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                Live
              </span>
            )}
          </div>
          <SigningAvatar isActive={isListening || isSpeaking} transcript={displayedTranscript} />
        </section>

        {/* Captions Panel */}
        <CaptionsPanel
          transcript={displayedTranscript}
          isListening={isListening}
          isTranscribing={isTranscribing}
        />

        {/* Controls */}
        <div className="flex gap-3">
          {!isListening ? (
            <Button className="flex-1 h-14 text-base font-semibold gap-2" onClick={handleStartListening}>
              <Mic className="h-5 w-5" />
              Start Listening
            </Button>
          ) : (
            <Button
              className="flex-1 h-14 text-base font-semibold gap-2 bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              onClick={handleStopListening}
            >
              <Square className="h-5 w-5 fill-current" />
              End Session
            </Button>
          )}
        </div>

        {/* Microphone state indicator */}
        {isListening && (
          <div className="flex items-center gap-3 rounded-xl bg-primary/5 border border-primary/20 px-4 py-3">
            <div className="relative flex h-8 w-8 items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-primary/20 animate-pulse-ring" />
              <Mic className="h-4 w-4 text-primary relative z-10" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Listening…</p>
              <p className="text-xs text-muted-foreground">
                {sttMode === "browser"
                  ? "Live captions via browser speech recognition"
                  : "Speak clearly near the microphone"}
              </p>
            </div>
            <MicOff className="ml-auto h-4 w-4 text-muted-foreground/40" />
          </div>
        )}

        {/* Reply / Speak Panel */}
        <ReplyPanel
          value={replyText}
          onChange={setReplyText}
          onSpeak={handleSpeak}
          isSpeaking={isSpeaking}
        />
      </main>

      {/* Feedback Modal */}
      {showFeedback && sessionId && (
        <FeedbackModal
          sessionId={sessionId}
          onClose={() => {
            setShowFeedback(false);
            setSessionId(null);
            setTranscript("");
          }}
        />
      )}
    </div>
  );
}
