"use client";

import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return tokens.filter(Boolean).map((token, idx) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-zinc-950">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      return (
        <em key={idx} className="italic text-zinc-600">
          {token.slice(1, -1)}
        </em>
      );
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[11px] text-zinc-800"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?[\s:-]+\|[\s|:-]*$/.test(trimmed) && trimmed.includes("-");
}

export function MarkdownView({ content }: { content: string }) {
  const lines = (content || "").split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let tableLines: string[] = [];
  let keyCounter = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul
        key={`ul-${keyCounter++}`}
        className="my-2 list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-zinc-700"
      >
        {listItems.map((item, i) => (
          <li key={i}>{renderInline(item)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  const flushTable = () => {
    if (tableLines.length === 0) return;
    const rows = tableLines
      .filter((l) => !isTableSeparator(l))
      .map(parseTableRow);
    tableLines = [];
    if (rows.length === 0) return;

    const [header, ...body] = rows;
    blocks.push(
      <div key={`tbl-${keyCounter++}`} className="my-3 overflow-x-auto rounded-md border border-zinc-200">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="bg-zinc-50 text-zinc-700">
            <tr>
              {header.map((cell, i) => (
                <th
                  key={i}
                  className="border-b border-zinc-200 px-3 py-2 font-semibold"
                >
                  {renderInline(cell)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 bg-white text-zinc-700">
            {body.map((row, rIdx) => (
              <tr key={rIdx}>
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-3 py-2 align-top">
                    {renderInline(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      flushTable();
      continue;
    }

    if (line.startsWith("|") && line.includes("|")) {
      flushList();
      tableLines.push(line);
      continue;
    } else {
      flushTable();
    }

    if (line.startsWith("### ")) {
      flushList();
      blocks.push(
        <h4
          key={`h4-${keyCounter++}`}
          className="mt-3 mb-1 text-[13px] font-semibold text-zinc-900"
        >
          {renderInline(line.replace(/^###\s+/, ""))}
        </h4>
      );
    } else if (line.startsWith("## ")) {
      flushList();
      blocks.push(
        <h3
          key={`h3-${keyCounter++}`}
          className="mt-3 mb-1.5 text-sm font-semibold text-zinc-950"
        >
          {renderInline(line.replace(/^##\s+/, ""))}
        </h3>
      );
    } else if (line.startsWith("# ")) {
      flushList();
      blocks.push(
        <h2
          key={`h2-${keyCounter++}`}
          className="mt-3 mb-2 text-base font-bold text-zinc-950"
        >
          {renderInline(line.replace(/^#\s+/, ""))}
        </h2>
      );
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      listItems.push(line.replace(/^[-*]\s+/, ""));
    } else if (/^\d+\.\s+/.test(line)) {
      listItems.push(line.replace(/^\d+\.\s+/, ""));
    } else {
      flushList();
      blocks.push(
        <p
          key={`p-${keyCounter++}`}
          className="my-2 text-[13px] leading-relaxed text-zinc-700"
        >
          {renderInline(line)}
        </p>
      );
    }
  }
  flushList();
  flushTable();

  return <div className="space-y-0.5">{blocks}</div>;
}
