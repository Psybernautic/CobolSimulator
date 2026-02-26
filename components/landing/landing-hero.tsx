import { BookOpenCheck, Building2, ShieldCheck, Workflow, Zap } from "lucide-react";

import { EnterCoreButton } from "@/components/landing/enter-core-button";
import { WorldGlobe } from "@/components/landing/world-globe";

const indicators = [
  {
    icon: BookOpenCheck,
    title: "Structured COBOL Curriculum",
    desc: "Progress from syntax basics to enterprise transaction patterns with guided lessons."
  },
  {
    icon: Workflow,
    title: "Transaction-Driven Learning",
    desc: "Every exercise is tied to real cross-border flows, message routing, and settlement logic."
  },
  {
    icon: Building2,
    title: "Mainframe Simulation",
    desc: "Train in a realistic operator console with live global banking nodes and execution feedback."
  },
  {
    icon: ShieldCheck,
    title: "Enterprise Readiness",
    desc: "Practice validation, resiliency, and production-safe debugging workflows used in financial systems."
  },
  {
    icon: Zap,
    title: "Run-Observe-Improve",
    desc: "Write COBOL, run on mainframe, inspect outcomes, and iterate with immediate visual telemetry."
  }
];

export function LandingHero() {
  return (
    <main className="relative h-screen overflow-hidden bg-background text-foreground">
      <div className="absolute inset-0 bg-grid-fade [background-size:100%_100%,44px_44px,44px_44px] opacity-55" />
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-y-0 -right-[40%] left-[6%] translate-y-10">
          <WorldGlobe />
        </div>
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_16%_20%,rgba(0,255,157,0.16),transparent_42%),radial-gradient(circle_at_82%_74%,rgba(41,168,255,0.2),transparent_40%),linear-gradient(to_bottom,rgba(8,10,11,0.32),rgba(8,10,11,0.9))]" />

      <section className="relative mx-auto h-full w-full max-w-[1800px] overflow-hidden px-3 pb-8 pt-8 sm:px-4 lg:px-6">
        <div className="max-w-[940px] space-y-8">
          <p className="inline-flex items-center rounded-full border border-electric/60 bg-black/45 px-3 py-1 text-xs uppercase tracking-[0.26em] text-electric backdrop-blur-sm">
            Global Reserve Bank // COBOL Operator Academy
          </p>

          <div className="space-y-5">
            <h1 className="max-w-5xl font-retro text-5xl uppercase leading-[0.88] tracking-[0.04em] text-terminal drop-shadow-[0_0_12px_rgba(0,255,157,0.45)] sm:text-6xl lg:text-7xl xl:text-8xl">
              Learn COBOL Through Global Money Movement
            </h1>
            <p className="max-w-3xl text-base text-foreground/85 sm:text-lg">
              COBOL Currency Core is an immersive learning platform where you master enterprise COBOL by executing realistic international banking scenarios across a live mainframe network globe.
            </p>
          </div>

          <EnterCoreButton />

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {indicators.map(({ icon: Icon, title, desc }) => (
              <article key={title} className="rounded-xl border border-white/12 bg-black/45 p-4 backdrop-blur-md">
                <Icon className="h-4 w-4 text-amber" />
                <h2 className="mt-3 text-sm font-semibold uppercase tracking-wider text-neon">{title}</h2>
                <p className="mt-1 text-xs text-foreground/70">{desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
