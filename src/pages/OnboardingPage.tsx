import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ChevronRight } from "lucide-react";

interface Props {
  onComplete: () => void;
}

const AGE_RANGES = ["Under 18", "18–24", "25–34", "35–44", "45–54", "55+"];
const SIGN_LANGUAGES = ["ASL (American Sign Language)", "BSL (British Sign Language)", "Auslan", "LSF (French Sign Language)", "ISL (International Sign Language)", "Other"];

export default function OnboardingPage({ onComplete }: Props) {
  const [fullName, setFullName] = useState("");
  const [country, setCountry] = useState("");
  const [state, setState] = useState("");
  const [ageRange, setAgeRange] = useState("");
  const [signLanguage, setSignLanguage] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !country.trim() || !ageRange || !signLanguage) {
      toast({ title: "Please complete all required fields", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase
        .from("profiles")
        .upsert({
          user_id: user.id,
          email: user.email ?? null,
          full_name: fullName.trim(),
          country: country.trim(),
          state: state.trim() || null,
          age_range: ageRange,
          preferred_sign_language: signLanguage,
          onboarding_complete: true,
        }, { onConflict: "user_id" });

      if (error) throw error;
      onComplete();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not save profile";
      toast({ title: "Error saving profile", description: message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8">
          <div className="text-2xl font-bold tracking-tight text-foreground mb-1">
            Hear<span className="text-primary">Mi</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground mt-4 mb-1">
            Just a few quick details
          </h1>
          <p className="text-muted-foreground text-sm">
            Help us personalise HearMi for you. This takes under a minute.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full name <span className="text-destructive">*</span></Label>
            <Input
              id="fullName"
              placeholder="Your name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="h-11"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="country">Country <span className="text-destructive">*</span></Label>
              <Input
                id="country"
                placeholder="e.g. United States"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="h-11"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="state">State / Region</Label>
              <Input
                id="state"
                placeholder="Optional"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="h-11"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Age range <span className="text-destructive">*</span></Label>
            <div className="flex flex-wrap gap-2">
              {AGE_RANGES.map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setAgeRange(range)}
                  className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                    ageRange === range
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/50"
                  }`}
                >
                  {range}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Preferred sign language <span className="text-destructive">*</span></Label>
            <div className="grid grid-cols-1 gap-2">
              {SIGN_LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setSignLanguage(lang)}
                  className={`rounded-lg border px-4 py-2.5 text-sm font-medium text-left transition-colors ${
                    signLanguage === lang
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border bg-card text-foreground hover:border-primary/40"
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          <Button type="submit" className="w-full h-12 text-base mt-2" disabled={loading}>
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <ChevronRight className="h-4 w-4 mr-2" />
            )}
            Let's go
          </Button>
        </form>
      </div>
    </div>
  );
}
