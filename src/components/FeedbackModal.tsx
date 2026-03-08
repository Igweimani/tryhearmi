import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Star, Loader2, X } from "lucide-react";

interface Props {
  sessionId: string;
  onClose: () => void;
}

export default function FeedbackModal({ sessionId, onClose }: Props) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (!rating) {
      toast({ title: "Please select a rating", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase.from("feedback").insert({
        user_id: user.id,
        session_id: sessionId,
        rating,
        feedback_text: feedbackText.trim() || null,
      });

      if (error) throw error;
      toast({ title: "Thank you for your feedback!" });
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not save feedback";
      toast({ title: "Error saving feedback", description: message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const displayRating = hoverRating || rating;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-foreground/20 backdrop-blur-sm">
      <div className="bg-card rounded-2xl border border-border shadow-overlay w-full max-w-md p-6 relative">
        {/* Close */}
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Close feedback"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5">
          <h2 className="text-xl font-bold text-foreground">Session complete</h2>
          <p className="text-sm text-muted-foreground mt-1">How did HearMi work for you?</p>
        </div>

        {/* Star rating */}
        <div className="mb-5">
          <p className="text-sm font-medium text-foreground mb-3">Rate this session</p>
          <div className="flex gap-2" role="group" aria-label="Star rating">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`${star} star${star !== 1 ? "s" : ""}`}
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
                className="transition-transform hover:scale-110 focus-visible:outline-none"
              >
                <Star
                  className="h-9 w-9"
                  fill={displayRating >= star ? "hsl(var(--warning))" : "transparent"}
                  color={displayRating >= star ? "hsl(var(--warning))" : "hsl(var(--muted-foreground))"}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Text feedback */}
        <div className="mb-6">
          <label className="text-sm font-medium text-foreground mb-2 block" htmlFor="feedback-text">
            What should we improve? <span className="text-muted-foreground font-normal">(optional)</span>
          </label>
          <Textarea
            id="feedback-text"
            placeholder="Share your thoughts…"
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            className="resize-none min-h-[80px]"
            maxLength={500}
          />
          <p className="text-xs text-muted-foreground mt-1 text-right">
            {feedbackText.length}/500
          </p>
        </div>

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose} disabled={loading}>
            Skip
          </Button>
          <Button className="flex-1" onClick={handleSubmit} disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Submit feedback
          </Button>
        </div>
      </div>
    </div>
  );
}
