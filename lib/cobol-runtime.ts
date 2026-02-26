export type ExecutionStatus = "idle" | "success" | "error";

export type RuntimeResult = {
  status: ExecutionStatus;
  output: string[];
  amount: number;
  from: string;
  to: string;
};

const defaultResult: RuntimeResult = {
  status: "error",
  output: ["IGYPS2120-S No DISPLAY statement found.", "JOB ABENDED: U4093"],
  amount: 0,
  from: "NYC",
  to: "LON"
};

type ValidationFailure = {
  messages: string[];
  abendCode: string;
};

const MAX_SOURCE_LENGTH = 50000;
const MAX_ATM_BATCH_COUNT = 250000;
type WorkingStorageValues = Record<string, string>;

function parseWorkingStorageValues(source: string): WorkingStorageValues {
  const values: WorkingStorageValues = {};
  const valueRegex = /01\s+([A-Z][A-Z0-9-]*)[\s\S]{0,120}?\bVALUE\s+("([^"]*)"|[+-]?\d+(?:\.\d+)?)/gi;

  for (const match of source.matchAll(valueRegex)) {
    const name = match[1]?.toUpperCase();
    const rawValue = (match[3] ?? match[2] ?? "").replace(/^"|"$/g, "");
    if (!name) continue;
    values[name] = rawValue;
  }

  return values;
}

function resolveTokenValue(token: string, wsValues: WorkingStorageValues): string {
  const cleaned = token.trim();
  if (!cleaned) return "";
  if (cleaned.startsWith("\"") && cleaned.endsWith("\"")) return cleaned.slice(1, -1);
  const key = cleaned.toUpperCase();
  return wsValues[key] ?? cleaned;
}

function applyProcedureMutations(source: string, wsValues: WorkingStorageValues): WorkingStorageValues {
  const nextValues: WorkingStorageValues = { ...wsValues };

  // MOVE source TO target
  for (const moveMatch of source.matchAll(/\bMOVE\s+("[^"]*"|[A-Z][A-Z0-9-]*)\s+TO\s+([A-Z][A-Z0-9-]*)/gi)) {
    const sourceToken = moveMatch[1];
    const targetName = moveMatch[2]?.toUpperCase();
    if (!targetName) continue;
    nextValues[targetName] = resolveTokenValue(sourceToken, nextValues);
  }

  // STRING ... INTO target END-STRING
  for (const stringMatch of source.matchAll(/\bSTRING\s+([\s\S]*?)\s+INTO\s+([A-Z][A-Z0-9-]*)[\s\S]*?END-STRING/gi)) {
    const body = stringMatch[1] ?? "";
    const targetName = stringMatch[2]?.toUpperCase();
    if (!targetName) continue;

    const tokens = body.match(/"[^"]*"|[A-Z][A-Z0-9-]*/gi) ?? [];
    const joined = tokens
      .filter((token) => !/^(DELIMITED|BY|SIZE)$/i.test(token))
      .map((token) => resolveTokenValue(token, nextValues))
      .join("")
      .trim();

    if (joined) nextValues[targetName] = joined;
  }

  return nextValues;
}

function extractResolvedDisplayLines(source: string, wsValues: WorkingStorageValues): string[] {
  const lines: string[] = [];
  const displayRegex = /DISPLAY\s+([^\r\n]+)/gi;

  for (const match of source.matchAll(displayRegex)) {
    const expr = (match[1] ?? "").replace(/\.\s*$/, "").trim();
    if (!expr) continue;

    const tokens = expr.match(/"[^"]*"|[A-Z][A-Z0-9-]*/gi) ?? [];
    const resolved = tokens
      .map((token) => {
        if (token.startsWith("\"") && token.endsWith("\"")) return token.slice(1, -1);
        const key = token.toUpperCase();
        return wsValues[key] ?? token;
      })
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    if (resolved) lines.push(resolved);
  }

  return lines;
}

function parseAmount(
  source: string,
  wsValues: WorkingStorageValues,
  resolvedDisplayLines: string[]
): number {
  const wsAmountValue = wsValues["WS-AMOUNT"];
  if (wsAmountValue) {
    const parsed = Number(wsAmountValue);
    if (Number.isFinite(parsed)) return parsed;
  }

  const wsAmount = source.match(/WS-AMOUNT[\s\S]{0,120}?VALUE\s+([0-9]+(?:\.[0-9]{1,2})?)/i);
  if (wsAmount) {
    const parsed = Number(wsAmount[1]);
    if (Number.isFinite(parsed)) return parsed;
  }

  for (const line of resolvedDisplayLines) {
    const match = line.match(/\b(?:USD|EUR|GBP|JPY|SGD)\s*([0-9]+(?:\.[0-9]{1,2})?)/i);
    if (!match) continue;
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed)) return parsed;
  }

  const displayAmount = source.match(
    /DISPLAY\s+"[^"]*\b(?:USD|EUR|GBP|JPY|SGD)\s*([0-9]+(?:\.[0-9]{1,2})?)/i
  );
  if (displayAmount) {
    const parsed = Number(displayAmount[1]);
    if (Number.isFinite(parsed)) return parsed;
  }

  return 100;
}

function parseAtmCount(
  source: string,
  wsValues: WorkingStorageValues,
  resolvedDisplayLines: string[]
): number {
  const wsAtmCountValue = wsValues["WS-ATM-COUNT"];
  if (wsAtmCountValue) {
    const parsed = Number(wsAtmCountValue);
    if (Number.isFinite(parsed)) return parsed;
  }

  const wsAtmCount = source.match(/WS-ATM-COUNT[\s\S]{0,120}?VALUE\s+([0-9]+)/i);
  if (wsAtmCount) {
    const parsed = Number(wsAtmCount[1]);
    if (Number.isFinite(parsed)) return parsed;
  }

  for (const line of resolvedDisplayLines) {
    const match = line.match(/\bATM\b[^0-9]*([0-9]{2,})/i);
    if (!match) continue;
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed)) return parsed;
  }

  const displayCount = source.match(/DISPLAY\s+"[^"]*ATM[^"]*?([0-9]{2,})/i);
  if (displayCount) {
    const parsed = Number(displayCount[1]);
    if (Number.isFinite(parsed)) return parsed;
  }

  return 10000;
}

function extractDisplayLiterals(source: string): string[] {
  return [...source.matchAll(/DISPLAY\s+"([^"]*)"/gi)].map((match) => match[1]).filter(Boolean);
}

function hasMalformedWsAmount(source: string): boolean {
  const wsAmountLine = source.match(/WS-AMOUNT[\s\S]{0,160}?VALUE\s+([^\r\n.]+)/i);
  if (!wsAmountLine) return false;
  return !/^\s*[0-9]+(?:\.[0-9]{1,2})?\s*$/i.test(wsAmountLine[1]);
}

function parseRoute(
  source: string,
  wsValues: WorkingStorageValues,
  resolvedDisplayLines: string[]
): { from: string; to: string } {
  const parseRouteToken = (value: string): { from: string; to: string } | null => {
    const routeMatch = value.match(/\b([A-Z]{3})\s*(?:->|=>|>)\s*([A-Z]{3})\b/i);
    if (!routeMatch) return null;
    return {
      from: routeMatch[1].toUpperCase(),
      to: routeMatch[2].toUpperCase()
    };
  };

  const wsRouteValue = wsValues["WS-ROUTE"];
  if (wsRouteValue) {
    const parsed = parseRouteToken(wsRouteValue);
    if (parsed) return parsed;
  }

  const wsRoute = source.match(/WS-ROUTE[\s\S]{0,120}?VALUE\s+"([^"]+)"/i);
  if (wsRoute) {
    const parsed = parseRouteToken(wsRoute[1]);
    if (parsed) return parsed;
  }

  for (const line of resolvedDisplayLines) {
    const parsed = parseRouteToken(line);
    if (parsed) return parsed;
  }

  const displayLiteralMatches = source.matchAll(/DISPLAY\s+"([^"]+)"/gi);
  for (const match of displayLiteralMatches) {
    const parsed = parseRouteToken(match[1]);
    if (parsed) return parsed;
  }

  const fallback = parseRouteToken(source);
  if (fallback) return fallback;

  return {
    from: "NYC",
    to: "LON"
  };
}

function hasMalformedWsRoute(source: string): boolean {
  const wsRoute = source.match(/WS-ROUTE[\s\S]{0,120}?VALUE\s+"([^"]+)"/i);
  if (!wsRoute) return false;
  return !/\b[A-Z]{3}\s*(?:->|=>|>)\s*[A-Z]{3}\b/i.test(wsRoute[1]);
}

function hasUnsupportedControlChars(source: string): boolean {
  // Keep tab/newline/carriage return, reject other control characters.
  return /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(source);
}

function hasUnbalancedIfBlocks(source: string): boolean {
  const ifCount = (source.match(/\bIF\b/gi) ?? []).length;
  const endIfCount = (source.match(/\bEND-IF\b/gi) ?? []).length;
  return endIfCount > ifCount || ifCount !== endIfCount;
}

function hasPerformWithoutEnd(source: string): boolean {
  const performCount = (source.match(/\bPERFORM\b/gi) ?? []).length;
  const endPerformCount = (source.match(/\bEND-PERFORM\b/gi) ?? []).length;
  if (performCount === 0) return false;
  return endPerformCount > performCount || performCount !== endPerformCount;
}

function validateCobolSource(source: string): ValidationFailure | null {
  const upper = source.toUpperCase();
  const quoteCount = (source.match(/"/g) ?? []).length;

  if (!source.trim()) {
    return {
      messages: ["IGYPS0001-S SOURCE PROGRAM IS EMPTY."],
      abendCode: "U0010"
    };
  }

  if (quoteCount % 2 !== 0) {
    return {
      messages: ["IGYPS2071-S UNTERMINATED STRING LITERAL DETECTED."],
      abendCode: "S001"
    };
  }

  if (source.length > MAX_SOURCE_LENGTH) {
    return {
      messages: ["IGYPS0091-S SOURCE SIZE EXCEEDS SANDBOX LIMIT."],
      abendCode: "U0044"
    };
  }

  if (hasUnsupportedControlChars(source)) {
    return {
      messages: ["IGYPS0107-S SOURCE CONTAINS UNSUPPORTED CONTROL CHARACTERS."],
      abendCode: "U0045"
    };
  }

  if (!upper.includes("IDENTIFICATION DIVISION")) {
    return {
      messages: ["IGYDS1158-E IDENTIFICATION DIVISION missing or invalid."],
      abendCode: "S013"
    };
  }

  if (!/\bPROGRAM-ID\./i.test(upper)) {
    return {
      messages: ["IGYDS1089-E PROGRAM-ID paragraph missing in IDENTIFICATION DIVISION."],
      abendCode: "S013"
    };
  }

  if (!upper.includes("PROCEDURE DIVISION")) {
    return {
      messages: ["IGYDS1098-E PROCEDURE DIVISION missing or invalid."],
      abendCode: "S013"
    };
  }

  if (/\bDISPLY\b/i.test(upper)) {
    return {
      messages: ["IGYPS2205-S UNKNOWN VERB 'DISPLY'. DID YOU MEAN DISPLAY?"],
      abendCode: "U4092"
    };
  }

  if (!/\bDISPLAY\b/i.test(upper)) {
    return {
      messages: ["IGYPS2120-S No DISPLAY statement found."],
      abendCode: "U4093"
    };
  }

  if (!/\bSTOP\s+RUN\./i.test(upper)) {
    return {
      messages: ["IGYPS2238-S STOP RUN statement missing terminating period."],
      abendCode: "U4088"
    };
  }

  if (hasPerformWithoutEnd(upper)) {
    return {
      messages: ["IGYPS2282-S PERFORM BLOCK MISSING END-PERFORM."],
      abendCode: "U4096"
    };
  }

  if (hasUnbalancedIfBlocks(upper)) {
    return {
      messages: ["IGYPS2284-S IF/END-IF BLOCKS ARE UNBALANCED."],
      abendCode: "U4097"
    };
  }

  if (hasMalformedWsAmount(upper)) {
    return {
      messages: ["IGYPS2302-S WS-AMOUNT VALUE is malformed. Expected numeric format like 100.00."],
      abendCode: "U4094"
    };
  }

  if (hasMalformedWsRoute(upper)) {
    return {
      messages: ["IGYPS2303-S WS-ROUTE VALUE is malformed. Expected route token like NYC->LON."],
      abendCode: "U4095"
    };
  }

  return null;
}

export async function runCobolProgram(source: string): Promise<RuntimeResult> {
  const upper = source.toUpperCase();
  const validation = validateCobolSource(source);
  if (validation) {
    return {
      ...defaultResult,
      output: [...validation.messages, `JOB ABENDED: ${validation.abendCode}`]
    };
  }
  const initialWsValues = parseWorkingStorageValues(source);
  const wsValues = applyProcedureMutations(source, initialWsValues);
  const resolvedDisplayLines = extractResolvedDisplayLines(source, wsValues);

  const amount = parseAmount(source, wsValues, resolvedDisplayLines);
  const atmCount = parseAtmCount(source, wsValues, resolvedDisplayLines);
  const { from, to } = parseRoute(source, wsValues, resolvedDisplayLines);
  const converted = (amount * 0.92).toFixed(2);
  const isAtmBatchProgram =
    /\bATM\b/.test(upper) || /\bWS-ATM-COUNT\b/.test(upper) || /\bPERFORM\s+UNTIL\b/.test(upper);

  if (isAtmBatchProgram) {
    if (atmCount <= 0) {
      return {
        ...defaultResult,
        output: [
          "IGYPS2310-S WS-ATM-COUNT MUST BE GREATER THAN ZERO.",
          "JOB ABENDED: U4098"
        ]
      };
    }

    if (atmCount > MAX_ATM_BATCH_COUNT) {
      return {
        ...defaultResult,
        output: [
          `IGYPS2311-S WS-ATM-COUNT ${atmCount.toFixed(0)} EXCEEDS SANDBOX BATCH LIMIT ${MAX_ATM_BATCH_COUNT}.`,
          "JOB ABENDED: U4099"
        ]
      };
    }

    const displayLines = resolvedDisplayLines;
    const loopBlock = source.match(/PERFORM\s+UNTIL[\s\S]*?END-PERFORM/i)?.[0] ?? "";
    const loopDisplay = extractResolvedDisplayLines(loopBlock, wsValues)[0];
    const traceLines: string[] = [];

    if (loopDisplay) {
      traceLines.push(`LOOP TRACE: ${loopDisplay} // x${atmCount.toFixed(0)}`);
    }

    for (const line of displayLines) {
      if (line === loopDisplay) continue;
      traceLines.push(`DISPLAY: ${line}`);
    }

    return {
      status: "success",
      amount: atmCount,
      from,
      to,
      output: [
        "IGYCRCTL-I PROGRAM COMPILED WITH NO SEVERE ERRORS",
        `ATM BATCH PROCESSED: ${atmCount.toFixed(0)} WITHDRAWALS`,
        ...traceLines,
        `ROUTE: ${from} -> ${to}`,
        "BATCH WINDOW CLOSED // RECONCILIATION COMPLETE"
      ]
    };
  }

  return {
    status: "success",
    amount,
    from,
    to,
    output: [
      "IGYCRCTL-I PROGRAM COMPILED WITH NO SEVERE ERRORS",
      resolvedDisplayLines[0]
        ? `DISPLAY OUT: ${resolvedDisplayLines[0]}`
        : `WIRE RECEIPT: USD ${amount.toFixed(2)} -> EUR ${converted}`,
      `ROUTE: ${from} -> ${to}`,
      ...resolvedDisplayLines.slice(1, 3).map((line) => `DISPLAY OUT: ${line}`),
      "MT103 ACK RECEIVED // SETTLEMENT COMPLETE"
    ]
  };
}
