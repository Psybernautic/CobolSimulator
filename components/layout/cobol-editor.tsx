"use client";

import { useCallback, useEffect, useRef } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";

import { getCobolDiagnostics, type CobolDiagnostic } from "@/lib/cobol-diagnostics";

type CobolEditorProps = {
  value: string;
  onChange: (value: string) => void;
  height?: string;
  additionalDiagnostics?: CobolDiagnostic[];
};

export function CobolEditor({
  value,
  onChange,
  height = "320px",
  additionalDiagnostics = []
}: CobolEditorProps) {
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);

  const applyDiagnostics = useCallback((source: string, extraDiagnostics: CobolDiagnostic[]) => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const model = editor.getModel();
    if (!model) return;

    const markers = [...getCobolDiagnostics(source), ...extraDiagnostics].map((diag) => ({
      message: diag.message,
      startLineNumber: diag.startLineNumber,
      startColumn: diag.startColumn,
      endLineNumber: diag.endLineNumber,
      endColumn: diag.endColumn,
      severity:
        diag.severity === "error" ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning
    }));

    monaco.editor.setModelMarkers(model, "cobol-diagnostics", markers);
  }, []);

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    registerCobolLanguage(monaco);
    applyDiagnostics(value, additionalDiagnostics);
  };

  useEffect(() => {
    applyDiagnostics(value, additionalDiagnostics);
  }, [additionalDiagnostics, applyDiagnostics, value]);

  return (
    <Editor
      height={height}
      language="cobol"
      value={value}
      beforeMount={registerCobolLanguage}
      onMount={handleMount}
      onChange={(updated) => {
        const nextValue = updated ?? "";
        onChange(nextValue);
        applyDiagnostics(nextValue, additionalDiagnostics);
      }}
      options={{
        minimap: { enabled: false },
        fontSize: 13,
        lineNumbers: "on",
        roundedSelection: false,
        scrollBeyondLastLine: false,
        automaticLayout: true,
        fontFamily: "var(--font-plex)",
        cursorBlinking: "phase",
        renderLineHighlight: "all",
        wordWrap: "on",
        suggestOnTriggerCharacters: false,
        tabSize: 2,
        glyphMargin: false,
        lineDecorationsWidth: 8
      }}
      theme="cobol-currency-core"
    />
  );
}

function registerCobolLanguage(monaco: typeof Monaco) {
  if (!monaco.languages.getLanguages().some((lang) => lang.id === "cobol")) {
    monaco.languages.register({ id: "cobol" });
  }

  monaco.languages.setMonarchTokensProvider("cobol", {
    tokenizer: {
      root: [
        [/\b(IDENTIFICATION|ENVIRONMENT|DATA|PROCEDURE|WORKING-STORAGE|DIVISION|SECTION)\b/i, "keyword"],
        [/\b(PROGRAM-ID|DISPLAY|MOVE|ADD|SUBTRACT|COMPUTE|IF|ELSE|END-IF|STOP\s+RUN)\b/i, "keyword.control"],
        [/"[^"]*"/, "string"],
        [/\d+(\.\d+)?/, "number"],
        [/\*>.*$/, "comment"],
        [/\bPIC\b/i, "type"],
        [/\b[A-Z][A-Z0-9-]*\b/, "identifier"]
      ]
    }
  });

  monaco.editor.defineTheme("cobol-currency-core", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "00ff9d", fontStyle: "bold" },
      { token: "keyword.control", foreground: "29a8ff" },
      { token: "type", foreground: "ffb300" },
      { token: "string", foreground: "b8ffde" },
      { token: "number", foreground: "ffcc6e" },
      { token: "comment", foreground: "4b9b76" }
    ],
    colors: {
      "editor.background": "#030707",
      "editor.foreground": "#d7fbe9",
      "editorCursor.foreground": "#00ff9d",
      "editor.lineHighlightBackground": "#0c1818",
      "editorLineNumber.foreground": "#3f7563",
      "editorLineNumber.activeForeground": "#00ff9d",
      "editor.selectionBackground": "#1b3f32",
      "editor.inactiveSelectionBackground": "#1a3028"
    }
  });
}
