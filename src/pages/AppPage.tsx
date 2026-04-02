import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Mic, MicOff, LogOut, PhoneOff, ShieldCheck, Share2 } from "lucide-react";
import SignLanguagePlayer from "@/components/SignLanguagePlayer";
import CaptionsPanel from "@/components/CaptionsPanel";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import ReplyPanel from "@/components/ReplyPanel";
import FeedbackModal from "@/components/FeedbackModal";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { transcribeAudio } from "@/lib/speechToText";
import { speakText } from "@/lib/textToSpeech";

type SttMode = "openai" | "browser";
// Listening state machine: idle → listening → stopped (then can end session or resume)
type ListeningState = "idle" | "listening" | "stopped";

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
  const [listeningState, setListeningState] = useState<ListeningState>("idle");
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [replyText, setReplyText] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isCreatingShared, setIsCreatingShared] = useState(false);
  const [displayMode, setDisplayMode] = useState<"hybrid" | "captions" | "sign">("hybrid");

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [sttMode, setSttMode] = useState<SttMode>("browser");

  // Session timing
  const sessionStartRef = useRef<number | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const transcribeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recognitionRef = useRef<AnySpeechRecognition | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const transcriptRef = useRef("");
  const isMounted = useRef(true);
  const openAiEnrichRef = useRef(true);

  const { toast } = useToast();
  const navigate = useNavigate();


  const isListening = listeningState === "listening";
  const displayedTranscript = transcript + (interimTranscript ? " " + interimTranscript : "");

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

  const endSession = useCallback(async (id: string, _preview: string, startedAt: number) => {
    try {
      const endedAt = Date.now();
      const durationSeconds = Math.round((endedAt - startedAt) / 1000);
      await supabase.from("sessions").update({
        ended_at: new Date(endedAt).toISOString(),
        status: "completed",
        transcript_preview: `${durationSeconds}s`,
      }).eq("id", id);
    } catch { /* non-critical */ }
  }, []);

  // ── Browser SpeechRecognition ─────────────────────────────────────────────
  const startBrowserSTT = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      console.warn("[STT] Web Speech API not supported");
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
      if (isMounted.current && recognitionRef.current === recognition) {
        try { recognition.start(); } catch { /* already stopped */ }
      }
    };

    recognition.start();
    console.log("[STT] Browser STT started (continuous mode)");
  }, [toast]);

  // ── OpenAI background enrichment ─────────────────────────────────────────
  const tryOpenAiChunk = useCallback(async () => {
    if (!openAiEnrichRef.current) return;
    if (audioChunksRef.current.length === 0) return;

    const chunks = [...audioChunksRef.current];
    audioChunksRef.current = [];
    const audioBlob = new Blob(chunks, { type: "audio/webm" });
    if (audioBlob.size < 800) return;

    try {
      const text = await transcribeAudio(audioBlob);
      if (text === null) {
        openAiEnrichRef.current = false;
        if (isMounted.current) setSttMode("browser");
        if (transcribeIntervalRef.current) {
          clearInterval(transcribeIntervalRef.current);
          transcribeIntervalRef.current = null;
        }
        console.log("[STT] OpenAI unavailable — browser STT handling captions");
        return;
      }
      if (text && text.trim()) {
        console.log("[STT] OpenAI enrichment received");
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
      setSttMode("browser");
      openAiEnrichRef.current = true;
      sessionStartRef.current = Date.now();

      // Start browser STT immediately for live captions
      startBrowserSTT();

      // Capture audio for optional OpenAI enrichment
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.start(5000);
      setListeningState("listening");

      transcribeIntervalRef.current = setInterval(tryOpenAiChunk, 6000);
      console.log("[STT] Listening started. Browser STT active. OpenAI enrichment in background.");
    } catch (err: unknown) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError") {
        toast({ title: "Microphone access denied", description: "Allow microphone access in your browser settings.", variant: "destructive" });
      } else {
        toast({ title: "Microphone error", description: "Could not access microphone.", variant: "destructive" });
      }
    }
  };

  // ── Stop Listening (keeps captions, allows reply) ─────────────────────────
  const handleStopListening = useCallback(() => {
    if (listeningState !== "listening") return;

    // Stop OpenAI background polling
    if (transcribeIntervalRef.current) {
      clearInterval(transcribeIntervalRef.current);
      transcribeIntervalRef.current = null;
    }
    openAiEnrichRef.current = false;

    // Stop browser STT
    if (recognitionRef.current) {
      const r = recognitionRef.current;
      recognitionRef.current = null;
      try { r.stop(); } catch { /* ok */ }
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

    audioChunksRef.current = [];
    setInterimTranscript("");
    setListeningState("stopped");
    console.log("[Mic] Stopped listening. Captions retained for review.");
  }, [listeningState]);

  // ── End Session (separate from stop — triggers feedback) ─────────────────
  const handleEndSession = useCallback(async () => {
    // If still listening, stop first
    if (listeningState === "listening") {
      handleStopListening();
    }

    const sid = sessionIdRef.current;
    const startedAt = sessionStartRef.current ?? Date.now();
    if (sid) {
      await endSession(sid, transcriptRef.current, startedAt);
    }

    setListeningState("idle");
    setShowFeedback(true);
    sessionStartRef.current = null;
  }, [listeningState, handleStopListening, endSession]);

  // ── Speak ─────────────────────────────────────────────────────────────────
  // CRITICAL: This must remain a synchronous function at call site so that
  // speechSynthesis.speak() is called within the user gesture stack on mobile.
  // Do NOT add any awaits before speakText() is called.
  const handleSpeak = () => {
    const text = replyText.trim();
    if (!text) {
      toast({ title: "Type something first", description: "Enter a reply before pressing Speak." });
      return;
    }

    setIsSpeaking(true);

    // speakText() on mobile calls browserSpeak() synchronously — no awaits before speak().
    // The returned promise resolves when speech ends (or the 2s safety timeout fires).
    speakText(text)
      .catch((err: unknown) => {
        const message =
          err instanceof Error
            ? err.message
            : "Voice playback is not supported on this device.";
        toast({ title: "Could not play speech", description: message, variant: "destructive" });
      })
      .finally(() => {
        setIsSpeaking(false);
      });
  };

  const handleSignOut = async () => {
    if (listeningState === "listening") handleStopListening();
    await supabase.auth.signOut();
  };

  // Create a new shared session and navigate to the host broadcast page
  const handleCreateSharedSession = async () => {
    setIsCreatingShared(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase
        .from("sessions")
        .insert({ user_id: user.id, host_user_id: user.id, status: "active", share_mode: true })
        .select("id")
        .single();
      if (error) throw error;
      navigate(`/session/host/${data.id}`);
    } catch (e) {
      console.error("[SharedSession] Failed to create:", e);
      toast({ title: "Could not create shared session", variant: "destructive" });
    } finally {
      setIsCreatingShared(false);
    }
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

  const hasSession = listeningState !== "idle" || !!sessionId;

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Top bar */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-border">
        <span className="text-lg font-bold tracking-tight text-foreground">
          Hear<span className="text-primary">Mi</span>
        </span>
        <div className="flex items-center gap-2">
          {sttMode === "browser" && isListening && (
            <span className="text-xs text-muted-foreground bg-muted border border-border rounded-full px-2.5 py-0.5 font-medium">
              Using browser speech recognition
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleCreateSharedSession}
            disabled={isCreatingShared}
            className="h-8 text-xs gap-1.5 text-primary border-primary/30 hover:bg-primary/5 hover:text-primary hidden sm:flex"
          >
            <Share2 className="h-3.5 w-3.5" />
            {isCreatingShared ? "Creating…" : "Share Session"}
          </Button>
          <Button variant="ghost" size="sm" onClick={handleSignOut} className="text-muted-foreground">
            <LogOut className="h-4 w-4 mr-1" />
            Sign out
          </Button>
        </div>
      </header>

      <main className="flex flex-col flex-1 gap-4 p-4 max-w-2xl mx-auto w-full pb-8">

        {/* Display mode toggle */}
        <div className="flex items-center justify-center">
          <ToggleGroup
            type="single"
            value={displayMode}
            onValueChange={(v) => { if (v) setDisplayMode(v as "hybrid" | "captions" | "sign"); }}
            className="bg-muted/50 border border-border rounded-lg p-0.5"
          >
            <ToggleGroupItem value="hybrid" className="text-xs px-3 h-7 rounded-md data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
              Hybrid
            </ToggleGroupItem>
            <ToggleGroupItem value="captions" className="text-xs px-3 h-7 rounded-md data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
              Captions Only
            </ToggleGroupItem>
            <ToggleGroupItem value="sign" className="text-xs px-3 h-7 rounded-md data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
              Sign Only
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        {/* 1. Sign Language Avatar Panel */}
        {(displayMode === "hybrid" || displayMode === "sign") && (
          <section className="rounded-2xl overflow-hidden border border-border bg-card avatar-glow" style={{ minHeight: 260 }}>
            <div className="flex items-center justify-between px-4 py-2 border-b border-border/50">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Sign Language Avatar</span>
              {isListening && (
                <span className="flex items-center gap-1.5 text-xs text-primary font-medium">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                  Live
                </span>
              )}
            </div>
            <SignLanguagePlayer isActive={isListening || isSpeaking} transcript={displayedTranscript} />
          </section>
        )}

        {/* 2. Live Captions Panel */}
        {(displayMode === "hybrid" || displayMode === "captions") && (
          <CaptionsPanel
            transcript={displayedTranscript}
            isListening={isListening}
            isTranscribing={false}
          />
        )}

        {/* 3. Listening Controls */}
        <div className="flex flex-col gap-2">
          {listeningState === "idle" && (
            <div className="flex flex-col gap-2">
              <Button
                className="h-14 text-base font-semibold gap-2"
                onClick={handleStartListening}
              >
                <Mic className="h-5 w-5" />
                Start Listening
              </Button>
              {/* Mobile: show Share Session here since header button is hidden on small screens */}
              <Button
                variant="outline"
                className="h-11 text-sm gap-2 text-primary border-primary/30 hover:bg-primary/5 hover:text-primary sm:hidden"
                onClick={handleCreateSharedSession}
                disabled={isCreatingShared}
              >
                <Share2 className="h-4 w-4" />
                {isCreatingShared ? "Creating…" : "Share Session (invite participants)"}
              </Button>
              <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary/60 shrink-0" />
                <span>Your speech is not stored</span>
              </div>
            </div>
          )}


          {listeningState === "listening" && (
            <>
              {/* Mic indicator */}
              <div className="flex items-center gap-3 rounded-xl bg-primary/5 border border-primary/20 px-4 py-3">
                <div className="relative flex h-8 w-8 items-center justify-center shrink-0">
                  <div className="absolute inset-0 rounded-full bg-primary/20 animate-pulse-ring" />
                  <Mic className="h-4 w-4 text-primary relative z-10" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">Listening</p>
                  <p className="text-xs text-muted-foreground">
                    {sttMode === "browser"
                      ? "Live captions via browser speech recognition"
                      : "Live captions via OpenAI speech recognition"}
                  </p>
                </div>
                <MicOff className="h-4 w-4 text-muted-foreground/40" />
              </div>

              <Button
                variant="outline"
                className="h-12 text-sm font-semibold gap-2 border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive"
                onClick={handleStopListening}
              >
                <MicOff className="h-4 w-4" />
                Stop Listening
              </Button>
            </>
          )}

          {listeningState === "stopped" && (
            <div className="flex items-center justify-between rounded-xl bg-muted/50 border border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <MicOff className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium text-muted-foreground">Stopped listening</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="text-primary text-xs font-medium"
                onClick={handleStartListening}
              >
                <Mic className="h-3.5 w-3.5 mr-1" />
                Resume
              </Button>
            </div>
          )}
        </div>

        {/* 4 + 5. Reply & Speak Panel */}
        <ReplyPanel
          value={replyText}
          onChange={setReplyText}
          onSpeak={handleSpeak}
          isSpeaking={isSpeaking}
        />

        {/* 6. End Session — separated at the bottom, only visible when a session is active */}
        {hasSession && (
          <div className="mt-2 pt-4 border-t border-border/50">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  className="w-full h-11 text-sm font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/5 gap-2 border border-border/60 hover:border-destructive/30"
                >
                  <PhoneOff className="h-4 w-4" />
                  End Session
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>End session?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Your conversation is not saved. Would you like to share quick feedback to help improve HearMi?
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleEndSession}>
                    End Session
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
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
