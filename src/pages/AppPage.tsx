import { useState, useRef, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Mic, MicOff, Square, Volume2, LogOut, Loader2 } from "lucide-react";
import SigningAvatar from "@/components/SigningAvatar";
import CaptionsPanel from "@/components/CaptionsPanel";
import ReplyPanel from "@/components/ReplyPanel";
import FeedbackModal from "@/components/FeedbackModal";
import { transcribeAudio } from "@/lib/speechToText";
import { speakText } from "@/lib/textToSpeech";

export default function AppPage() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [partialTranscript, setPartialTranscript] = useState("");
  const [replyText, setReplyText] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [sessionStartTime, setSessionStartTime] = useState<Date | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const transcribeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { toast } = useToast();

  const displayedTranscript = transcript + (partialTranscript ? " " + partialTranscript : "");

  // Start a new session in the database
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
      return data.id;
    } catch {
      return null;
    }
  }, []);

  // End session in the database
  const endSession = useCallback(async (id: string, preview: string) => {
    try {
      await supabase
        .from("sessions")
        .update({
          ended_at: new Date().toISOString(),
          status: "completed",
          transcript_preview: preview.slice(0, 500) || null,
        })
        .eq("id", id);
    } catch { /* non-critical */ }
  }, []);

  // Periodically transcribe audio chunks
  const transcribeChunk = useCallback(async () => {
    if (audioChunksRef.current.length === 0) return;
    const chunks = [...audioChunksRef.current];
    audioChunksRef.current = [];
    const audioBlob = new Blob(chunks, { type: "audio/webm" });
    if (audioBlob.size < 1000) return; // skip tiny chunks

    setIsTranscribing(true);
    try {
      const text = await transcribeAudio(audioBlob);
      if (text && text.trim()) {
        setPartialTranscript(text.trim());
        setTranscript((prev) => {
          const separator = prev ? " " : "";
          return prev + separator + text.trim();
        });
        setPartialTranscript("");
      }
    } catch (err) {
      // Silently fail partial transcription — don't disrupt the flow
      console.warn("Transcription error:", err);
    } finally {
      setIsTranscribing(false);
    }
  }, []);

  const handleStartListening = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Start session
      const sid = await startSession();
      setSessionId(sid);
      setSessionStartTime(new Date());
      setTranscript("");
      setPartialTranscript("");

      // Set up MediaRecorder
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm",
      });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      // Collect 4-second chunks for near-real-time transcription
      mediaRecorder.start(4000);
      setIsListening(true);

      // Transcribe every 5 seconds
      transcribeIntervalRef.current = setInterval(transcribeChunk, 5000);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "NotAllowedError") {
        toast({
          title: "Microphone access denied",
          description: "Please allow microphone access in your browser settings to use HearMi.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Microphone error",
          description: "Could not access microphone. Please check your device.",
          variant: "destructive",
        });
      }
    }
  };

  const handleStopListening = useCallback(async () => {
    if (!isListening) return;
    setIsListening(false);

    // Stop interval
    if (transcribeIntervalRef.current) {
      clearInterval(transcribeIntervalRef.current);
      transcribeIntervalRef.current = null;
    }

    // Stop media recorder and do final transcription
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    }

    // Stop microphone stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    // Final transcription of any remaining chunks
    await transcribeChunk();

    // End session
    if (sessionId) {
      await endSession(sessionId, transcript);
      setShowFeedback(true);
    }
  }, [isListening, sessionId, transcript, transcribeChunk, endSession]);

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

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (transcribeIntervalRef.current) clearInterval(transcribeIntervalRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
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
          <Button variant="ghost" size="sm" onClick={handleSignOut} className="text-muted-foreground">
            <LogOut className="h-4 w-4 mr-1" />
            Sign out
          </Button>
        </div>
      </header>

      <main className="flex flex-col flex-1 gap-4 p-4 max-w-2xl mx-auto w-full">
        {/* Avatar Panel */}
        <section className="rounded-2xl overflow-hidden border border-border bg-card avatar-glow" style={{ minHeight: 280 }}>
          <div className="flex items-center justify-between px-4 py-2 border-b border-border/50">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Signing Avatar</span>
            {isListening && (
              <span className="flex items-center gap-1.5 text-xs text-primary font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                Live
              </span>
            )}
          </div>
          <SigningAvatar
            isActive={isListening || isSpeaking}
            transcript={displayedTranscript}
          />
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
            <Button
              className="flex-1 h-14 text-base font-semibold gap-2"
              onClick={handleStartListening}
            >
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
              <p className="text-xs text-muted-foreground">Speak clearly near the microphone</p>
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
