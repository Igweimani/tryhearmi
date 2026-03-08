import { useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";

interface Props {
  transcript: string;
  isListening: boolean;
  isTranscribing: boolean;
}

export default function CaptionsPanel({ transcript, isListening, isTranscribing }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom as captions come in
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcript]);

  return (
    <section className="rounded-2xl border border-border bg-card p-4 min-h-[140px] flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Live Captions
        </span>
        {isTranscribing && (
          <span className="flex items-center gap-1.5 text-xs text-primary">
            <Loader2 className="h-3 w-3 animate-spin" />
            Processing…
          </span>
        )}
        {isListening && !isTranscribing && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-destructive animate-blink" />
            Recording
          </span>
        )}
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto"
        style={{ maxHeight: 200 }}
        aria-live="polite"
        aria-label="Live captions"
      >
        {!transcript && !isListening && (
          <p className="caption-text text-muted-foreground/50 leading-relaxed">
            Captions will appear here when listening starts…
          </p>
        )}
        {!transcript && isListening && (
          <p className="caption-text text-muted-foreground/60 leading-relaxed animate-pulse">
            Waiting for speech…
          </p>
        )}
        {transcript && (
          <p className="caption-text text-foreground leading-relaxed fade-up">
            {transcript}
          </p>
        )}
      </div>
    </section>
  );
}
