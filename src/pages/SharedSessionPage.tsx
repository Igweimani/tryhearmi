import { useState, useRef, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { QRCodeSVG } from "qrcode.react";
import { Mic, MicOff, PhoneOff, Copy, Users, ShieldCheck, Radio } from "lucide-react";
import CaptionsPanel from "@/components/CaptionsPanel";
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

type BroadcastState = "idle" | "broadcasting" | "ended";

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

interface Props {
  sessionId: string;
}

export default function SharedSessionPage({ sessionId }: Props) {
  const [broadcastState, setBroadcastState] = useState<BroadcastState>("idle");
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [participantCount, setParticipantCount] = useState(0);
  const [copied, setCopied] = useState(false);

  const recognitionRef = useRef<AnySpeechRecognition | null>(null);
  const isMounted = useRef(true);
  const transcriptRef = useRef("");

  const { toast } = useToast();
  const navigate = useNavigate();

  const joinUrl = `https://tryhearmi.lovable.app/session/${sessionId}`;
  const isBroadcasting = broadcastState === "broadcasting";
  const displayedTranscript = transcript + (interimTranscript ? " " + interimTranscript : "");

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  // Track participants via presence channel
  useEffect(() => {
    const channel = supabase.channel(`session-presence:${sessionId}`, {
      config: { presence: { key: "host" } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        // Count unique keys excluding host
        const count = Object.keys(state).filter(k => k !== "host").length;
        setParticipantCount(count);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ role: "host", joined_at: Date.now() });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  // Broadcast a caption to Supabase (and therefore to all subscribers via realtime)
  const broadcastCaption = useCallback(async (text: string) => {
    if (!text.trim()) return;
    try {
      await supabase.from("session_captions").insert({
        session_id: sessionId,
        caption_text: text.trim(),
      });
    } catch (err) {
      console.error("[SharedSession] Failed to broadcast caption:", err);
    }
  }, [sessionId]);

  // Start browser STT and pipe finals to Supabase
  const startBroadcasting = useCallback(async () => {
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast({ title: "Microphone access denied", description: "Allow microphone access to broadcast.", variant: "destructive" });
      return;
    }

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      toast({ title: "Speech recognition unavailable", description: "Your browser doesn't support speech recognition.", variant: "destructive" });
      return;
    }

    console.log("[SharedSession] Starting broadcast STT");
    const recognition = new SR() as AnySpeechRecognition;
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
            // Broadcast each final segment in real time
            broadcastCaption(finalText);
          }
        } else {
          interim += r[0].transcript;
        }
      }
      setInterimTranscript(interim);
    };

    recognition.onerror = (e: SpeechRecognitionErrorEvent) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      console.warn("[SharedSession] Recognition error:", e.error);
    };

    recognition.onend = () => {
      if (isMounted.current && recognitionRef.current === recognition && broadcastState === "broadcasting") {
        try { recognition.start(); } catch { /* already stopped */ }
      }
    };

    recognition.start();
    setBroadcastState("broadcasting");
    console.log("[SharedSession] Broadcasting started");
  }, [broadcastCaption, broadcastState, toast]);

  const stopBroadcasting = useCallback(() => {
    if (recognitionRef.current) {
      const r = recognitionRef.current;
      recognitionRef.current = null;
      try { r.stop(); } catch { /* ok */ }
    }
    setInterimTranscript("");
  }, []);

  const handleEndSession = useCallback(async () => {
    stopBroadcasting();
    try {
      await supabase.from("sessions").update({
        status: "ended",
        ended_at: new Date().toISOString(),
      }).eq("id", sessionId);
    } catch { /* non-critical */ }
    setBroadcastState("ended");
    navigate("/app");
  }, [sessionId, stopBroadcasting, navigate]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Could not copy", description: "Copy the URL manually.", variant: "destructive" });
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMounted.current = false;
      stopBroadcasting();
    };
  }, [stopBroadcasting]);

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-border">
        <span className="text-lg font-bold tracking-tight text-foreground">
          Hear<span className="text-primary">Mi</span>
          <span className="ml-2 text-xs font-normal text-muted-foreground bg-muted border border-border rounded-full px-2 py-0.5">
            Shared Session
          </span>
        </span>
        <div className="flex items-center gap-2">
          {isBroadcasting && (
            <span className="flex items-center gap-1.5 text-xs font-medium text-primary">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Broadcasting
            </span>
          )}
          {participantCount > 0 && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground bg-muted border border-border rounded-full px-2.5 py-0.5">
              <Users className="h-3 w-3" />
              {participantCount} watching
            </span>
          )}
        </div>
      </header>

      <main className="flex flex-col flex-1 gap-4 p-4 max-w-2xl mx-auto w-full pb-8">

        {/* QR Code & Join URL card */}
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground mb-1">Share with participants</h2>
          <p className="text-xs text-muted-foreground mb-4">
            Anyone with this link can follow the live captions — no account needed.
          </p>
          <div className="flex flex-col sm:flex-row items-center gap-5">
            {/* QR Code */}
            <div className="flex-shrink-0 p-3 rounded-xl border border-border bg-background">
              <QRCodeSVG
                value={joinUrl}
                size={140}
                bgColor="transparent"
                fgColor="hsl(var(--foreground))"
                level="M"
              />
            </div>
            {/* URL + copy */}
            <div className="flex-1 w-full">
              <p className="text-xs font-medium text-muted-foreground mb-1.5">Join URL</p>
              <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2">
                <span className="text-xs text-foreground flex-1 break-all font-mono">{joinUrl}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 shrink-0 text-primary hover:text-primary"
                  onClick={handleCopy}
                >
                  <Copy className="h-3.5 w-3.5 mr-1" />
                  {copied ? "Copied!" : "Copy"}
                </Button>
              </div>
              <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary/60 shrink-0" />
                Your speech is not stored
              </div>
            </div>
          </div>
        </section>

        {/* Live Captions */}
        <CaptionsPanel
          transcript={displayedTranscript}
          isListening={isBroadcasting}
          isTranscribing={false}
        />

        {/* Broadcast controls */}
        <div className="flex flex-col gap-2">
          {broadcastState === "idle" && (
            <Button className="h-14 text-base font-semibold gap-2" onClick={startBroadcasting}>
              <Mic className="h-5 w-5" />
              Start Broadcasting
            </Button>
          )}

          {broadcastState === "broadcasting" && (
            <>
              <div className="flex items-center gap-3 rounded-xl bg-primary/5 border border-primary/20 px-4 py-3">
                <div className="relative flex h-8 w-8 items-center justify-center shrink-0">
                  <div className="absolute inset-0 rounded-full bg-primary/20 animate-pulse-ring" />
                  <Radio className="h-4 w-4 text-primary relative z-10" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">Live — Broadcasting captions</p>
                  <p className="text-xs text-muted-foreground">Participants can see your captions in real time</p>
                </div>
                <MicOff className="h-4 w-4 text-muted-foreground/40" />
              </div>
            </>
          )}
        </div>

        {/* End Session */}
        <div className="mt-2 pt-4 border-t border-border/50">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                className="w-full h-11 text-sm font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/5 gap-2 border border-border/60 hover:border-destructive/30"
              >
                <PhoneOff className="h-4 w-4" />
                End Shared Session
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>End shared session?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will stop broadcasting and disconnect all participants. Your conversation is not stored.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleEndSession}>End Session</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </main>
    </div>
  );
}
