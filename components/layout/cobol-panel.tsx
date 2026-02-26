"use client";

import { CheckCircle2, ChevronLeft, CircleDashed, LifeBuoy, Play, TriangleAlert } from "lucide-react";

import { CobolEditor } from "@/components/layout/cobol-editor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CobolDiagnostic } from "@/lib/cobol-diagnostics";
import type { ExecutionStatus } from "@/lib/cobol-runtime";
import type { LessonStepProgress } from "@/lib/learning-path";

type CobolPanelProps = {
  value: string;
  onChange: (value: string) => void;
  onRun: () => void;
  status: ExecutionStatus;
  terminalLines: string[];
  amount: number;
  from: string;
  to: string;
  lessonTitle: string;
  lessonObjective: string;
  lessonSteps: LessonStepProgress[];
  showLessonCoach: boolean;
  hintedStep?: LessonStepProgress | null;
  canGoToPreviousHint: boolean;
  canRevealHint: boolean;
  onPreviousHint: () => void;
  onRevealHint: () => void;
  canLoadCanonicalSolution: boolean;
  onLoadCanonicalSolution: () => void;
  extraDiagnostics: CobolDiagnostic[];
};

export function CobolPanel({
  value,
  onChange,
  onRun,
  status,
  terminalLines,
  amount,
  from,
  to,
  lessonTitle,
  lessonObjective,
  lessonSteps,
  showLessonCoach,
  hintedStep,
  canGoToPreviousHint,
  canRevealHint,
  onPreviousHint,
  onRevealHint,
  canLoadCanonicalSolution,
  onLoadCanonicalSolution,
  extraDiagnostics
}: CobolPanelProps) {
  return (
    <Card className="flex h-full min-h-0 flex-col overflow-hidden bg-black/50">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="font-mono text-sm uppercase tracking-[0.16em] text-electric">COBOL Workbench</CardTitle>
          <Button onClick={onRun} variant="terminal" className="rounded-none px-3 py-1 text-[11px] uppercase">
            <Play className="mr-1 h-3.5 w-3.5" />
            RUN ON MAINFRAME
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
        <div className="max-h-[220px] shrink-0 overflow-y-auto rounded-lg border border-white/10 bg-black/45 p-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-electric">{lessonTitle}</p>
          <p className="mt-1 text-xs text-foreground/75">{lessonObjective}</p>
          {showLessonCoach ? (
            <>
              <div className="mt-3 space-y-1.5">
                {lessonSteps.map((step) => (
                  <p key={step.id} className={`flex items-start gap-2 text-[11px] ${step.passed ? "text-neon" : "text-foreground/70"}`}>
                    {step.passed ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <CircleDashed className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                    <span>
                      <span className="font-mono uppercase tracking-[0.08em]">{step.title}</span>
                      <span className="ml-1">{step.description}</span>
                    </span>
                  </p>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  className="h-7 rounded-none px-2 text-[10px] uppercase"
                  onClick={onPreviousHint}
                  disabled={!canGoToPreviousHint}
                >
                  <ChevronLeft className="mr-1 h-3.5 w-3.5" />
                  Previous Hint
                </Button>
                <Button
                  variant="ghost"
                  className="h-7 rounded-none px-2 text-[10px] uppercase"
                  onClick={onRevealHint}
                  disabled={!canRevealHint}
                >
                  <LifeBuoy className="mr-1 h-3.5 w-3.5" />
                  Reveal Next Hint
                </Button>
                {canLoadCanonicalSolution ? (
                  <Button variant="terminal" className="h-7 rounded-none px-2 text-[10px] uppercase" onClick={onLoadCanonicalSolution}>
                    Load Canonical Solution
                  </Button>
                ) : null}
              </div>
            </>
          ) : null}
          {showLessonCoach && hintedStep ? (
            <p className="mt-2 rounded border border-amber/40 bg-amber/10 px-2 py-1 text-[11px] text-amber">
              HINT: {hintedStep.hint}
            </p>
          ) : null}
          {!showLessonCoach ? (
            <p className="mt-2 rounded border border-electric/30 bg-electric/10 px-2 py-1 text-[11px] text-electric">
              Sandbox Tip: Use Job Queue to replay or load code from previous runs.
            </p>
          ) : null}
        </div>

        <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-neon/30 bg-[#030707]">
          <CobolEditor value={value} onChange={onChange} height="100%" additionalDiagnostics={extraDiagnostics} />
        </div>

        <div
          className={`max-h-[220px] shrink-0 overflow-auto rounded-lg border p-4 font-mono text-xs ${
            status === "error"
              ? "border-red-500/40 bg-red-950/30 text-red-200"
              : "border-neon/35 bg-black text-terminal"
          }`}
        >
          <p className="mb-2 flex items-center gap-2 font-retro text-2xl uppercase tracking-wider">
            SYSOUT
            {status === "error" ? <TriangleAlert className="h-4 w-4 text-red-300" /> : null}
          </p>
          <div className="space-y-1.5">
            {terminalLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <p className="mt-3 border-t border-white/10 pt-2 text-[11px] uppercase tracking-[0.14em] text-amber">
            Route {from} to {to} // Amount USD {amount.toFixed(2)}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
