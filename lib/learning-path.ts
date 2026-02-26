import type { CobolDiagnostic } from "@/lib/cobol-diagnostics";
import type { RuntimeResult } from "@/lib/cobol-runtime";

type LessonStepRule = {
  id: string;
  title: string;
  description: string;
  hint: string;
  pattern: RegExp;
};

export type LessonDefinition = {
  id: string;
  level: number;
  title: string;
  objective: string;
  starterCode: string;
  canonicalSolution: string;
  steps: LessonStepRule[];
};

export type LessonStepProgress = {
  id: string;
  title: string;
  description: string;
  hint: string;
  passed: boolean;
};

function step(id: string, title: string, description: string, hint: string, pattern: RegExp): LessonStepRule {
  return { id, title, description, hint, pattern };
}

export const learningPath: LessonDefinition[] = [
  {
    id: "wire-receipt",
    level: 1,
    title: "Wire Receipt Output",
    objective: "Build and display a wire receipt using variables only (currency, amount, source, destination, route).",
    starterCode: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. WIRE-RECEIPT.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-AMOUNT      PIC 9(5)V99 VALUE 100.00.
       01 WS-ROUTE       PIC X(12) VALUE SPACES.

       PROCEDURE DIVISION.
           *> TODO: Define WS-CURRENCY, WS-SOURCE, and WS-DESTINATION in WORKING-STORAGE
           *> TODO: Build WS-ROUTE from WS-SOURCE and WS-DESTINATION
           DISPLAY WS-AMOUNT
           STOP RUN.`,
    canonicalSolution: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. WIRE-RECEIPT.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-CURRENCY    PIC X(3) VALUE "USD".
       01 WS-AMOUNT      PIC 9(5)V99 VALUE 100.00.
       01 WS-SOURCE      PIC X(3) VALUE "NYC".
       01 WS-DESTINATION PIC X(3) VALUE "LON".
       01 WS-ROUTE       PIC X(12) VALUE SPACES.

       PROCEDURE DIVISION.
           STRING WS-SOURCE "->" WS-DESTINATION
               DELIMITED BY SIZE
               INTO WS-ROUTE
           END-STRING
           DISPLAY WS-CURRENCY WS-AMOUNT WS-ROUTE
           STOP RUN.`,
    steps: [
      step("ws-currency", "Define Currency", "Declare WS-CURRENCY in WORKING-STORAGE.", "Add `01 WS-CURRENCY PIC X(3) VALUE \"USD\".`", /\bWS-CURRENCY\b/i),
      step("ws-amount", "Define Amount", "Declare WS-AMOUNT in WORKING-STORAGE.", "Add `01 WS-AMOUNT ... VALUE 100.00.`", /\bWS-AMOUNT\b/i),
      step(
        "source-destination",
        "Define Source + Destination",
        "Declare WS-SOURCE and WS-DESTINATION as 3-letter node codes.",
        "Add `WS-SOURCE` and `WS-DESTINATION` fields in WORKING-STORAGE.",
        /\bWS-SOURCE\b[\s\S]*\bWS-DESTINATION\b/i
      ),
      step(
        "route-build",
        "Build Route Dynamically",
        "Assemble WS-ROUTE in PROCEDURE DIVISION using STRING or MOVE flow.",
        "Try COBOL `STRING` statement syntax from documentation: combine WS-SOURCE, \"->\", WS-DESTINATION into WS-ROUTE.",
        /\b(STRING[\s\S]*\bINTO\s+WS-ROUTE[\s\S]*END-STRING|MOVE\s+WS-SOURCE\s+TO\s+WS-ROUTE)\b/i
      ),
      step(
        "display-stop",
        "Variable Output + Stop",
        "Display using WS-CURRENCY WS-AMOUNT WS-ROUTE and terminate cleanly.",
        "Use `DISPLAY WS-CURRENCY WS-AMOUNT WS-ROUTE` and `STOP RUN.`.",
        /\bDISPLAY\b[\s\S]*\bWS-CURRENCY\b[\s\S]*\bWS-AMOUNT\b[\s\S]*\bWS-ROUTE\b[\s\S]*\bSTOP\s+RUN\./i
      )
    ]
  },
  {
    id: "currency-conversion",
    level: 2,
    title: "Currency Conversion Math",
    objective: "Build a variable-driven FX conversion flow with dynamic route and computed EUR amount.",
    starterCode: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. FX-CONVERT.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-CURRENCY-FROM PIC X(3) VALUE "USD".
       01 WS-CURRENCY-TO   PIC X(3) VALUE "EUR".
       01 WS-USD-AMOUNT  PIC 9(5)V99 VALUE 250.00.
       01 WS-EUR-AMOUNT  PIC 9(5)V99 VALUE 0.
       01 WS-RATE        PIC 9V9999 VALUE 0.9200.
       01 WS-SOURCE      PIC X(3) VALUE "NYC".
       01 WS-DESTINATION PIC X(3) VALUE "FRA".
       01 WS-ROUTE       PIC X(12) VALUE SPACES.

       PROCEDURE DIVISION.
           *> TODO: Build WS-ROUTE from WS-SOURCE and WS-DESTINATION.
           *> TODO: Compute WS-EUR-AMOUNT from WS-USD-AMOUNT and WS-RATE.
           DISPLAY WS-CURRENCY-FROM WS-USD-AMOUNT WS-CURRENCY-TO WS-EUR-AMOUNT WS-ROUTE
           STOP RUN.`,
    canonicalSolution: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. FX-CONVERT.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-CURRENCY-FROM PIC X(3) VALUE "USD".
       01 WS-CURRENCY-TO   PIC X(3) VALUE "EUR".
       01 WS-USD-AMOUNT  PIC 9(5)V99 VALUE 250.00.
       01 WS-EUR-AMOUNT  PIC 9(5)V99 VALUE 0.
       01 WS-RATE        PIC 9V9999 VALUE 0.9200.
       01 WS-SOURCE      PIC X(3) VALUE "NYC".
       01 WS-DESTINATION PIC X(3) VALUE "FRA".
       01 WS-ROUTE       PIC X(12) VALUE SPACES.

       PROCEDURE DIVISION.
           STRING WS-SOURCE "->" WS-DESTINATION
               DELIMITED BY SIZE
               INTO WS-ROUTE
           END-STRING
           COMPUTE WS-EUR-AMOUNT = WS-USD-AMOUNT * WS-RATE
           DISPLAY WS-CURRENCY-FROM WS-USD-AMOUNT WS-CURRENCY-TO WS-EUR-AMOUNT WS-ROUTE
           STOP RUN.`,
    steps: [
      step("currency-fields", "Define Currency Fields", "Declare source and target currency variables.", "Add `WS-CURRENCY-FROM` and `WS-CURRENCY-TO` fields.", /\bWS-CURRENCY-FROM\b[\s\S]*\bWS-CURRENCY-TO\b/i),
      step("rate", "Define FX Rate", "Declare an exchange rate field.", "Add `WS-RATE` in WORKING-STORAGE.", /\bWS-RATE\b/i),
      step("route-build", "Build Dynamic Route", "Assemble WS-ROUTE from source/destination variables.", "Use COBOL `STRING ... INTO WS-ROUTE END-STRING`.", /\bSTRING\b[\s\S]*\bINTO\s+WS-ROUTE\b[\s\S]*\bEND-STRING\b/i),
      step("math", "Apply Conversion", "Use COMPUTE/ADD/MOVE for conversion logic.", "Use `COMPUTE WS-EUR-AMOUNT = WS-USD-AMOUNT * WS-RATE`.", /\bCOMPUTE\b[\s\S]*\bWS-EUR-AMOUNT\b/i),
      step("variable-output", "Variable Output", "Display variables, not hardcoded literals.", "Use `DISPLAY WS-CURRENCY-FROM WS-USD-AMOUNT WS-CURRENCY-TO WS-EUR-AMOUNT WS-ROUTE`.", /\bDISPLAY\b[\s\S]*\bWS-CURRENCY-FROM\b[\s\S]*\bWS-USD-AMOUNT\b[\s\S]*\bWS-CURRENCY-TO\b[\s\S]*\bWS-EUR-AMOUNT\b[\s\S]*\bWS-ROUTE\b/i)
    ]
  },
  {
    id: "atm-batch",
    level: 3,
    title: "ATM Batch Processing",
    objective: "Implement a variable-driven ATM batch loop with dynamic route and batch status signaling.",
    starterCode: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. ATM-BATCH.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-CURRENCY    PIC X(3) VALUE "USD".
       01 WS-ATM-COUNT   PIC 9(5) VALUE 10000.
       01 WS-INDEX       PIC 9(5) VALUE 0.
       01 WS-SOURCE      PIC X(3) VALUE "SFO".
       01 WS-DESTINATION PIC X(3) VALUE "NYC".
       01 WS-ROUTE       PIC X(12) VALUE SPACES.
       01 WS-BATCH-STATUS PIC X(10) VALUE "PENDING".

       PROCEDURE DIVISION.
           *> TODO: Build WS-ROUTE and process all records using PERFORM.
           DISPLAY "ATM LOOP TRACE" WS-INDEX
           DISPLAY WS-CURRENCY WS-ATM-COUNT WS-ROUTE WS-BATCH-STATUS
           STOP RUN.`,
    canonicalSolution: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. ATM-BATCH.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-CURRENCY    PIC X(3) VALUE "USD".
       01 WS-ATM-COUNT   PIC 9(5) VALUE 10000.
       01 WS-INDEX       PIC 9(5) VALUE 0.
       01 WS-SOURCE      PIC X(3) VALUE "SFO".
       01 WS-DESTINATION PIC X(3) VALUE "NYC".
       01 WS-ROUTE       PIC X(12) VALUE SPACES.
       01 WS-BATCH-STATUS PIC X(10) VALUE "PENDING".

       PROCEDURE DIVISION.
           STRING WS-SOURCE "->" WS-DESTINATION
               DELIMITED BY SIZE
               INTO WS-ROUTE
           END-STRING
           PERFORM UNTIL WS-INDEX = WS-ATM-COUNT
               DISPLAY "ATM LOOP TRACE" WS-INDEX
               ADD 1 TO WS-INDEX
           END-PERFORM
           MOVE "COMPLETE" TO WS-BATCH-STATUS
           DISPLAY WS-CURRENCY WS-ATM-COUNT WS-ROUTE WS-BATCH-STATUS
           STOP RUN.`,
    steps: [
      step("batch-count", "Define Batch Count", "Set WS-ATM-COUNT for the batch volume.", "Add `WS-ATM-COUNT VALUE 10000.`", /\bWS-ATM-COUNT\b/i),
      step("route-build", "Build Dynamic Route", "Assemble WS-ROUTE from WS-SOURCE/WS-DESTINATION.", "Use `STRING WS-SOURCE \"->\" WS-DESTINATION ... INTO WS-ROUTE`.", /\bSTRING\b[\s\S]*\bINTO\s+WS-ROUTE\b[\s\S]*\bEND-STRING\b/i),
      step("loop", "Implement PERFORM Loop", "Use PERFORM UNTIL/TIMES to iterate records.", "Add `PERFORM UNTIL ... END-PERFORM`.", /\bPERFORM\b[\s\S]*\bEND-PERFORM\b/i),
      step("counter", "Increment Counter", "Increment WS-INDEX inside loop.", "Use `ADD 1 TO WS-INDEX` inside PERFORM.", /\bADD\s+1\s+TO\s+WS-INDEX\b/i)
      ,
      step("status", "Set Batch Status", "Move a final status when loop completes.", "Use `MOVE \"COMPLETE\" TO WS-BATCH-STATUS`.", /\bMOVE\s+"?COMPLETE"?\s+TO\s+WS-BATCH-STATUS\b/i),
      step("variable-output", "Variable Batch Output", "Display currency/count/route/status from variables.", "Use DISPLAY with `WS-CURRENCY WS-ATM-COUNT WS-ROUTE WS-BATCH-STATUS`.", /\bDISPLAY\b[\s\S]*\bWS-CURRENCY\b[\s\S]*\bWS-ATM-COUNT\b[\s\S]*\bWS-ROUTE\b[\s\S]*\bWS-BATCH-STATUS\b/i)
    ]
  },
  {
    id: "cics-validation",
    level: 4,
    title: "CICS Wire Validation",
    objective: "Model CICS-style validation using variables, conditional flow, and response signaling.",
    starterCode: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. CICS-WIRE.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-SOURCE      PIC X(3) VALUE "LON".
       01 WS-DESTINATION PIC X(3) VALUE "SGP".
       01 WS-ROUTE       PIC X(12) VALUE SPACES.
       01 WS-VALID       PIC X VALUE "Y".
       01 WS-RESP-CODE   PIC 9(4) VALUE 0.
       01 WS-RESULT      PIC X(24) VALUE "PENDING".

       PROCEDURE DIVISION.
           *> TODO: Add EXEC CICS handling and validation branch.
           DISPLAY WS-RESULT WS-ROUTE WS-RESP-CODE
           STOP RUN.`,
    canonicalSolution: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. CICS-WIRE.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-SOURCE      PIC X(3) VALUE "LON".
       01 WS-DESTINATION PIC X(3) VALUE "SGP".
       01 WS-ROUTE       PIC X(12) VALUE SPACES.
       01 WS-VALID       PIC X VALUE "Y".
       01 WS-RESP-CODE   PIC 9(4) VALUE 0.
       01 WS-RESULT      PIC X(24) VALUE "PENDING".

       PROCEDURE DIVISION.
           STRING WS-SOURCE "->" WS-DESTINATION
               DELIMITED BY SIZE
               INTO WS-ROUTE
           END-STRING
           EXEC CICS HANDLE CONDITION ERROR(ABEND-RTN) END-EXEC
           IF WS-VALID = "Y"
               MOVE 0 TO WS-RESP-CODE
               MOVE "VALIDATION_OK" TO WS-RESULT
            ELSE
               MOVE 12 TO WS-RESP-CODE
               MOVE "VALIDATION_FAIL" TO WS-RESULT
            END-IF
           DISPLAY WS-RESULT WS-ROUTE WS-RESP-CODE
           STOP RUN.
       ABEND-RTN.
           MOVE 99 TO WS-RESP-CODE
           MOVE "CICS_ABEND" TO WS-RESULT
           DISPLAY WS-RESULT WS-ROUTE WS-RESP-CODE
           STOP RUN.`,
    steps: [
      step("exec-cics", "Use EXEC CICS", "Include EXEC CICS command block.", "Add `EXEC CICS ... END-EXEC`.", /\bEXEC\s+CICS\b[\s\S]*\bEND-EXEC\b/i),
      step("validation", "Branch Validation", "Use IF/ELSE for validation outcome.", "Add `IF WS-VALID ... ELSE ... END-IF`.", /\bIF\b[\s\S]*\bEND-IF\b/i),
      step("route-build", "Build Route", "Construct WS-ROUTE using source and destination variables.", "Use COBOL `STRING` into WS-ROUTE.", /\bSTRING\b[\s\S]*\bINTO\s+WS-ROUTE\b[\s\S]*\bEND-STRING\b/i),
      step("response", "Set Response Code", "Set WS-RESP-CODE for both success and failure branches.", "Use `MOVE 0 TO WS-RESP-CODE` and non-zero failure value.", /\bMOVE\s+\d+\s+TO\s+WS-RESP-CODE\b/i),
      step("signal", "Signal Result", "Display result, route, and response code using variables.", "Use `DISPLAY WS-RESULT WS-ROUTE WS-RESP-CODE`.", /\bDISPLAY\b[\s\S]*\bWS-RESULT\b[\s\S]*\bWS-ROUTE\b[\s\S]*\bWS-RESP-CODE\b/i)
    ]
  },
  {
    id: "vsam-master-file",
    level: 5,
    title: "VSAM Account File",
    objective: "Model VSAM master file update flow with variable-driven READ/UPDATE/WRITE signaling.",
    starterCode: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. VSAM-MASTER.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-ACCOUNT-ID  PIC X(10) VALUE "ACCT000123".
       01 WS-SOURCE      PIC X(3) VALUE "TKY".
       01 WS-DESTINATION PIC X(3) VALUE "MUM".
       01 WS-ROUTE       PIC X(12) VALUE SPACES.
       01 WS-BALANCE-BEFORE PIC 9(7)V99 VALUE 1000.00.
       01 WS-BALANCE-AFTER  PIC 9(7)V99 VALUE 0.
       01 WS-OPERATION      PIC X(12) VALUE "READ_ONLY".

       PROCEDURE DIVISION.
           *> TODO: Build route and update balance/operation for write phase.
           DISPLAY "VSAM READ" WS-ACCOUNT-ID
           STOP RUN.`,
    canonicalSolution: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. VSAM-MASTER.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-ACCOUNT-ID  PIC X(10) VALUE "ACCT000123".
       01 WS-SOURCE      PIC X(3) VALUE "TKY".
       01 WS-DESTINATION PIC X(3) VALUE "MUM".
       01 WS-ROUTE       PIC X(12) VALUE SPACES.
       01 WS-BALANCE-BEFORE PIC 9(7)V99 VALUE 1000.00.
       01 WS-BALANCE-AFTER  PIC 9(7)V99 VALUE 0.
       01 WS-OPERATION      PIC X(12) VALUE "READ_ONLY".

       PROCEDURE DIVISION.
           STRING WS-SOURCE "->" WS-DESTINATION
               DELIMITED BY SIZE
               INTO WS-ROUTE
           END-STRING
           COMPUTE WS-BALANCE-AFTER = WS-BALANCE-BEFORE - 125.50
           MOVE "WRITE_BACK" TO WS-OPERATION
           DISPLAY "VSAM READ" WS-ACCOUNT-ID WS-BALANCE-BEFORE
           DISPLAY "VSAM WRITE" WS-ACCOUNT-ID WS-ROUTE WS-BALANCE-AFTER WS-OPERATION
           STOP RUN.`,
    steps: [
      step("vsam", "Reference VSAM", "Include VSAM context in processing output.", "Use DISPLAY lines containing VSAM.", /\bVSAM\b/i),
      step("file-ops", "Model File Ops", "Include READ/WRITE style operations.", "Add DISPLAY for READ and WRITE operations.", /\b(READ|WRITE|REWRITE)\b/i),
      step("route-build", "Build Dynamic Route", "Construct WS-ROUTE from source and destination fields.", "Use `STRING ... INTO WS-ROUTE END-STRING`.", /\bSTRING\b[\s\S]*\bINTO\s+WS-ROUTE\b[\s\S]*\bEND-STRING\b/i),
      step("balance-update", "Compute New Balance", "Compute WS-BALANCE-AFTER from WS-BALANCE-BEFORE.", "Use `COMPUTE WS-BALANCE-AFTER = ...`.", /\bCOMPUTE\b[\s\S]*\bWS-BALANCE-AFTER\b/i),
      step(
        "account",
        "Use Account Identifier",
        "Carry WS-ACCOUNT-ID through output flow.",
        "Include account and route context in DISPLAY output using variables.",
        /\bDISPLAY\b[\s\S]*\bWS-ACCOUNT-ID\b[\s\S]*\bWS-ROUTE\b/i
      )
    ]
  }
];

export function getLessonById(lessonId: string): LessonDefinition {
  return learningPath.find((lesson) => lesson.id === lessonId) ?? learningPath[0];
}

function evaluateSteps(lessonId: string, source: string): LessonStepProgress[] {
  const lesson = getLessonById(lessonId);
  // Prevent passing steps by placing keywords only in COBOL comments.
  const normalizedSource = source.replace(/^\s*\*>.*$/gim, "");
  return lesson.steps.map((rule) => ({
    id: rule.id,
    title: rule.title,
    description: rule.description,
    hint: rule.hint,
    passed: rule.pattern.test(normalizedSource)
  }));
}

export function evaluateLessonDraft(lessonId: string, source: string): LessonStepProgress[] {
  return evaluateSteps(lessonId, source);
}

function markerFromPattern(source: string, message: string, pattern: RegExp): CobolDiagnostic {
  const match = source.match(pattern);
  if (!match || match.index === undefined) {
    return {
      message,
      severity: "warning",
      startLineNumber: 1,
      startColumn: 1,
      endLineNumber: 1,
      endColumn: 2
    };
  }

  const before = source.slice(0, match.index);
  const lines = before.split(/\r?\n/);
  const startLineNumber = lines.length;
  const startColumn = (lines[lines.length - 1]?.length ?? 0) + 1;
  return {
    message,
    severity: "warning",
    startLineNumber,
    startColumn,
    endLineNumber: startLineNumber,
    endColumn: startColumn + Math.max(1, match[0].length)
  };
}

export function getLessonStepDiagnostics(
  lessonId: string,
  source: string,
  revealedHintCount: number
): CobolDiagnostic[] {
  if (revealedHintCount <= 0) return [];
  const lesson = getLessonById(lessonId);
  const normalizedSource = source.replace(/^\s*\*>.*$/gim, "");
  const failedRules = lesson.steps.filter((rule) => !rule.pattern.test(normalizedSource));
  return failedRules.slice(0, revealedHintCount).map((rule) =>
    markerFromPattern(source, `HINT: ${rule.hint}`, rule.pattern)
  );
}

export function evaluateLessonSubmission(
  lessonId: string,
  source: string,
  runtimeResult: RuntimeResult
): { passed: boolean; feedback: string[]; steps: LessonStepProgress[] } {
  const steps = evaluateSteps(lessonId, source);
  const allStepsPassed = steps.every((stepResult) => stepResult.passed);
  const passed = allStepsPassed && runtimeResult.status === "success";

  if (passed) {
    return {
      passed: true,
      steps,
      feedback: ["LESSON PASS: Objective criteria satisfied. Promote to next mission."]
    };
  }

  const nextMissing = steps.find((stepResult) => !stepResult.passed);
  const feedback = [
    "LESSON CHECK: Criteria incomplete.",
    nextMissing
      ? `NEXT TARGET: ${nextMissing.title.toUpperCase()} // ${nextMissing.hint}`
      : "Run failed. Resolve compiler/runtime errors and retry."
  ];

  return { passed: false, feedback, steps };
}
