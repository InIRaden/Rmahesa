"use client";

import { Fragment } from "react";
import type { ReactNode } from "react";

function sanitizeHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://") || trimmed.startsWith("mailto:") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return null;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  // Clean up stray unmatched double-asterisks at line boundaries
  const nodes: ReactNode[] = [];
  const tokenRegex = /(\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\n]+)\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const plain = text.slice(lastIndex, match.index).replace(/\*\*/g, "");
      if (plain) nodes.push(<Fragment key={`${keyPrefix}-t-${idx++}`}>{plain}</Fragment>);
    }

    if (match[2] && match[3]) {
      const safeHref = sanitizeHref(match[3]);
      if (safeHref) {
        const external = safeHref.startsWith("http");
        nodes.push(
          <a
            key={`${keyPrefix}-a-${idx++}`}
            href={safeHref}
            target={external ? "_blank" : undefined}
            rel={external ? "noreferrer" : undefined}
            className="ai-md-link"
          >
            {match[2]}
          </a>,
        );
      } else {
        nodes.push(<Fragment key={`${keyPrefix}-at-${idx++}`}>{match[2]}</Fragment>);
      }
    } else if (match[4]) {
      nodes.push(
        <code key={`${keyPrefix}-c-${idx++}`} className="ai-md-inline-code">
          {match[4]}
        </code>,
      );
    } else if (match[5] || match[6]) {
      nodes.push(<strong key={`${keyPrefix}-b-${idx++}`}>{match[5] ?? match[6]}</strong>);
    } else if (match[7]) {
      nodes.push(<em key={`${keyPrefix}-i-${idx++}`}>{match[7]}</em>);
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    const tail = text.slice(lastIndex).replace(/\*\*/g, "");
    if (tail) nodes.push(<Fragment key={`${keyPrefix}-e-${idx++}`}>{tail}</Fragment>);
  }

  return nodes;
}

type Block =
  | { type: "code"; lang: string; content: string }
  | { type: "heading"; level: number; content: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "hr" }
  | { type: "paragraph"; lines: string[] };

function parseBlocks(markdown: string): Block[] {
  const normalized = markdown.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const blocks: Block[] = [];
  const lines = normalized.split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    const fenceMatch = trimmed.match(/^```([a-zA-Z0-9_-]*)/);
    if (fenceMatch) {
      const lang = fenceMatch[1] ?? "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: "code", lang, content: codeLines.join("\n") });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // Heading
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ type: "heading", level: headingMatch[1].length, content: headingMatch[2].trim() });
      i++;
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph
    const paragraphLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("```") &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paragraphLines.push(lines[i].trim());
      i++;
    }
    if (paragraphLines.length > 0) {
      blocks.push({ type: "paragraph", lines: paragraphLines });
    }
  }

  return blocks;
}

export default function AiMarkdown({ content }: { content: string }) {
  const blocks = parseBlocks(content);

  return (
    <div className="ai-md">
      {blocks.map((block, index) => {
        const key = `b-${index}`;
        if (block.type === "code") {
          return (
            <pre key={key} className="ai-md-pre">
              {block.lang && <span className="ai-md-lang">{block.lang}</span>}
              <code>{block.content}</code>
            </pre>
          );
        }
        if (block.type === "hr") {
          return <hr key={key} className="ai-md-hr" />;
        }
        if (block.type === "heading") {
          return (
            <div key={key} className={`ai-md-h ai-md-h${block.level}`}>
              {renderInline(block.content, key)}
            </div>
          );
        }
        if (block.type === "ul") {
          return (
            <ul key={key} className="ai-md-list">
              {block.items.map((item, idx) => (
                <li key={`${key}-li-${idx}`}>{renderInline(item, `${key}-li-${idx}`)}</li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={key} className="ai-md-list ai-md-ol">
              {block.items.map((item, idx) => (
                <li key={`${key}-li-${idx}`}>{renderInline(item, `${key}-li-${idx}`)}</li>
              ))}
            </ol>
          );
        }
        return (
          <p key={key} className="ai-md-p">
            {block.lines.map((line, idx) => (
              <Fragment key={`${key}-l-${idx}`}>
                {idx > 0 && <br />}
                {renderInline(line, `${key}-l-${idx}`)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
