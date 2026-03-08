import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Volume2, Loader2 } from "lucide-react";

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSpeak: () => void;
  isSpeaking: boolean;
}

export default function ReplyPanel({ value, onChange, onSpeak, isSpeaking }: Props) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Your Reply
        </span>
        <span className="text-xs text-muted-foreground">Type · Press Speak</span>
      </div>

      <Textarea
        placeholder="Type your reply here…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="resize-none text-base leading-relaxed min-h-[80px] border-border focus-visible:ring-primary"
        aria-label="Type your reply"
        onKeyDown={(e) => {
          // Ctrl/Cmd + Enter to speak
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            onSpeak();
          }
        }}
      />

      <Button
        className="w-full h-12 text-base font-semibold gap-2"
        onClick={onSpeak}
        disabled={isSpeaking || !value.trim()}
      >
        {isSpeaking ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            Speaking…
          </>
        ) : (
          <>
            <Volume2 className="h-5 w-5" />
            Speak
          </>
        )}
      </Button>

      <p className="text-xs text-center text-muted-foreground">
        Tip: Ctrl + Enter to speak quickly
      </p>
    </section>
  );
}
