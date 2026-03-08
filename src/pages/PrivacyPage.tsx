import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

const sections = [
  {
    title: "Overview",
    content:
      "HearMi is an accessibility tool designed to help deaf, hard-of-hearing, and hearing people communicate in real time. Our goal is to make everyday conversations more accessible and inclusive. This page explains clearly what HearMi does — and does not — do with your information.",
  },
  {
    title: "Microphone access",
    content:
      "HearMi asks for microphone permission so it can convert nearby speech into live captions. The microphone is only active when you press Start Listening. It is never used in the background, and no audio is transmitted or stored on our servers.",
  },
  {
    title: "Your conversations are not stored",
    content:
      "HearMi does not record, store, or share your conversations. Everything you say or caption stays on your device during the session and is cleared when the session ends. We will never have access to what was said.",
  },
  {
    title: "Minimal data collection",
    content:
      "To help us improve HearMi, we may collect basic usage information such as session duration (for example, \"this session lasted 2 minutes\"). This data contains no speech content. We may also collect optional feedback you choose to share after a session. You are always in control of what feedback you submit.",
  },
  {
    title: "User accounts",
    content:
      "If you create a HearMi account, we store only the basic information needed to run your account — such as your email address and name. This information is used solely to provide the service and is never sold or shared with third parties.",
  },
  {
    title: "Our accessibility mission",
    content:
      "HearMi exists to reduce communication barriers for deaf and hard-of-hearing individuals. Privacy and trust are central to that mission. We believe that accessibility tools must be safe, transparent, and honest about how they work.",
  },
  {
    title: "Contact",
    content:
      "If you have any questions about privacy or how HearMi handles data, please get in touch with us at privacy@hearmi.app. We will always respond clearly and promptly.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="border-b border-border">
        <div className="container mx-auto flex h-16 items-center justify-between px-6">
          <Link to="/" className="text-xl font-bold tracking-tight text-foreground">
            Hear<span className="text-primary">Mi</span>
          </Link>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/">
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              Back to home
            </Link>
          </Button>
        </div>
      </nav>

      <main className="container mx-auto px-6 py-14 md:py-20 max-w-2xl">
        {/* Header */}
        <div className="mb-12">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary-light px-4 py-1.5 text-sm font-medium text-primary">
            <ShieldCheck className="h-4 w-4" />
            Plain language privacy policy
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-foreground mb-4">
            Privacy Policy
          </h1>
          <p className="text-muted-foreground text-base leading-relaxed">
            We believe privacy policies should be easy to understand. This one is written in plain
            language so you always know exactly what HearMi does and does not do with your data.
          </p>
        </div>

        {/* Sections */}
        <div className="flex flex-col gap-8">
          {sections.map((section, i) => (
            <div key={i} className="rounded-xl border border-border bg-card p-6">
              <h2 className="text-lg font-semibold text-foreground mb-3">{section.title}</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">{section.content}</p>
            </div>
          ))}
        </div>

        {/* Trust line */}
        <div className="mt-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-primary/70 shrink-0" />
          <span>HearMi does not store your conversations.</span>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-8">
        <div className="container mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-sm font-semibold text-foreground">
            Hear<span className="text-primary">Mi</span>
          </span>
          <p className="text-xs text-muted-foreground">
            An accessibility-first communication tool. Built for inclusion.
          </p>
        </div>
      </footer>
    </div>
  );
}
