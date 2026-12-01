import type { ReactNode } from "react";

function safeHref(raw: string): { href: string; external: boolean } | null {
  const value = raw.trim();
  if (value.startsWith("/") && !value.startsWith("//")) return { href: value, external: false };
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return { href: url.toString(), external: true };
  } catch {
    return null;
  }
}

function renderInline(value: string, keyPrefix: string): ReactNode[] {
  const tokens = value.split(/(\*\*.*?\*\*|\*.*?\*|~~.*?~~|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;
    if (token.startsWith("**") && token.endsWith("**")) return <strong key={key}>{token.slice(2, -2)}</strong>;
    if (token.startsWith("*") && token.endsWith("*")) return <em key={key}>{token.slice(1, -1)}</em>;
    if (token.startsWith("~~") && token.endsWith("~~")) return <del key={key}>{token.slice(2, -2)}</del>;
    if (token.startsWith("`") && token.endsWith("`")) return <code key={key}>{token.slice(1, -1)}</code>;
    const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const safe = safeHref(link[2]);
      if (!safe) return <span key={key}>{link[1]}</span>;
      return <a key={key} href={safe.href} target={safe.external ? "_blank" : undefined} rel={safe.external ? "noreferrer noopener" : undefined}>{link[1]}</a>;
    }
    return token;
  });
}

function isBlockStart(line: string) {
  return /^(#{1,3}\s|>\s?|[-*]\s|\d+\.\s|---+$|```)/.test(line.trim());
}

export function MarkdownContent({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) { index += 1; continue; }

    if (line.startsWith("```")) {
      const language = line.slice(3).trim();
      index += 1;
      const code: string[] = [];
      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        code.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(<pre key={blocks.length} data-language={language || undefined}><code>{code.join("\n")}</code></pre>);
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const children = renderInline(heading[2], `heading-${blocks.length}`);
      if (level === 1) blocks.push(<h2 key={blocks.length}>{children}</h2>);
      else if (level === 2) blocks.push(<h3 key={blocks.length}>{children}</h3>);
      else blocks.push(<h4 key={blocks.length}>{children}</h4>);
      index += 1;
      continue;
    }

    if (line === "---" || line === "***") {
      blocks.push(<hr key={blocks.length} />);
      index += 1;
      continue;
    }

    if (line.startsWith(">")) {
      const quote: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith(">")) {
        quote.push(lines[index].trim().replace(/^>\s?/, ""));
        index += 1;
      }
      blocks.push(<blockquote key={blocks.length}>{quote.map((item, i) => <p key={i}>{renderInline(item, `quote-${blocks.length}-${i}`)}</p>)}</blockquote>);
      continue;
    }

    if (/^[-*]\s/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*[-*]\s/.test(lines[index])) {
        items.push(lines[index].trim().replace(/^[-*]\s/, ""));
        index += 1;
      }
      blocks.push(<ul key={blocks.length}>{items.map((item, i) => <li key={i}>{renderInline(item, `ul-${blocks.length}-${i}`)}</li>)}</ul>);
      continue;
    }

    if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*\d+\.\s/.test(lines[index])) {
        items.push(lines[index].trim().replace(/^\d+\.\s/, ""));
        index += 1;
      }
      blocks.push(<ol key={blocks.length}>{items.map((item, i) => <li key={i}>{renderInline(item, `ol-${blocks.length}-${i}`)}</li>)}</ol>);
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index].trim())) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    if (paragraph.length === 0) {
      paragraph.push(line);
      index += 1;
    }
    blocks.push(<p key={blocks.length}>{paragraph.map((item, i) => <span key={i}>{i > 0 ? " " : ""}{renderInline(item, `p-${blocks.length}-${i}`)}</span>)}</p>);
  }

  return <div className="article-prose">{blocks}</div>;
}
