import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";
import Index from "./pages/Index";
import AuthPage from "./pages/AuthPage";
import OnboardingPage from "./pages/OnboardingPage";
import AppPage from "./pages/AppPage";
import PrivacyPage from "./pages/PrivacyPage";
import NotFound from "./pages/NotFound";
import SharedSessionPage from "./pages/SharedSessionPage";
import SessionJoinPage from "./pages/SessionJoinPage";

// Wrapper to extract sessionId from URL params and pass to SharedSessionPage
function SharedSessionHostWrapper() {
  const { sessionId } = useParams<{ sessionId: string }>();
  if (!sessionId) return <Navigate to="/app" replace />;
  return <SharedSessionPage sessionId={sessionId} />;
}

const queryClient = new QueryClient();

function AppRoutes() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [onboardingComplete, setOnboardingComplete] = useState<boolean | null>(null);

  useEffect(() => {
    // Set up auth state listener BEFORE getting session
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        setTimeout(async () => {
          const { data } = await supabase
            .from("profiles")
            .select("onboarding_complete")
            .eq("user_id", session.user.id)
            .single();
          setOnboardingComplete(data?.onboarding_complete ?? false);
          setLoading(false);
        }, 0);
      } else {
        setOnboardingComplete(null);
        setLoading(false);
      }
    });

    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        setUser(null);
        setOnboardingComplete(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <p className="text-muted-foreground text-sm">Loading HearMi…</p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={user ? <Navigate to="/app" replace /> : <Index />} />
      <Route path="/auth" element={user ? <Navigate to="/app" replace /> : <AuthPage />} />
      <Route
        path="/onboarding"
        element={
          !user ? <Navigate to="/auth" replace /> :
          onboardingComplete ? <Navigate to="/app" replace /> :
          <OnboardingPage onComplete={() => setOnboardingComplete(true)} />
        }
      />
      <Route
        path="/app"
        element={
          !user ? <Navigate to="/auth" replace /> :
          onboardingComplete === false ? <Navigate to="/onboarding" replace /> :
          <AppPage />
        }
      />
      {/* Shared Session host view — requires auth */}
      <Route
        path="/session/host/:sessionId"
        element={
          !user ? <Navigate to="/auth" replace /> :
          <SharedSessionHostWrapper />
        }
      />
      {/* Public participant join — no auth required */}
      <Route path="/session/:sessionId" element={<SessionJoinPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
