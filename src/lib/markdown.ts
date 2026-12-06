/**
 * Lightweight, zero-dependency Markdown-to-HTML renderer for Cloudflare Workers.
 * Supports headings, lists, blockquotes, horizontal rules, links, images,
 * inline formatting, and GitHub-Flavored Markdown pipe tables.
 * Escapes raw HTML by default to prevent XSS.
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(rawUrl: string, allowMailto = false): string | null {
  const decoded = rawUrl.replace(/&amp;/g, '&').trim();
  if (!decoded) return null;
  // Allow single-slash relative paths (reject protocol-relative //evil.com)
  if (decoded.startsWith('/') && !decoded.startsWith('//')) {
    return rawUrl.trim();
  }
  const lower = decoded.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    return rawUrl.trim();
  }
  if (allowMailto && lower.startsWith('mailto:')) {
    return rawUrl.trim();
  }
  return null;
}

function renderInline(line: string): string {
  let out = escapeHtml(line);
  // Images ![alt](url)
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_m, alt: string, url: string) => {
    const safe = safeUrl(url, false);
    if (!safe) return alt;
    return `<img src="${safe}" alt="${alt}" class="rounded-lg my-4 max-w-full h-auto shadow-sm" loading="lazy" />`;
  });
  // Links [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text: string, url: string) => {
    const safe = safeUrl(url, true);
    if (!safe) return text;
    const isExternal = /^https?:\/\//i.test(safe);
    const extraAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${safe}"${extraAttrs} class="underline font-medium text-[var(--club-primary)] hover:opacity-80">${text}</a>`;
  });
  // Bold **text**
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic *text*
  out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
  // Inline code `code`
  out = out.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-neutral-100 text-sm font-mono">$1</code>');
  return out;
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells = trimmed.split('|').map((c) => c.trim());
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

export function renderMarkdown(markdown: string | null | undefined): string {
  if (!markdown) return '';
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const html: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      html.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      html.push('</ol>');
      inOl = false;
    }
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      closeLists();
      i++;
      continue;
    }

    // GitHub-Flavored Markdown pipe table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      closeLists();
      const headers = splitTableRow(line);
      const alignments = splitTableRow(lines[i + 1]).map((sep) => {
        if (sep.startsWith(':') && sep.endsWith(':')) return 'text-center';
        if (sep.endsWith(':')) return 'text-right';
        return 'text-left';
      });
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        bodyRows.push(splitTableRow(lines[i]));
        i++;
      }

      html.push('<div class="overflow-x-auto my-5 rounded-lg border border-neutral-200">');
      html.push('<table class="w-full text-sm border-collapse">');
      html.push('<thead class="bg-neutral-100 text-neutral-700 text-xs uppercase"><tr>');
      headers.forEach((h, idx) => {
        const align = alignments[idx] || 'text-left';
        html.push(`<th class="px-3 py-2.5 font-bold border-b border-neutral-200 ${align}">${renderInline(h)}</th>`);
      });
      html.push('</tr></thead><tbody class="divide-y divide-neutral-100 bg-white">');
      for (const row of bodyRows) {
        html.push('<tr class="hover:bg-neutral-50">');
        headers.forEach((_, idx) => {
          const align = alignments[idx] || 'text-left';
          const cell = row[idx] ?? '';
          html.push(`<td class="px-3 py-2 ${align}">${renderInline(cell)}</td>`);
        });
        html.push('</tr>');
      }
      html.push('</tbody></table></div>');
      continue;
    }

    if (/^---+$/.test(line)) {
      closeLists();
      html.push('<hr class="my-6 border-neutral-200" />');
      i++;
      continue;
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      closeLists();
      const level = headingMatch[1].length;
      const sizes: Record<number, string> = {
        1: 'club-heading text-3xl font-bold mt-8 mb-3',
        2: 'club-heading text-2xl font-bold mt-7 mb-2',
        3: 'club-heading text-xl font-bold mt-5 mb-2',
        4: 'text-lg font-bold mt-4 mb-1',
      };
      html.push(
        `<h${level} class="${sizes[level]}" style="color: var(--club-primary);">${renderInline(headingMatch[2])}</h${level}>`
      );
      i++;
      continue;
    }

    const ulMatch = line.match(/^[-*]\s+(.+)$/);
    if (ulMatch) {
      if (inOl) {
        html.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        html.push('<ul class="list-disc pl-6 my-3 space-y-1.5">');
        inUl = true;
      }
      html.push(`<li>${renderInline(ulMatch[1])}</li>`);
      i++;
      continue;
    }

    const olMatch = line.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (inUl) {
        html.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        html.push('<ol class="list-decimal pl-6 my-3 space-y-1.5">');
        inOl = true;
      }
      html.push(`<li>${renderInline(olMatch[1])}</li>`);
      i++;
      continue;
    }

    const quoteMatch = line.match(/^>\s+(.+)$/);
    if (quoteMatch) {
      closeLists();
      html.push(
        `<blockquote class="border-l-4 pl-4 italic text-neutral-600 my-4" style="border-color: var(--club-accent);">${renderInline(quoteMatch[1])}</blockquote>`
      );
      i++;
      continue;
    }

    closeLists();
    html.push(`<p class="my-3 leading-relaxed">${renderInline(line)}</p>`);
    i++;
  }

  closeLists();
  return html.join('\n');
}
