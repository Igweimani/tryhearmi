import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Wifi, WifiOff, Info, WifiZero } from "lucide-react";

type SessionStatus = "loading" | "active" | "ended" | "not_found";
type ConnectionStatus = "connecting" | "connected" | "reconnecting" | "error";

interface CaptionRow {
  id: string;
  caption_text: string;
  created_at: string;
}

export default function SessionJoinPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [captions, setCaptions] = useState<CaptionRow[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("connecting");
  const bottomRef = useRef<HTMLDivElement>(null);
  const seenIds = useRef<Set<string>>(new Set());

  // Auto-scroll to latest caption
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [captions]);

  // Deduplicated caption adder
  const addCaption = useCallback((row: CaptionRow) => {
    if (seenIds.current.has(row.id)) return;
    seenIds.current.add(row.id);
    setCaptions(prev => [...prev, row]);
  }, []);

  useEffect(() => {
    if (!sessionId) {
      setStatus("not_found");
      return;
    }

    let realtimeChannel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    async function init() {
      console.log("[SessionJoin] Initializing for session:", sessionId);

      // Check session status
      const { data: session, error } = await supabase
        .from("sessions")
        .select("id, status")
        .eq("id", sessionId!)
        .single();

      if (cancelled) return;

      if (error || !session) {
        console.log("[SessionJoin] Session not found:", error?.message);
        setStatus("not_found");
        return;
      }

      if (session.status !== "active") {
        setStatus("ended");
        return;
      }

      setStatus("active");

      // Load recent captions (last 200)
      const { data: existing } = await supabase
        .from("session_captions")
        .select("id, caption_text, created_at")
        .eq("session_id", sessionId!)
        .order("created_at", { ascending: true })
        .limit(200);

      if (cancelled) return;

      if (existing) {
        for (const row of existing as CaptionRow[]) {
          seenIds.current.add(row.id);
        }
        setCaptions(existing as CaptionRow[]);
      }

      // Subscribe to realtime new captions
      console.log("[SessionJoin] Setting up realtime subscription");
      realtimeChannel = supabase
        .channel(`session-captions-live:${sessionId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "session_captions",
            filter: `session_id=eq.${sessionId}`,
          },
          (payload) => {
            console.log("[SessionJoin] Realtime INSERT received:", payload.new);
            const row = payload.new as CaptionRow;
            addCaption(row);
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "sessions",
            filter: `id=eq.${sessionId}`,
          },
          (payload) => {
            const updated = payload.new as { status: string };
            console.log("[SessionJoin] Session status update:", updated.status);
            if (updated.status !== "active") {
              setStatus("ended");
            }
          }
        )
        .subscribe((subscriptionStatus, err) => {
          console.log("[SessionJoin] Subscription status:", subscriptionStatus, err || "");
          if (subscriptionStatus === "SUBSCRIBED") {
            setConnectionStatus("connected");
          } else if (subscriptionStatus === "CHANNEL_ERROR") {
            setConnectionStatus("error");
          } else if (subscriptionStatus === "TIMED_OUT") {
            setConnectionStatus("reconnecting");
          }
        });
    }

    init();

    return () => {
      cancelled = true;
      if (realtimeChannel) {
        console.log("[SessionJoin] Cleaning up realtime channel");
        supabase.removeChannel(realtimeChannel);
      }
    };
  }, [sessionId, addCaption]);

  // Combine all captions into one flowing text display
  const fullText = captions.map(c => c.caption_text).join(" ");

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Minimal header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-border">
        <span className="text-lg font-bold tracking-tight text-foreground">
          Hear<span className="text-primary">Mi</span>
        </span>
        <Link
          to="/"
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <Info className="h-3.5 w-3.5" />
          What is HearMi?
        </Link>
      </header>

      <main className="flex flex-col flex-1 p-4 max-w-2xl mx-auto w-full">

        {/* Loading */}
        {status === "loading" && (
          <div className="flex flex-1 items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              <p className="text-sm text-muted-foreground">Connecting to session…</p>
            </div>
          </div>
        )}

        {/* Not found */}
        {status === "not_found" && (
          <div className="flex flex-1 items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-center max-w-xs">
              <WifiOff className="h-10 w-10 text-muted-foreground/50" />
              <h1 className="text-xl font-semibold text-foreground">Session not found</h1>
              <p className="text-sm text-muted-foreground">
                This link may be invalid or the session may have already ended.
              </p>
              <Link to="/" className="text-sm text-primary font-medium hover:underline">
                Go to HearMi
              </Link>
            </div>
          </div>
        )}

        {/* Ended */}
        {status === "ended" && (
          <div className="flex flex-1 items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-center max-w-xs">
              <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                <WifiOff className="h-6 w-6 text-muted-foreground/60" />
              </div>
              <h1 className="text-xl font-semibold text-foreground">This session has ended</h1>
              <p className="text-sm text-muted-foreground">
                The host has ended this shared session. No conversations were recorded.
              </p>
              <Link to="/" className="text-sm text-primary font-medium hover:underline mt-1">
                Learn about HearMi
              </Link>
            </div>
          </div>
        )}

        {/* Active — Live Captions */}
        {status === "active" && (
          <div className="flex flex-col flex-1 gap-4 pt-2">
            {/* Live status bar */}
            <div className="flex items-center gap-2 rounded-xl bg-primary/5 border border-primary/20 px-4 py-2.5">
              <Wifi className="h-4 w-4 text-primary shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">Live captions</p>
                <p className="text-xs text-muted-foreground">Text appears as the host speaks</p>
              </div>
              {connectionStatus === "reconnecting" ? (
                <span className="flex items-center gap-1 text-xs text-amber-500 font-medium">
                  <WifiZero className="h-3.5 w-3.5 animate-pulse" />
                  Reconnecting…
                </span>
              ) : connectionStatus === "error" ? (
                <span className="flex items-center gap-1 text-xs text-destructive font-medium">
                  <WifiOff className="h-3.5 w-3.5" />
                  Disconnected
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs text-primary font-medium">
                  <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                  Live
                </span>
              )}
            </div>

            {/* Captions area */}
            <div className="flex-1 rounded-2xl border border-border bg-card p-5 overflow-y-auto min-h-[300px]">
              {fullText ? (
                <p className="caption-text text-foreground leading-relaxed">
                  {fullText}
                </p>
              ) : (
                <p className="text-muted-foreground text-base italic">
                  Waiting for the host to start speaking…
                </p>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Privacy note */}
            <p className="text-xs text-muted-foreground text-center pb-2">
              HearMi does not record or store conversations.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
