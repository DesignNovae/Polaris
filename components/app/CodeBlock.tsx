"use client";

/**
 * A code block for Strategist answers: language label, copy button and a
 * light syntax colouring (comments, strings, numbers, keywords) that covers
 * the languages students ask about without shipping a highlighter library.
 */

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

const KEYWORDS: Record<string, string[]> = {
  python: ["def", "return", "if", "elif", "else", "for", "while", "in", "not", "and", "or", "import", "from", "as", "class", "try", "except", "finally", "with", "lambda", "yield", "pass", "break", "continue", "None", "True", "False", "print", "range", "len", "int", "float", "str", "list", "dict", "set", "is", "raise", "global", "assert"],
  js: ["const", "let", "var", "function", "return", "if", "else", "for", "while", "of", "in", "new", "class", "extends", "import", "from", "export", "default", "async", "await", "try", "catch", "finally", "throw", "typeof", "null", "undefined", "true", "false", "this", "switch", "case", "break", "continue", "interface", "type", "console"],
  c: ["int", "long", "double", "float", "char", "bool", "void", "return", "if", "else", "for", "while", "do", "include", "using", "namespace", "std", "const", "struct", "class", "public", "private", "static", "true", "false", "nullptr", "auto", "vector", "string", "cout", "cin", "endl", "printf", "scanf", "main", "new", "break", "continue", "switch", "case", "import", "System", "out", "println", "String", "boolean"],
  sql: ["select", "from", "where", "group", "by", "order", "having", "join", "left", "right", "inner", "on", "as", "insert", "into", "values", "update", "set", "delete", "create", "table", "and", "or", "not", "null", "count", "sum", "avg", "limit", "distinct"],
};

const LABELS: Record<string, string> = {
  py: "Python", python: "Python", js: "JavaScript", javascript: "JavaScript", jsx: "JavaScript",
  ts: "TypeScript", typescript: "TypeScript", tsx: "TypeScript", c: "C", cpp: "C++", "c++": "C++",
  java: "Java", sql: "SQL", bash: "Shell", sh: "Shell", shell: "Shell", json: "JSON", html: "HTML", css: "CSS",
  text: "Output", txt: "Output", plaintext: "Output", output: "Output", console: "Output",
};

function family(lang: string): keyof typeof KEYWORDS | null {
  if (["py", "python"].includes(lang)) return "python";
  if (["js", "javascript", "jsx", "ts", "typescript", "tsx", "json"].includes(lang)) return "js";
  if (["c", "cpp", "c++", "java", "cs", "csharp"].includes(lang)) return "c";
  if (lang === "sql") return "sql";
  return null;
}

/** Best guess when the model left the fence untagged. */
function guessLanguage(code: string): string {
  if (/^\s*(def |import |from \S+ import|print\()/m.test(code) || /^\s*#/m.test(code) && /:\s*$/m.test(code)) return "python";
  if (/#include|std::|int main\s*\(/.test(code)) return "cpp";
  if (/public static void main|System\.out/.test(code)) return "java";
  if (/\b(const|let|function|=>|console\.log)\b/.test(code)) return "javascript";
  if (/^\s*select\b/im.test(code)) return "sql";
  if (/^\s*#/m.test(code) || /\bprint\(/.test(code)) return "python";
  return "";
}

function highlight(code: string, lang: string): ReactNode[] {
  const fam = family(lang);
  if (!fam) return [code];
  const words = new Set(KEYWORDS[fam]);
  const comment = fam === "python" ? "#[^\\n]*" : fam === "sql" ? "--[^\\n]*" : "\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/";
  const rx = new RegExp(`(${comment})|("(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*'|\`(?:[^\`\\\\]|\\\\.)*\`)|(\\b\\d+(?:\\.\\d+)?\\b)|([A-Za-z_][A-Za-z0-9_]*)`, "g");
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = rx.exec(code))) {
    if (m.index > last) out.push(code.slice(last, m.index));
    const [tok, cmt, str, num, word] = m;
    if (cmt) out.push(<span key={k++} className="italic text-[#9c8a78]">{tok}</span>);
    else if (str) out.push(<span key={k++} className="text-[#8fb573] dark:text-[#a9cf8c]">{tok}</span>);
    else if (num) out.push(<span key={k++} className="text-[#d39a62]">{tok}</span>);
    else if (word && (words.has(word) || (fam === "sql" && words.has(word.toLowerCase())))) out.push(<span key={k++} className="font-semibold text-[#c9844d] dark:text-[#e6a872]">{tok}</span>);
    else if (word && code[rx.lastIndex] === "(") out.push(<span key={k++} className="text-[#6f8fb8] dark:text-[#9bb8de]">{tok}</span>);
    else out.push(tok);
    last = rx.lastIndex;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

export function CodeBlock({ code, language, dark }: { code: string; language?: string; dark?: boolean }) {
  const [copied, setCopied] = useState(false);
  const text = code.replace(/\n$/, "");
  const lang = (language || guessLanguage(text)).toLowerCase();
  const label = LABELS[lang] ?? (lang ? lang.toUpperCase() : "Code");
  const lines = text.split("\n").length;

  return (
    <div
      className={cn(
        "not-prose my-1 overflow-hidden rounded-xl ring-1 ring-inset",
        dark ? "bg-[#14100d] ring-white/[0.1]" : "bg-[#1b1511] ring-black/10",
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-3.5 py-2">
        <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#d9b48f]">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m8 6-6 6 6 6M16 6l6 6-6 6" /></svg>
          {label}
        </span>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(text).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }).catch(() => {});
          }}
          className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[11.5px] font-medium text-[#cbb8a6] transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-polaris-400/60"
          aria-label={copied ? "Copied" : "Copy code"}
        >
          {copied ? (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 5 5 9-10" /></svg>
          ) : (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="flex max-w-full overflow-x-auto py-3 font-mono text-[12.5px] leading-[1.7]">
        {lines > 1 && (
          <span aria-hidden className="select-none border-r border-white/[0.06] pl-3.5 pr-3 text-right tabular-nums text-[#6d5e51]">
            {Array.from({ length: lines }, (_, i) => <span key={i} className="block">{i + 1}</span>)}
          </span>
        )}
        <code className="block whitespace-pre px-4 text-[#efe4d6]">{highlight(text, lang)}</code>
      </div>
    </div>
  );
}
