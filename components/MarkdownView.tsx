'use client';

import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) {
      nodes.push(text.slice(last, match.index));
    }
    const token = match[0];
    if (token.startsWith('`')) {
      nodes.push(<code key={key++}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith('**')) {
      nodes.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*')) {
      nodes.push(<em key={key++}>{token.slice(1, -1)}</em>);
    }
    last = match.index + token.length;
  }
  if (last < text.length) {
    nodes.push(text.slice(last));
  }
  return nodes;
}

export default function MarkdownView({
  content,
  onToggleCheckbox,
}: {
  content: string;
  onToggleCheckbox?: (lineIndex: number) => void;
}) {
  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trimStart().startsWith('```')) {
      const codeLines: string[] = [];
      const start = i;
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      blocks.push(
        <pre key={`code-${start}`}>
          <code>{codeLines.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^\s*(?:---|___|\*\*\*)\s*$/.test(line)) {
      blocks.push(<hr key={`hr-${i}`} />);
      i++;
      continue;
    }

    // Headings
    const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const text = hMatch[2];
      if (level === 1) blocks.push(<h1 key={`h-${i}`}>{renderInline(text)}</h1>);
      else if (level === 2) blocks.push(<h2 key={`h-${i}`}>{renderInline(text)}</h2>);
      else blocks.push(<h3 key={`h-${i}`}>{renderInline(text)}</h3>);
      i++;
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith('> ')) {
      const quoteLines: string[] = [];
      const start = i;
      while (i < lines.length && lines[i].trimStart().startsWith('> ')) {
        quoteLines.push(lines[i].trimStart().slice(2));
        i++;
      }
      blocks.push(
        <blockquote key={`bq-${start}`}>
          {quoteLines.map((q, idx) => (
            <p key={idx}>{renderInline(q)}</p>
          ))}
        </blockquote>,
      );
      continue;
    }

    // Unordered list / checklist
    if (/^\s*[-*]\s+/.test(line)) {
      const items: React.ReactNode[] = [];
      const start = i;
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const lineIdx = i;
        const body = lines[i].replace(/^\s*[-*]\s+/, '');
        const checkMatch = body.match(/^\[([ xX])\]\s+(.*)$/);
        if (checkMatch) {
          const checked = checkMatch[1].toLowerCase() === 'x';
          items.push(
            <li key={lineIdx} className={`md-check${checked ? ' done' : ''}`}>
              <label>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!onToggleCheckbox}
                  onChange={() => onToggleCheckbox?.(lineIdx)}
                />
                <span>{renderInline(checkMatch[2])}</span>
              </label>
            </li>,
          );
        } else {
          items.push(<li key={lineIdx}>{renderInline(body)}</li>);
        }
        i++;
      }
      blocks.push(<ul key={`ul-${start}`}>{items}</ul>);
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: React.ReactNode[] = [];
      const start = i;
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const body = lines[i].replace(/^\s*\d+\.\s+/, '');
        items.push(<li key={i}>{renderInline(body)}</li>);
        i++;
      }
      blocks.push(<ol key={`ol-${start}`}>{items}</ol>);
      continue;
    }

    // Paragraph
    const para: string[] = [];
    const start = i;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s+|>\s+|```|\s*[-*]\s+|\s*\d+\.\s+|\s*(?:---|___|\*\*\*)\s*$)/.test(lines[i])
    ) {
      para.push(lines[i]);
      i++;
    }
    blocks.push(<p key={`p-${start}`}>{renderInline(para.join(' '))}</p>);
  }

  if (!blocks.length) {
    return <p className="md-empty">Start typing Markdown or import a PDF to see your formatted note here.</p>;
  }

  return <div className="md-view">{blocks}</div>;
}
