export type CobolDiagnostic = {
  message: string;
  severity: "error" | "warning";
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
};

const MAX_SOURCE_LENGTH = 50000;
const MAX_ATM_BATCH_COUNT = 250000;

function toLineColumn(source: string, index: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(index, source.length));
  const upToIndex = source.slice(0, clamped);
  const lines = upToIndex.split(/\r?\n/);
  const line = lines.length;
  const column = (lines[lines.length - 1]?.length ?? 0) + 1;
  return { line, column };
}

function markerAtIndex(source: string, message: string, index: number, length = 1): CobolDiagnostic {
  const start = toLineColumn(source, index);
  const end = toLineColumn(source, index + Math.max(1, length));
  return {
    message,
    severity: "error",
    startLineNumber: start.line,
    startColumn: start.column,
    endLineNumber: end.line,
    endColumn: end.column
  };
}

function markerAtPattern(source: string, message: string, pattern: RegExp): CobolDiagnostic {
  const match = source.match(pattern);
  if (!match || match.index === undefined) {
    return markerAtIndex(source, message, 0);
  }
  return markerAtIndex(source, message, match.index, match[0].length);
}

function hasMalformedWsAmount(source: string): boolean {
  const wsAmountLine = source.match(/WS-AMOUNT[\s\S]{0,160}?VALUE\s+([^\r\n.]+)/i);
  if (!wsAmountLine) return false;
  return !/^\s*[0-9]+(?:\.[0-9]{1,2})?\s*$/i.test(wsAmountLine[1]);
}

function hasMalformedWsRoute(source: string): boolean {
  const wsRoute = source.match(/WS-ROUTE[\s\S]{0,120}?VALUE\s+"([^"]+)"/i);
  if (!wsRoute) return false;
  return !/\b[A-Z]{3}\s*(?:->|=>|>)\s*[A-Z]{3}\b/i.test(wsRoute[1]);
}

function parseAtmCount(source: string): number | null {
  const wsAtmCount = source.match(/WS-ATM-COUNT[\s\S]{0,120}?VALUE\s+([0-9]+)/i);
  if (!wsAtmCount) return null;
  const parsed = Number(wsAtmCount[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

function hasUnsupportedControlChars(source: string): boolean {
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

export function getCobolDiagnostics(source: string): CobolDiagnostic[] {
  const diagnostics: CobolDiagnostic[] = [];
  const upper = source.toUpperCase();

  if (!source.trim()) {
    diagnostics.push(markerAtIndex(source, "IGYPS0001-S SOURCE PROGRAM IS EMPTY.", 0));
    return diagnostics;
  }

  const quoteMatches = [...source.matchAll(/"/g)];
  if (quoteMatches.length % 2 !== 0) {
    const lastQuote = quoteMatches[quoteMatches.length - 1];
    diagnostics.push(
      markerAtIndex(
        source,
        "IGYPS2071-S UNTERMINATED STRING LITERAL DETECTED.",
        lastQuote.index ?? source.length - 1
      )
    );
  }

  if (source.length > MAX_SOURCE_LENGTH) {
    diagnostics.push(markerAtIndex(source, "IGYPS0091-S SOURCE SIZE EXCEEDS SANDBOX LIMIT.", 0));
  }

  if (hasUnsupportedControlChars(source)) {
    diagnostics.push(markerAtIndex(source, "IGYPS0107-S SOURCE CONTAINS UNSUPPORTED CONTROL CHARACTERS.", 0));
  }

  if (!upper.includes("IDENTIFICATION DIVISION")) {
    diagnostics.push(markerAtIndex(source, "IGYDS1158-E IDENTIFICATION DIVISION missing or invalid.", 0));
  }

  if (!/\bPROGRAM-ID\./i.test(upper)) {
    diagnostics.push(
      markerAtPattern(
        source,
        "IGYDS1089-E PROGRAM-ID paragraph missing in IDENTIFICATION DIVISION.",
        /IDENTIFICATION DIVISION/i
      )
    );
  }

  if (!upper.includes("PROCEDURE DIVISION")) {
    diagnostics.push(markerAtIndex(source, "IGYDS1098-E PROCEDURE DIVISION missing or invalid.", 0));
  }

  const typoRegex = /\bDISPLY\b/gi;
  for (const match of source.matchAll(typoRegex)) {
    diagnostics.push(
      markerAtIndex(
        source,
        "IGYPS2205-S UNKNOWN VERB 'DISPLY'. DID YOU MEAN DISPLAY?",
        match.index ?? 0,
        6
      )
    );
  }

  if (!/\bDISPLAY\b/i.test(upper)) {
    diagnostics.push(markerAtPattern(source, "IGYPS2120-S No DISPLAY statement found.", /PROCEDURE DIVISION/i));
  }

  if (!/\bSTOP\s+RUN\./i.test(upper)) {
    diagnostics.push(markerAtPattern(source, "IGYPS2238-S STOP RUN statement missing terminating period.", /STOP\s+RUN/i));
  }

  if (hasPerformWithoutEnd(source)) {
    diagnostics.push(markerAtPattern(source, "IGYPS2282-S PERFORM BLOCK MISSING END-PERFORM.", /PERFORM/i));
  }

  if (hasUnbalancedIfBlocks(source)) {
    diagnostics.push(markerAtPattern(source, "IGYPS2284-S IF/END-IF BLOCKS ARE UNBALANCED.", /\bIF\b/i));
  }

  if (hasMalformedWsAmount(source)) {
    diagnostics.push(
      markerAtPattern(
        source,
        "IGYPS2302-S WS-AMOUNT VALUE is malformed. Expected numeric format like 100.00.",
        /WS-AMOUNT/i
      )
    );
  }

  if (hasMalformedWsRoute(source)) {
    diagnostics.push(
      markerAtPattern(
        source,
        "IGYPS2303-S WS-ROUTE VALUE is malformed. Expected route token like NYC->LON.",
        /WS-ROUTE/i
      )
    );
  }

  const atmCount = parseAtmCount(source);
  if (atmCount !== null && atmCount <= 0) {
    diagnostics.push(markerAtPattern(source, "IGYPS2310-S WS-ATM-COUNT MUST BE GREATER THAN ZERO.", /WS-ATM-COUNT/i));
  }
  if (atmCount !== null && atmCount > MAX_ATM_BATCH_COUNT) {
    diagnostics.push(
      markerAtPattern(
        source,
        `IGYPS2311-S WS-ATM-COUNT EXCEEDS SANDBOX BATCH LIMIT ${MAX_ATM_BATCH_COUNT}.`,
        /WS-ATM-COUNT/i
      )
    );
  }

  const hasDataDivision = /\bDATA DIVISION\b/i.test(upper);
  if (!hasDataDivision) {
    diagnostics.push({
      ...markerAtIndex(source, "IGYDS1124-W DATA DIVISION not found. Consider adding working storage.", 0),
      severity: "warning"
    });
  }

  return diagnostics;
}
