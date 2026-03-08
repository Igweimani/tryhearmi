/**
 * SigningAvatar — placeholder panel for MVP.
 * The real-time sign language avatar feature is in development.
 * This component is structured so the live avatar can be dropped in later
 * by replacing the placeholder JSX inside the exported component.
 */

import { HandMetal } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface Props {
  isActive: boolean;
  transcript: string;
}

// ─── Future: swap this component body with a real signing avatar ───────────
export default function SigningAvatar({ isActive }: Props) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-8 text-center">
      {/* Icon */}
      <div className="relative flex items-center justify-center h-16 w-16 rounded-2xl bg-primary/10 border border-primary/20">
        <HandMetal className="h-8 w-8 text-primary" strokeWidth={1.5} />
        {isActive && (
          <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-primary animate-pulse" />
        )}
      </div>

      {/* Title + subtitle */}
      <div className="space-y-1">
        <h3 className="text-base font-semibold text-foreground leading-tight">
          Real-time Sign Language Avatar
        </h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          HearMi will soon translate speech into sign language using an animated
          avatar to make conversations more accessible.
        </p>
      </div>

      {/* Status badge */}
      <Badge variant="secondary" className="text-xs font-medium tracking-wide">
        Avatar signing coming soon
      </Badge>

      {/* Development note */}
      <p className="text-[11px] text-muted-foreground/60 uppercase tracking-wider">
        Currently in development
      </p>
    </div>
  );
}
