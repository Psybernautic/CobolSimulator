"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { CyberpunkAmbience } from "@/components/audio/cyberpunk-ambience";
import { CobolPanel } from "@/components/layout/cobol-panel";
import { LessonSidebar, type JobQueueItem, type SidebarModule } from "@/components/layout/lesson-sidebar";
import { VisualizationPanel } from "@/components/layout/visualization-panel";
import { runCobolProgram, type ExecutionStatus } from "@/lib/cobol-runtime";
import {
  evaluateLessonDraft,
  evaluateLessonSubmission,
  getLessonById,
  getLessonStepDiagnostics,
  learningPath
} from "@/lib/learning-path";

type TransferBurst = {
  id: number;
  from: string;
  to: string;
  status: ExecutionStatus;
};

type JobRecord = JobQueueItem & {
  source: string;
  output: string[];
};

type BankNode = {
  name: string;
  lat: number;
  lon: number;
};

const bankNodes: BankNode[] = [
  { name: "NYC", lat: 40.7128, lon: -74.006 },
  { name: "SFO", lat: 37.7749, lon: -122.4194 },
  { name: "LON", lat: 51.5072, lon: -0.1276 },
  { name: "FRA", lat: 50.1109, lon: 8.6821 },
  { name: "TKY", lat: 35.6764, lon: 139.6501 },
  { name: "SHA", lat: 31.2304, lon: 121.4737 },
  { name: "MUM", lat: 19.076, lon: 72.8777 },
  { name: "MOW", lat: 55.7558, lon: 37.6173 },
  { name: "SGP", lat: 1.3521, lon: 103.8198 },
  { name: "CAI", lat: 30.0444, lon: 31.2357 },
  { name: "JNB", lat: -26.2041, lon: 28.0473 },
  { name: "SAO", lat: -23.5505, lon: -46.6333 },
  { name: "BUE", lat: -34.6037, lon: -58.3816 },
  { name: "SYD", lat: -33.8688, lon: 151.2093 },
];

const nodeAlias: Record<string, string> = {
  NYC: "NYC",
  NEW: "NYC",
  LON: "LON",
  LONDON: "LON",
  FRA: "FRA",
  FRANKFURT: "FRA",
  TOK: "TKY",
  TKY: "TKY",
  TOKYO: "TKY",
  SHA: "SHA",
  SHANGHAI: "SHA",
  CHN: "SHA",
  MUM: "MUM",
  MUMBAI: "MUM",
  BOM: "MUM",
  IND: "MUM",
  MOW: "MOW",
  MOSCOW: "MOW",
  RUS: "MOW",
  SIN: "SGP",
  SGP: "SGP",
  SINGAPORE: "SGP",
  CAI: "CAI",
  CAIRO: "CAI",
  JNB: "JNB",
  JOHANNESBURG: "JNB",
  SAO: "SAO",
  SAOPAULO: "SAO",
  BUE: "BUE",
  BUENOSAIRES: "BUE",
  SYD: "SYD",
  SFO: "SFO"
};

function normalizeNode(input: string): string {
  return nodeAlias[input.toUpperCase()] ?? "NYC";
}

function toRadians(value: number): number {
  return value * (Math.PI / 180);
}

function estimateTransferDurationMs(
  from: string,
  to: string,
  status: ExecutionStatus,
  animationSpeed: number
): number {
  const source = bankNodes.find((node) => node.name === normalizeNode(from)) ?? bankNodes[0];
  const destination = bankNodes.find((node) => node.name === normalizeNode(to)) ?? bankNodes[1];
  const lat1 = toRadians(source.lat);
  const lat2 = toRadians(destination.lat);
  const dLat = lat2 - lat1;
  const dLon = toRadians(destination.lon - source.lon);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const a = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  const centralAngle = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));

  const globeRadius = 3.06;
  const estimatedPathLength = Math.max(0.9, globeRadius * centralAngle * 1.12);
  const globalSpeed = Math.max(0.2, animationSpeed);
  const speedBoost = status === "success" ? 1.15 : status === "error" ? 0.6 : 0.85;
  const speedUnits = 0.825 * globalSpeed * speedBoost;
  const travelSeconds = estimatedPathLength / Math.max(speedUnits, 1e-6);

  // Include lead-in and fade-out so tail reaches and disappears into destination.
  const totalSeconds = travelSeconds + 3.2;
  return Math.min(26000, Math.max(9000, Math.round(totalSeconds * 1000)));
}

export function DashboardShell() {
  const successSfxRef = useRef<HTMLAudioElement | null>(null);
  const sandboxStarterCode = `       IDENTIFICATION DIVISION.
       PROGRAM-ID. SANDBOX-RUN.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-CURRENCY    PIC X(3) VALUE "USD".
       01 WS-AMOUNT      PIC 9(5)V99 VALUE 500.00.
       01 WS-ROUTE       PIC X(12) VALUE "NYC->SGP".

       PROCEDURE DIVISION.
           DISPLAY WS-CURRENCY WS-AMOUNT WS-ROUTE
           STOP RUN.`;
  const [activeModule, setActiveModule] = useState<SidebarModule>("lessons");
  const [selectedLessonId, setSelectedLessonId] = useState(learningPath[0].id);
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([]);
  const [hintRevealByLesson, setHintRevealByLesson] = useState<Record<string, number>>({});
  const [failedAttemptsByLesson, setFailedAttemptsByLesson] = useState<Record<string, number>>({});
  const [sandboxSource, setSandboxSource] = useState(sandboxStarterCode);
  const [jobQueue, setJobQueue] = useState<JobRecord[]>([]);
  const [lessonDrafts, setLessonDrafts] = useState<Record<string, string>>(
    () => Object.fromEntries(learningPath.map((lesson) => [lesson.id, lesson.starterCode]))
  );
  const [status, setStatus] = useState<ExecutionStatus>("idle");
  const [animationSpeed, setAnimationSpeed] = useState(0.6);
  const [zoomDistance, setZoomDistance] = useState(7);
  const [activeTransfers, setActiveTransfers] = useState<TransferBurst[]>([]);
  const [terminalLines, setTerminalLines] = useState<string[]>([
    "SYSTEM READY // WAITING FOR OPERATOR",
    "ENTER COBOL PROGRAM AND RUN"
  ]);
  const [amount, setAmount] = useState(100);
  const [route, setRoute] = useState({ from: "NYC", to: "LON" });
  const transferTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const transferIdRef = useRef(1);
  const runIdRef = useRef(1);
  const activeLesson = useMemo(() => getLessonById(selectedLessonId), [selectedLessonId]);
  const lessonSource = lessonDrafts[selectedLessonId] ?? activeLesson.starterCode;
  const source = activeModule === "sandbox" ? sandboxSource : lessonSource;
  const lessonSteps = useMemo(
    () => (activeModule === "lessons" ? evaluateLessonDraft(selectedLessonId, source) : []),
    [activeModule, selectedLessonId, source]
  );
  const hintRevealCount = hintRevealByLesson[selectedLessonId] ?? 0;
  const lessonStepCount = lessonSteps.length;
  const canGoToPreviousHint = hintRevealCount > 0;
  const canRevealHint = hintRevealCount < lessonStepCount;
  const hintedStep =
    hintRevealCount > 0 && lessonStepCount > 0
      ? lessonSteps[Math.min(hintRevealCount - 1, lessonStepCount - 1)]
      : null;
  const lessonHintDiagnostics = useMemo(
    () => (activeModule === "lessons" ? getLessonStepDiagnostics(selectedLessonId, source, hintRevealCount) : []),
    [activeModule, hintRevealCount, selectedLessonId, source]
  );
  const canLoadCanonicalSolution = activeModule === "lessons" && (failedAttemptsByLesson[selectedLessonId] ?? 0) >= 2;

  const statusLabel = useMemo(() => {
    if (status === "success") return "SETTLEMENT HEALTHY";
    if (status === "error") return "ABEND DETECTED";
    return "SYSTEM IDLE";
  }, [status]);

  useEffect(() => {
    const successSfx = new Audio("/audio/lesson-success-impact.wav");
    successSfx.preload = "auto";
    successSfx.volume = 0.5;
    successSfxRef.current = successSfx;

    return () => {
      transferTimersRef.current.forEach((timer) => clearTimeout(timer));
      transferTimersRef.current.clear();
      successSfxRef.current?.pause();
      successSfxRef.current = null;
    };
  }, []);

  const addTransfer = (from: string, to: string, transferStatus: ExecutionStatus) => {
    const transferId = transferIdRef.current;
    transferIdRef.current += 1;
    setActiveTransfers((current) => [...current, { id: transferId, from, to, status: transferStatus }]);
    const transferDuration = estimateTransferDurationMs(from, to, transferStatus, animationSpeed);
    const timer = setTimeout(() => {
      setActiveTransfers((current) => current.filter((transfer) => transfer.id !== transferId));
      transferTimersRef.current.delete(transferId);
    }, transferDuration);
    transferTimersRef.current.set(transferId, timer);
  };

  const runProgram = async () => {
    setTerminalLines(["SUBMITTING JOB TO REGION CLUSTER...", "ALLOCATING CURRENCY CHANNELS..."]);
    const result = await runCobolProgram(source);
    const runId = runIdRef.current;
    runIdRef.current += 1;

    let effectiveStatus: ExecutionStatus = result.status;
    let nextTerminalLines: string[] = result.output;

    if (activeModule === "lessons") {
      const evaluation = evaluateLessonSubmission(selectedLessonId, source, result);
      effectiveStatus = evaluation.passed ? result.status : "error";
      nextTerminalLines = [...result.output, " ", ...evaluation.feedback];

      if (evaluation.passed) {
        setCompletedLessonIds((current) => (current.includes(selectedLessonId) ? current : [...current, selectedLessonId]));
        setFailedAttemptsByLesson((current) => ({ ...current, [selectedLessonId]: 0 }));
        const successSfx = successSfxRef.current;
        if (successSfx) {
          successSfx.currentTime = 0;
          void successSfx.play().catch(() => {
            // ignore playback errors if browser blocks audio
          });
        }
      } else {
        setFailedAttemptsByLesson((current) => ({
          ...current,
          [selectedLessonId]: (current[selectedLessonId] ?? 0) + 1
        }));
      }
    } else {
      nextTerminalLines = [...result.output, " ", "SANDBOX RUN COMPLETE // LESSON GATING DISABLED"];
    }

    setStatus(effectiveStatus);
    setAmount(result.amount);
    setRoute({ from: result.from, to: result.to });
    setTerminalLines(nextTerminalLines);
    addTransfer(result.from, result.to, effectiveStatus);
    setJobQueue((current) => [
      {
        id: runId,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        from: result.from,
        to: result.to,
        status: effectiveStatus,
        amount: result.amount,
        lessonId: activeModule === "lessons" ? selectedLessonId : undefined,
        module: activeModule,
        source,
        output: nextTerminalLines
      },
      ...current
    ].slice(0, 25));
  };

  return (
    <main className="h-screen overflow-hidden bg-background px-2 py-4 sm:px-3 lg:px-4">
      <header className="mx-auto flex max-w-[1800px] items-center justify-between rounded-xl border border-white/10 bg-black/45 px-4 py-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-electric">Global Reserve Bank</p>
          <h1 className="font-retro text-4xl uppercase text-terminal">Operator Console</h1>
        </div>
        <div className="flex items-center gap-2">
          <div
            className={`rounded-md border px-3 py-2 font-mono text-xs ${
              status === "error"
                ? "border-red-500/60 bg-red-500/10 text-red-300"
                : "border-neon/50 bg-neon/10 text-neon"
            }`}
          >
            NODE STATUS: {statusLabel}
          </div>
          <CyberpunkAmbience className="rounded-md px-3 py-2" />
        </div>
      </header>

      <section className="mx-auto mt-4 grid h-[calc(100vh-132px)] max-w-[1800px] min-h-0 gap-4 lg:grid-cols-[220px_minmax(0,1fr)_520px] xl:grid-cols-[240px_minmax(0,1fr)_560px]">
        <LessonSidebar
          activeModule={activeModule}
          onChangeModule={(module) => {
            setActiveModule(module);
            setStatus("idle");
            if (module === "lessons") {
              setTerminalLines([
                `LESSON LOADED: ${activeLesson.level} // ${activeLesson.title}`,
                "EDIT COBOL AND RUN ON MAINFRAME"
              ]);
            } else if (module === "sandbox") {
              setTerminalLines(["SANDBOX READY // LESSON GATING DISABLED", "WRITE COBOL AND RUN"]);
            } else {
              setTerminalLines(["JOB QUEUE READY", "REPLAY OR LOAD PREVIOUS RUNS"]);
            }
          }}
          selectedLessonId={selectedLessonId}
          completedLessonIds={completedLessonIds}
          onSelectLesson={(lessonId) => {
            setActiveModule("lessons");
            setSelectedLessonId(lessonId);
            setStatus("idle");
            setTerminalLines([
              `LESSON LOADED: ${getLessonById(lessonId).level} // ${getLessonById(lessonId).title}`,
              "EDIT COBOL AND RUN ON MAINFRAME"
            ]);
          }}
          jobQueue={jobQueue}
          onReplayJob={(jobId) => {
            const job = jobQueue.find((entry) => entry.id === jobId);
            if (!job) return;
            setStatus(job.status);
            setAmount(job.amount);
            setRoute({ from: job.from, to: job.to });
            setTerminalLines(job.output);
            addTransfer(job.from, job.to, job.status);
          }}
          onLoadJobCode={(jobId) => {
            const job = jobQueue.find((entry) => entry.id === jobId);
            if (!job) return;
            if (job.module === "lessons" && job.lessonId) {
              setSelectedLessonId(job.lessonId);
              setLessonDrafts((current) => ({ ...current, [job.lessonId!]: job.source }));
              setActiveModule("lessons");
            } else {
              setSandboxSource(job.source);
              setActiveModule("sandbox");
            }
            setTerminalLines(["JOB SOURCE LOADED", "PRESS RUN ON MAINFRAME TO EXECUTE"]);
          }}
        />
        <VisualizationPanel
          status={status}
          amount={amount}
          from={route.from}
          to={route.to}
          animationSpeed={animationSpeed}
          onAnimationSpeedChange={setAnimationSpeed}
          zoomDistance={zoomDistance}
          onZoomDistanceChange={setZoomDistance}
          activeTransfers={activeTransfers}
        />
        <CobolPanel
          value={source}
          onChange={(value) =>
            activeModule === "sandbox"
              ? setSandboxSource(value)
              : setLessonDrafts((current) => ({ ...current, [selectedLessonId]: value }))
          }
          onRun={runProgram}
          status={status}
          terminalLines={terminalLines}
          amount={amount}
          from={route.from}
          to={route.to}
          lessonTitle={activeModule === "sandbox" ? "Sandbox: Freeform COBOL" : `Level ${activeLesson.level}: ${activeLesson.title}`}
          lessonObjective={
            activeModule === "sandbox"
              ? "Lesson checks are disabled. Use this environment to prototype and test custom COBOL flows."
              : activeLesson.objective
          }
          lessonSteps={lessonSteps}
          showLessonCoach={activeModule === "lessons"}
          hintedStep={hintedStep}
          canGoToPreviousHint={canGoToPreviousHint}
          canRevealHint={canRevealHint}
          onPreviousHint={() =>
            setHintRevealByLesson((current) => ({
              ...current,
              [selectedLessonId]: Math.max(0, (current[selectedLessonId] ?? 0) - 1)
            }))
          }
          onRevealHint={() =>
            setHintRevealByLesson((current) => ({
              ...current,
              [selectedLessonId]: Math.min(lessonStepCount, (current[selectedLessonId] ?? 0) + 1)
            }))
          }
          canLoadCanonicalSolution={canLoadCanonicalSolution}
          onLoadCanonicalSolution={() =>
            setLessonDrafts((current) => ({ ...current, [selectedLessonId]: activeLesson.canonicalSolution }))
          }
          extraDiagnostics={lessonHintDiagnostics}
        />
      </section>
    </main>
  );
}

