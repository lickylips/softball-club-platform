/**
 * Lightweight, zero-dependency Markdown-to-HTML renderer for Cloudflare Workers.
 * Escapes raw HTML by default to prevent XSS from user/admin-authored Markdown.
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderInline(line: string): string {
  let out = escapeHtml(line);
  // Images ![alt](url)
  out = out.replace(
    /!\[([^\]]*)\]\(([^)\s]+)\)/g,
    '<img src="$2" alt="$1" class="rounded-lg my-4 max-w-full h-auto" loading="lazy" />'
  );
  // Links [text](url)
  out = out.replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    '<a href="$2" class="underline font-medium text-[var(--club-primary)] hover:opacity-80">$1</a>'
  );
  // Bold **text**
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic *text*
  out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
  // Inline code `code`
  out = out.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-neutral-100 text-sm font-mono">$1</code>');
  return out;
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

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeLists();
      continue;
    }

    if (/^---+$/.test(line)) {
      closeLists();
      html.push('<hr class="my-6 border-neutral-200" />');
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
      html.push(`<h${level} class="${sizes[level]}" style="color: var(--club-primary);">${renderInline(headingMatch[2])}</h${level}>`);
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
      continue;
    }

    const quoteMatch = line.match(/^>\s+(.+)$/);
    if (quoteMatch) {
      closeLists();
      html.push(
        `<blockquote class="border-l-4 pl-4 italic text-neutral-600 my-4" style="border-color: var(--club-accent);">${renderInline(quoteMatch[1])}</blockquote>`
      );
      continue;
    }

    closeLists();
    html.push(`<p class="my-3 leading-relaxed">${renderInline(line)}</p>`);
  }

  closeLists();
  return html.join('\n');
}
