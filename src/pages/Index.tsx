import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Mic, Subtitles, Volume2, ArrowRight, CheckCircle, ShieldCheck } from "lucide-react";

const steps = [
  {
    number: "01",
    icon: Mic,
    title: "Start Listening",
    desc: "Tap Start Listening. HearMi captures speech through your device microphone.",
    note: null,
  },
  {
    number: "02",
    icon: Subtitles,
    title: "Read live captions",
    desc: "Live captions appear instantly so deaf users can follow the conversation.",
    note: "Sign-language avatar coming soon.",
  },
  {
    number: "03",
    icon: Volume2,
    title: "Type and speak back",
    desc: "Type a reply and HearMi speaks it out loud to bridge the conversation.",
    note: null,
  },
];

const audiences = [
  "Deaf or hard-of-hearing individuals",
  "Hearing people communicating with deaf users",
  "Schools and educational settings",
  "Hospitals and healthcare services",
  "Public services and government offices",
  "Everyday conversation settings",
];

export default function Index() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="border-b border-border bg-background/95 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto flex h-16 items-center justify-between px-6">
          <span className="text-xl font-bold tracking-tight text-foreground">
            Hear<span className="text-primary">Mi</span>
          </span>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/auth">Sign in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link to="/auth">Try the demo</Link>
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero — white with subtle teal gradient */}
      <section
        className="bg-background"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 50% -10%, hsl(186 72% 32% / 0.07) 0%, transparent 70%), hsl(var(--background))",
        }}
      >
        <div className="container mx-auto px-6 py-20 md:py-28">
          <div className="mx-auto max-w-2xl text-center">
            {/* Accessibility badge */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-accent/60 px-4 py-1.5 text-sm font-medium text-primary">
              <span className="h-2 w-2 rounded-full bg-primary" />
              Accessibility communication tool
            </div>

            <h1 className="mb-6 text-4xl font-bold leading-tight tracking-tight text-foreground md:text-5xl lg:text-[3.5rem]">
              Your phone becomes your{" "}
              <span className="text-primary">ears and voice</span> in real-time conversations.
            </h1>

            <p className="mb-10 text-lg text-muted-foreground leading-relaxed max-w-xl mx-auto">
              HearMi helps deaf and hearing people communicate naturally using live captions,
              spoken replies, and sign language translation.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button size="lg" className="text-base px-8" asChild>
                <Link to="/auth">
                  Try the demo
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="text-base px-8" asChild>
                <Link to="/auth">Sign in</Link>
              </Button>
            </div>
          </div>

          {/* Conversation flow illustration */}
          <div className="mt-16 mx-auto max-w-3xl">
            <div className="rounded-2xl border border-border bg-card shadow-md p-6 md:p-8">
              <div className="grid grid-cols-3 gap-4 items-center">
                {/* Speaker side */}
                <div className="rounded-xl bg-secondary p-4 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                    <Mic className="h-5 w-5 text-primary" />
                  </div>
                  <p className="text-xs font-medium text-foreground">Hearing person</p>
                  <p className="text-xs text-muted-foreground mt-1">Speaks</p>
                </div>

                {/* Centre — HearMi bridge */}
                <div className="text-center">
                  <div className="mx-auto mb-2 w-full flex items-center gap-1">
                    <div className="h-px flex-1 bg-primary/30" />
                    <div className="rounded-full border-2 border-primary bg-background px-3 py-1">
                      <span className="text-xs font-bold text-primary">HearMi</span>
                    </div>
                    <div className="h-px flex-1 bg-primary/30" />
                  </div>
                  <div className="rounded-lg bg-primary/5 border border-primary/15 p-2 mt-2">
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      "Nice to meet you, how can I help?"
                    </p>
                  </div>
                </div>

                {/* Deaf side */}
                <div className="rounded-xl bg-secondary p-4 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                    <Subtitles className="h-5 w-5 text-primary" />
                  </div>
                  <p className="text-xs font-medium text-foreground">Deaf user</p>
                  <p className="text-xs text-muted-foreground mt-1">Reads live captions</p>
                </div>
              </div>

              {/* Privacy reassurance below conversation flow */}
              <div className="mt-5 pt-4 border-t border-border flex items-center justify-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-primary/60 shrink-0" />
                <p className="text-xs text-muted-foreground">
                  HearMi processes speech only to generate captions and spoken replies. Conversations are not recorded or stored.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why HearMi Exists — light grey */}
      <section className="bg-secondary/40 border-t border-border">
        <div className="container mx-auto px-6 py-20">
          <div className="mx-auto max-w-4xl grid md:grid-cols-2 gap-12 items-center">
            {/* Left: minimal SVG illustration */}
            <div className="flex justify-center">
              <svg
                viewBox="0 0 280 240"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-full max-w-[280px] text-primary"
                aria-label="Illustration showing a hearing person speaking and a deaf person reading captions"
                role="img"
              >
                {/* Hearing person — left */}
                {/* Head */}
                <circle cx="60" cy="52" r="22" stroke="currentColor" strokeWidth="2" />
                {/* Body */}
                <path d="M60 74 L60 120" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                {/* Arms */}
                <path d="M60 88 L36 106" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M60 88 L84 106" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                {/* Legs */}
                <path d="M60 120 L44 150" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M60 120 L76 150" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                {/* Speech bubble */}
                <rect x="86" y="30" width="72" height="36" rx="10" stroke="currentColor" strokeWidth="1.5" fill="hsl(186 72% 32% / 0.06)" />
                <path d="M86 50 L74 58 L90 54" fill="hsl(186 72% 32% / 0.06)" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                {/* Sound waves in bubble */}
                <path d="M100 44 Q106 48 100 52" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                <path d="M108 41 Q117 48 108 55" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                <path d="M117 38 Q129 48 117 58" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" />

                {/* Arrow + HearMi label */}
                <path d="M162 66 L198 66" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 3" strokeLinecap="round" />
                <polygon points="198,62 206,66 198,70" fill="currentColor" />
                <text x="168" y="60" fontSize="9" fill="currentColor" fontFamily="system-ui" opacity="0.6">HearMi</text>

                {/* Captions box — centre-right */}
                <rect x="148" y="78" width="86" height="44" rx="8" stroke="currentColor" strokeWidth="1.5" fill="hsl(186 72% 32% / 0.06)" />
                <line x1="158" y1="94" x2="224" y2="94" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
                <line x1="158" y1="104" x2="212" y2="104" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.35" />
                <line x1="158" y1="114" x2="200" y2="114" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.2" />

                {/* Deaf person — right */}
                {/* Head */}
                <circle cx="220" cy="52" r="22" stroke="currentColor" strokeWidth="2" />
                {/* Body */}
                <path d="M220 74 L220 120" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                {/* Arms — one pointing at captions */}
                <path d="M220 88 L196 106" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M220 88 L244 106" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                {/* Legs */}
                <path d="M220 120 L204 150" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M220 120 L236 150" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />

                {/* Bottom label */}
                <text x="36" y="170" fontSize="9" fill="currentColor" fontFamily="system-ui" opacity="0.55">Hearing person</text>
                <text x="190" y="170" fontSize="9" fill="currentColor" fontFamily="system-ui" opacity="0.55">Deaf user</text>
              </svg>
            </div>

            {/* Right: text */}
            <div>
              <h2 className="text-3xl font-bold text-foreground mb-5">Why HearMi exists</h2>
              <p className="text-muted-foreground text-base leading-relaxed mb-4">
                Millions of deaf and hard-of-hearing people face daily barriers when communicating
                with hearing individuals. Conversations in schools, hospitals, workplaces, and
                everyday settings can become difficult without accessible tools.
              </p>
              <p className="text-muted-foreground text-base leading-relaxed">
                HearMi was created to make those conversations easier — turning speech into live
                captions and enabling spoken replies in real time.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works — white */}
      <section className="bg-background border-t border-border">
        <div className="container mx-auto px-6 py-20">
          <div className="mx-auto max-w-2xl text-center mb-12">
            <h2 className="text-3xl font-bold text-foreground mb-3">How it works</h2>
            <p className="text-muted-foreground text-lg">Three steps to bridge any conversation.</p>
          </div>

          <div className="mx-auto max-w-3xl grid md:grid-cols-3 gap-6">
            {steps.map((step) => (
              <div key={step.number} className="rounded-xl bg-card border border-border p-6">
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-2xl font-bold text-primary/30 font-mono">{step.number}</span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                    <step.icon className="h-5 w-5 text-primary" />
                  </div>
                </div>
                <h3 className="font-semibold text-foreground mb-2">{step.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                {step.note && (
                  <p className="mt-3 text-xs text-primary/70 font-medium italic">{step.note}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who HearMi Helps — light grey */}
      <section className="bg-secondary/40 border-t border-border">
        <div className="container mx-auto px-6 py-20">
          <div className="mx-auto max-w-2xl">
            <div className="text-center mb-10">
              <h2 className="text-3xl font-bold text-foreground mb-3">Who HearMi helps</h2>
              <p className="text-muted-foreground text-lg">
                Anyone who needs to communicate across the hearing gap.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {audiences.map((audience) => (
                <div
                  key={audience}
                  className="flex items-center gap-3 rounded-lg border border-border bg-card p-4"
                >
                  <CheckCircle className="h-4 w-4 text-primary flex-shrink-0" />
                  <span className="text-sm text-foreground">{audience}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA — teal */}
      <section className="bg-primary border-t border-primary">
        <div className="container mx-auto px-6 py-20 text-center">
          <h2 className="text-3xl font-bold text-primary-foreground mb-4">
            Ready to bridge the conversation?
          </h2>
          <p className="text-primary-foreground/80 text-lg mb-8 max-w-md mx-auto">
            Start using HearMi today. No setup. No complexity. Just communication.
          </p>
          <Button
            size="lg"
            className="text-base px-8 bg-background text-primary hover:bg-secondary"
            asChild
          >
            <Link to="/auth">
              Start using HearMi
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-background">
        <div className="container mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-sm font-semibold text-foreground">
            Hear<span className="text-primary">Mi</span>
          </span>
          <div className="flex items-center gap-4">
            <p className="text-xs text-muted-foreground">
              An accessibility-first communication tool. Built for inclusion.
            </p>
            <Link
              to="/privacy"
              className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground transition-colors"
            >
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
