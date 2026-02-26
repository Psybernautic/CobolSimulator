import { BookOpenCheck, CheckCircle2, Code2, PlaySquare, TerminalSquare } from "lucide-react";

import { learningPath } from "@/lib/learning-path";
import type { ExecutionStatus } from "@/lib/cobol-runtime";

export type SidebarModule = "lessons" | "sandbox" | "job-queue";

export type JobQueueItem = {
  id: number;
  timestamp: string;
  from: string;
  to: string;
  status: ExecutionStatus;
  amount: number;
  lessonId?: string;
  module: SidebarModule;
};

type LessonSidebarProps = {
  activeModule: SidebarModule;
  onChangeModule: (module: SidebarModule) => void;
  selectedLessonId: string;
  completedLessonIds: string[];
  onSelectLesson: (lessonId: string) => void;
  jobQueue: JobQueueItem[];
  onReplayJob: (jobId: number) => void;
  onLoadJobCode: (jobId: number) => void;
};

const modules: Array<{ id: SidebarModule; icon: typeof BookOpenCheck; label: string }> = [
  { id: "lessons", icon: BookOpenCheck, label: "Lessons" },
  { id: "sandbox", icon: Code2, label: "Sandbox" },
  { id: "job-queue", icon: TerminalSquare, label: "Job Queue" }
];

export function LessonSidebar({
  activeModule,
  onChangeModule,
  selectedLessonId,
  completedLessonIds,
  onSelectLesson,
  jobQueue,
  onReplayJob,
  onLoadJobCode
}: LessonSidebarProps) {
  return (
    <aside className="h-full overflow-y-auto rounded-xl border border-white/10 bg-black/45 p-4">
      <h2 className="font-mono text-xs uppercase tracking-[0.24em] text-electric">Mainframe Modules</h2>

      <nav className="mt-4 space-y-2">
        {modules.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => onChangeModule(id)}
            className={`flex w-full items-center gap-2 rounded-md border px-2 py-2 text-left text-sm transition ${
              activeModule === id
                ? "border-neon/60 bg-neon/10 text-neon"
                : "border-transparent text-foreground/80 hover:border-neon/40 hover:bg-neon/5 hover:text-neon"
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {activeModule === "lessons" ? (
        <div className="mt-6 border-t border-white/10 pt-4">
          <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-amber">Course Path</h3>
          <ul className="mt-3 space-y-2 text-xs text-foreground/70">
            {learningPath.map((lesson) => (
              <li key={lesson.id}>
                <button
                  type="button"
                  onClick={() => onSelectLesson(lesson.id)}
                  className={`flex w-full items-start gap-2 rounded-md border px-2 py-2 text-left transition ${
                    selectedLessonId === lesson.id
                      ? "border-neon/60 bg-neon/10 text-neon"
                      : "border-white/10 hover:border-neon/35 hover:bg-neon/5"
                  }`}
                >
                  <span className="font-retro text-lg text-terminal">{lesson.level}.</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold uppercase tracking-wide">{lesson.title}</span>
                    <span className="mt-0.5 block text-[10px] text-foreground/60">{lesson.objective}</span>
                  </span>
                  {completedLessonIds.includes(lesson.id) ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-neon" />
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {activeModule === "sandbox" ? (
        <div className="mt-6 border-t border-white/10 pt-4 text-xs text-foreground/70">
          <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-amber">Sandbox Mode</h3>
          <p className="mt-3 rounded-md border border-white/10 bg-black/35 p-2">
            Freeform COBOL environment. Lesson gating is disabled and runs are recorded in Job Queue.
          </p>
        </div>
      ) : null}

      {activeModule === "job-queue" ? (
        <div className="mt-6 border-t border-white/10 pt-4">
          <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-amber">Recent Jobs</h3>
          <ul className="mt-3 space-y-2">
            {jobQueue.length === 0 ? (
              <li className="rounded-md border border-white/10 bg-black/35 p-2 text-xs text-foreground/60">
                No jobs yet. Run a program to populate queue.
              </li>
            ) : (
              jobQueue.map((job) => (
                <li key={job.id} className="rounded-md border border-white/10 bg-black/35 p-2 text-xs">
                  <p className="font-mono uppercase tracking-[0.08em] text-foreground/70">
                    {job.from} to {job.to} // USD {job.amount.toFixed(2)}
                  </p>
                  <p className="mt-1 text-[10px] text-foreground/55">
                    {job.timestamp} // {job.module === "lessons" && job.lessonId ? `Lesson ${job.lessonId}` : "Sandbox"}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onReplayJob(job.id)}
                      className="inline-flex items-center gap-1 rounded border border-neon/40 bg-neon/10 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-neon"
                    >
                      <PlaySquare className="h-3 w-3" />
                      Replay
                    </button>
                    <button
                      type="button"
                      onClick={() => onLoadJobCode(job.id)}
                      className="rounded border border-white/20 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-foreground/70"
                    >
                      Load Code
                    </button>
                  </div>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </aside>
  );
}
