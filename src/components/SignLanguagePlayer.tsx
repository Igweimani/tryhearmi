/**
 * SignLanguagePlayer — plays sign animations sequentially from a queue.
 * MVP uses CSS-animated placeholder cards. Swap in video/3D when ready.
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { captionToSigns, getLibrarySize, type SignEntry } from "@/lib/signLibrary";
import { Badge } from "@/components/ui/badge";
import { HandMetal } from "lucide-react";

interface Props {
  /** Full transcript text — new words are diff'd and queued */
  transcript: string;
  /** Whether the system is actively listening */
  isActive: boolean;
}

export default function SignLanguagePlayer({ transcript, isActive }: Props) {
  const [currentSign, setCurrentSign] = useState<SignEntry | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const queueRef = useRef<SignEntry[]>([]);
  const lastProcessedRef = useRef("");
  const playingRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Process new transcript words into sign queue ──────────────────────────
  useEffect(() => {
    if (!transcript) return;

    // Only process new text
    const prev = lastProcessedRef.current;
    if (transcript.length <= prev.length) return;

    const newText = transcript.slice(prev.length).trim();
    if (!newText) return;

    lastProcessedRef.current = transcript;

    const newSigns = captionToSigns(newText);
    if (newSigns.length > 0) {
      queueRef.current.push(...newSigns);
      console.log(`[SignAvatar] Queued ${newSigns.length} signs, queue size: ${queueRef.current.length}`);
    }
  }, [transcript]);

  // ── Sequential playback loop ──────────────────────────────────────────────
  const playNext = useCallback(() => {
    if (playingRef.current) return;

    const next = queueRef.current.shift();
    if (!next) {
      setCurrentSign(null);
      setIsPlaying(false);
      return;
    }

    playingRef.current = true;
    setCurrentSign(next);
    setIsPlaying(true);
    console.log(`[SignAvatar] Playing: ${next.label} (${next.duration}ms)`);

    timeoutRef.current = setTimeout(() => {
      playingRef.current = false;
      playNext();
    }, next.duration);
  }, []);

  // Poll for new signs in the queue
  useEffect(() => {
    const interval = setInterval(() => {
      if (!playingRef.current && queueRef.current.length > 0) {
        playNext();
      }
    }, 200);

    return () => {
      clearInterval(interval);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [playNext]);

  // Reset when transcript clears
  useEffect(() => {
    if (!transcript) {
      lastProcessedRef.current = "";
      queueRef.current = [];
      playingRef.current = false;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setCurrentSign(null);
      setIsPlaying(false);
    }
  }, [transcript]);

  const libSize = getLibrarySize();

  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-6 min-h-[220px]">
      {/* Sign display area */}
      <div className="relative flex items-center justify-center w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-primary/5 border-2 border-primary/20 transition-all duration-300">
        {currentSign && isPlaying ? (
          <div
            key={currentSign.id + Date.now()}
            className="flex flex-col items-center gap-1 animate-fade-in"
          >
            <span className="text-5xl sm:text-6xl" role="img" aria-label={currentSign.label}>
              {currentSign.emoji}
            </span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1 text-muted-foreground/40">
            <HandMetal className="h-10 w-10" strokeWidth={1.2} />
          </div>
        )}

        {/* Active pulse ring */}
        {(isPlaying || isActive) && (
          <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-primary animate-pulse" />
        )}
      </div>

      {/* Current sign label */}
      {currentSign && isPlaying ? (
        <p className="text-lg font-semibold text-foreground animate-fade-in">
          {currentSign.label}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground/60">
          {isActive ? "Waiting for signs…" : "Signs will appear when listening starts"}
        </p>
      )}

      {/* Queue indicator */}
      {queueRef.current.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {queueRef.current.length} sign{queueRef.current.length !== 1 ? "s" : ""} queued
        </p>
      )}

      {/* Beta badge + library size */}
      <div className="flex items-center gap-2 mt-1">
        <Badge variant="secondary" className="text-[10px] font-medium tracking-wide">
          Sign Avatar (Beta)
        </Badge>
        <span className="text-[10px] text-muted-foreground/50">
          {libSize.total} signs available
        </span>
      </div>
    </div>
  );
}
