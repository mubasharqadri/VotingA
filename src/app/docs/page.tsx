"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Server,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/ToastProvider";

type DocSlug = "installation" | "technical" | "user-guide";

interface DocMeta {
  slug: DocSlug;
  fileName: string;
  filePath: string;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DOC_TABS: DocMeta[] = [
  {
    slug: "installation",
    fileName: "INSTALLATION.md",
    filePath: "docs/INSTALLATION.md",
    label: "Installation (Web, Windows & Linux)",
    shortDesc: "VPS + Nginx + SSL, Vercel, Docker, Windows Server & Ubuntu/RHEL",
    icon: Server,
  },
  {
    slug: "technical",
    fileName: "TECHNICAL_DOCUMENTATION.md",
    filePath: "docs/TECHNICAL_DOCUMENTATION.md",
    label: "Technical Documentation",
    shortDesc: "Architecture, 7-table schema, 24 APIs, RBAC, NADRA & biometrics",
    icon: Code2,
  },
  {
    slug: "user-guide",
    fileName: "USER_GUIDE_OPTIONS_AND_REPORTS.md",
    filePath: "docs/USER_GUIDE_OPTIONS_AND_REPORTS.md",
    label: "User Options & Reports",
    shortDesc: "Every module, filter, field, 20 reports & 53-col CSV dictionary",
    icon: BookOpen,
  },
];

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push(
        <strong key={keyIdx++} className="font-semibold text-slate-950">
          {renderInline(raw.slice(2, -2))}
        </strong>
      );
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      tokens.push(
        <code
          key={keyIdx++}
          className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[11.5px] font-medium text-slate-900"
        >
          {raw.slice(1, -1)}
        </code>
      );
    } else if (raw.startsWith("[")) {
      const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(raw);
      if (m) {
        const href = m[2];
        const isExternal = href.startsWith("http");
        tokens.push(
          <a
            key={keyIdx++}
            href={href}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noreferrer" : undefined}
            className="font-medium text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-900"
          >
            {renderInline(m[1])}
          </a>
        );
      } else {
        tokens.push(raw);
      }
    } else if (raw.startsWith("*") && raw.endsWith("*")) {
      tokens.push(
        <em key={keyIdx++} className="italic text-slate-700">
          {raw.slice(1, -1)}
        </em>
      );
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

function MarkdownView({ content }: { content: string }) {
  const blocks = useMemo(() => {
    const lines = content.split(/\r?\n/);
    const out: React.ReactNode[] = [];
    let i = 0;
    let key = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Fenced code block
      if (trimmed.startsWith("```")) {
        const lang = trimmed.slice(3).trim();
        const codeLines: string[] = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith("```")) {
          codeLines.push(lines[i]);
          i++;
        }
        i++;
        out.push(
          <div
            key={key++}
            className="my-4 overflow-hidden rounded-xl border border-slate-800 bg-slate-950"
          >
            {lang && (
              <div className="border-b border-slate-800 bg-slate-900 px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {lang}
              </div>
            )}
            <pre className="overflow-x-auto p-4 font-mono text-[11.5px] leading-relaxed text-slate-100">
              <code>{codeLines.join("\n")}</code>
            </pre>
          </div>
        );
        continue;
      }

      // Horizontal rule
      if (/^---+$/.test(trimmed)) {
        out.push(<hr key={key++} className="my-6 border-slate-200" />);
        i++;
        continue;
      }

      // Headings
      const hMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
      if (hMatch) {
        const level = hMatch[1].length;
        const text = hMatch[2].trim();
        const id = slugifyHeading(text);
        if (level === 1) {
          out.push(
            <h1
              key={key++}
              id={id}
              className="font-display mb-2 mt-1 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl"
            >
              {renderInline(text)}
            </h1>
          );
        } else if (level === 2) {
          out.push(
            <h2
              key={key++}
              id={id}
              className="font-display mb-3 mt-8 scroll-mt-20 border-b border-slate-200 pb-2 text-lg font-extrabold tracking-tight text-slate-950"
            >
              {renderInline(text)}
            </h2>
          );
        } else if (level === 3) {
          out.push(
            <h3
              key={key++}
              id={id}
              className="font-display mb-2 mt-5 scroll-mt-20 text-sm font-bold text-slate-900 sm:text-base"
            >
              {renderInline(text)}
            </h3>
          );
        } else {
          out.push(
            <h4
              key={key++}
              id={id}
              className="mb-1.5 mt-4 text-xs font-bold uppercase tracking-wider text-blue-700"
            >
              {renderInline(text)}
            </h4>
          );
        }
        i++;
        continue;
      }

      // Blockquote
      if (trimmed.startsWith(">")) {
        const qLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) {
          qLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i++;
        }
        out.push(
          <blockquote
            key={key++}
            className="my-4 rounded-r-xl border-l-4 border-blue-600 bg-blue-50/60 px-4 py-3 text-xs leading-relaxed text-slate-700"
          >
            {renderInline(qLines.join(" "))}
          </blockquote>
        );
        continue;
      }

      // Markdown table
      if (
        trimmed.startsWith("|") &&
        i + 1 < lines.length &&
        /^\|[\s:|-]+\|/.test(lines[i + 1].trim())
      ) {
        const parseRow = (row: string) =>
          row
            .trim()
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split(/(?<!\\)\|/)
            .map((cell) => cell.replace(/\\\|/g, "|").trim());

        const headers = parseRow(lines[i]);
        i += 2; // skip header + separator
        const bodyRows: string[][] = [];
        while (i < lines.length && lines[i].trim().startsWith("|")) {
          bodyRows.push(parseRow(lines[i]));
          i++;
        }

        out.push(
          <div
            key={key++}
            className="my-4 overflow-hidden rounded-xl border border-slate-200 bg-white"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-bold uppercase tracking-wider text-slate-600">
                  <tr>
                    {headers.map((h, hIdx) => (
                      <th key={hIdx} className="px-3.5 py-2.5">
                        {renderInline(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bodyRows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-slate-50/70">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3.5 py-2 align-top text-slate-700">
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
        continue;
      }

      // Unordered list
      if (/^[-*]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*[-*]\s+/, "").trim());
          i++;
        }
        out.push(
          <ul key={key++} className="my-3 list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-slate-700">
            {items.map((it, idx) => (
              <li key={idx}>{renderInline(it)}</li>
            ))}
          </ul>
        );
        continue;
      }

      // Ordered list
      if (/^\d+\.\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*\d+\.\s+/, "").trim());
          i++;
        }
        out.push(
          <ol key={key++} className="my-3 list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-slate-700">
            {items.map((it, idx) => (
              <li key={idx}>{renderInline(it)}</li>
            ))}
          </ol>
        );
        continue;
      }

      // Paragraph
      const pLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() !== "" &&
        !lines[i].trim().startsWith("#") &&
        !lines[i].trim().startsWith("```") &&
        !lines[i].trim().startsWith("|") &&
        !lines[i].trim().startsWith(">") &&
        !/^---+$/.test(lines[i].trim()) &&
        !/^[-*]\s+/.test(lines[i].trim()) &&
        !/^\d+\.\s+/.test(lines[i].trim())
      ) {
        pLines.push(lines[i].trim());
        i++;
      }
      out.push(
        <p key={key++} className="my-2.5 text-[13.5px] leading-relaxed text-slate-700">
          {renderInline(pLines.join(" "))}
        </p>
      );
    }
    return out;
  }, [content]);

  return <div className="prose-civitas min-w-0">{blocks}</div>;
}

function DocsCenterContent() {
  const searchParams = useSearchParams();
  const { toast } = useApp();
  const paramDoc = searchParams.get("doc");
  const initialSlug: DocSlug =
    paramDoc === "technical" || paramDoc === "user-guide" || paramDoc === "installation"
      ? paramDoc
      : "installation";

  const [activeSlug, setActiveSlug] = useState<DocSlug>(initialSlug);

  useEffect(() => {
    if (paramDoc === "technical" || paramDoc === "user-guide" || paramDoc === "installation") {
      const t = setTimeout(() => setActiveSlug(paramDoc), 0);
      return () => clearTimeout(t);
    }
  }, [paramDoc]);

  const [content, setContent] = useState<string>("");
  const [sizeBytes, setSizeBytes] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);

  const activeMeta = DOC_TABS.find((d) => d.slug === activeSlug) ?? DOC_TABS[0];

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/docs/${activeSlug}`, { cache: "no-store" });
        if (!res.ok) throw new Error("Failed");
        const json = await res.json();
        if (!cancelled) {
          setContent(json.content ?? "");
          setSizeBytes(json.sizeBytes ?? 0);
        }
      } catch {
        if (!cancelled) toast("Failed to load documentation file", { tone: "error" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [activeSlug, toast]);

  const toc = useMemo(() => {
    return content
      .split(/\r?\n/)
      .filter((l) => /^##\s+/.test(l.trim()))
      .map((l) => {
        const text = l.trim().replace(/^##\s+/, "");
        return { text, id: slugifyHeading(text) };
      });
  }, [content]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      toast("Markdown copied to clipboard", { description: activeMeta.filePath });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Clipboard copy blocked", { tone: "warning" });
    }
  };

  return (
    <AppShell
      title="Documentation & Manuals"
      subtitle="Official Installation, Technical Architecture & End-User Reports guides"
      actions={
        <div className="flex items-center gap-1.5">
          <a
            href={`/api/docs/${activeSlug}?format=pdf&orientation=portrait&inline=1`}
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 md:inline-flex"
            title="Generated A4 Portrait Vector PDF with Page X of Y, Printed by & Print time"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            PDF (Portrait)
          </a>
          <a
            href={`/api/docs/${activeSlug}?format=pdf&orientation=landscape`}
            download
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 lg:inline-flex"
            title="Download generated A4 Landscape Vector PDF"
          >
            <FileText className="h-3.5 w-3.5 text-slate-600" />
            PDF (Land)
          </a>
          <a
            href={`/api/docs/${activeSlug}?download=1`}
            download={activeMeta.fileName}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Download .MD
          </a>
        </div>
      }
    >
      <div className="space-y-5">
        {/* 3 Document Selector Cards */}
        <div className="no-print grid grid-cols-1 gap-3 md:grid-cols-3">
          {DOC_TABS.map((doc) => {
            const Icon = doc.icon;
            const active = activeSlug === doc.slug;
            return (
              <div
                key={doc.slug}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white shadow-md"
                    : "border-slate-200 bg-white text-slate-900 hover:border-slate-300"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveSlug(doc.slug)}
                  className="text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                        active ? "bg-white/15 text-emerald-300" : "bg-blue-50 text-blue-700"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span
                      className={`font-mono text-[10px] font-semibold ${
                        active ? "text-slate-300" : "text-slate-400"
                      }`}
                    >
                      {doc.filePath}
                    </span>
                  </div>
                  <p className="mt-3 font-display text-sm font-bold">{doc.label}</p>
                  <p
                    className={`mt-1 text-xs leading-snug ${
                      active ? "text-slate-300" : "text-slate-500"
                    }`}
                  >
                    {doc.shortDesc}
                  </p>
                </button>
                <div
                  className={`mt-3 flex items-center justify-between border-t pt-2.5 text-[11px] font-semibold ${
                    active ? "border-white/15" : "border-slate-100"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveSlug(doc.slug)}
                    className={active ? "text-emerald-300" : "text-blue-700 hover:underline"}
                  >
                    {active ? "Currently viewing" : "Read manual →"}
                  </button>
                  <a
                    href={`/api/docs/${doc.slug}?download=1`}
                    download={doc.fileName}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 ${
                      active
                        ? "bg-white/10 text-white hover:bg-white/20"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    <Download className="h-3 w-3" /> .md
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* Viewer Split: Section Outline + Document Body */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* TOC Rail */}
          <aside className="no-print hidden xl:col-span-3 xl:block">
            <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <FileText className="h-3.5 w-3.5 text-blue-600" />
                On This Page
              </p>
              <nav className="max-h-[65vh] space-y-1 overflow-y-auto pr-1 text-xs">
                {toc.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="block rounded-lg px-2.5 py-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950"
                  >
                    {item.text.replace(/`/g, "")}
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          {/* Document Canvas */}
          <article className="print-card overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs xl:col-span-9">
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="rounded bg-slate-200/80 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800">
                  {activeMeta.filePath}
                </span>
                {sizeBytes > 0 && (
                  <span className="font-mono text-[10.5px] text-slate-500">
                    {(sizeBytes / 1024).toFixed(1)} KB
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Markdown
                    </>
                  )}
                </button>
                <a
                  href={`/api/docs/${activeSlug}?download=1`}
                  download={activeMeta.fileName}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
              </div>
            </div>

            <div className="p-5 sm:p-8">
              {loading ? (
                <div className="space-y-3">
                  <div className="h-8 w-2/3 animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
                  <div className="h-40 w-full animate-pulse rounded-xl bg-slate-100" />
                </div>
              ) : (
                <MarkdownView content={content} />
              )}
            </div>
          </article>
        </div>
      </div>
    </AppShell>
  );
}

export default function DocsPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="Documentation & Manuals">
          <div className="h-96 animate-pulse rounded-2xl bg-white" />
        </AppShell>
      }
    >
      <DocsCenterContent />
    </Suspense>
  );
}
