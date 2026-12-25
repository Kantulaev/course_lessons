export interface HeadingItem {
  id: string;
  text: string;
  level: number;
}

export function slugifyHeading(text: string): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, '')
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-');
  return cleaned || 'section';
}

export function extractHeadings(markdown: string): HeadingItem[] {
  const lines = markdown.split(/\r?\n/);
  const items: HeadingItem[] = [];
  const usedIds = new Map<string, number>();

  for (const line of lines) {
    const match = /^(#{1,3})\s+(.+?)\s*$/.exec(line);
    if (!match) continue;
    const level = match[1].length;
    const rawText = match[2].replace(/\*\*/g, '').replace(/`/g, '').trim();
    if (!rawText) continue;

    const baseId = slugifyHeading(rawText);
    const count = usedIds.get(baseId) ?? 0;
    usedIds.set(baseId, count + 1);
    const id = count === 0 ? baseId : `${baseId}-${count}`;

    items.push({ id, text: rawText, level });
  }

  return items;
}

/**
 * Replaces Obsidian wiki-embed audio syntax `![[path/to/file.wav]]` with
 * standard Markdown links targeting a custom `#obsidian-audio:` marker so
 * react-markdown can safely render interactive audio players without raw HTML.
 */
export function preprocessObsidianEmbeds(markdown: string): string {
  return markdown.replace(/!\[\[([^\]]+?\.wav)\]\]/gi, (_match, rawRef: string) => {
    const encoded = encodeURIComponent(rawRef.trim());
    return `\n\n[Audio Embed](#obsidian-audio:${encoded})\n\n`;
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
