import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = __dirname;
const CONTENT_DIRS = ['eng', 'ru'] as const;
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

type LangCode = 'eng' | 'ru';

interface FileNode {
  type: 'file';
  kind: 'lesson' | 'audio';
  name: string;
  title: string;
  path: string;
  size: number;
  lang: LangCode;
  course: string;
  level: string;
}

interface DirNode {
  type: 'dir';
  name: string;
  path: string;
  children: Array<DirNode | FileNode>;
  fileCount: number;
}

interface SearchEntry {
  path: string;
  title: string;
  lang: LangCode;
  course: string;
  level: string;
  raw: string;
  lower: string;
}

const naturalCollator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

function toPosix(relPath: string): string {
  return relPath.split(path.sep).join('/');
}

function isSafeRelativePath(relPath: string): boolean {
  if (!relPath || relPath.includes('\0')) return false;
  const normalized = path.posix.normalize(relPath.replace(/\\/g, '/'));
  if (normalized.startsWith('/') || normalized.startsWith('..')) return false;
  const topSegment = normalized.split('/')[0];
  if (topSegment !== 'eng' && topSegment !== 'ru') return false;
  const fullPath = path.resolve(ROOT_DIR, normalized);
  const allowedRoot = path.resolve(ROOT_DIR, topSegment);
  return fullPath.startsWith(allowedRoot + path.sep);
}

function resolveSafeFile(relPath: string): string | null {
  if (!isSafeRelativePath(relPath)) return null;
  const normalized = path.posix.normalize(relPath.replace(/\\/g, '/'));
  const fullPath = path.resolve(ROOT_DIR, normalized);
  try {
    const stat = fs.statSync(fullPath);
    if (!stat.isFile()) return null;
    return fullPath;
  } catch {
    return null;
  }
}

function deriveTitle(name: string, kind: 'lesson' | 'audio'): string {
  if (kind === 'audio') {
    return name.replace(/\.wav$/i, '');
  }
  return name.replace(/\.md$/i, '');
}

function sortNodes(nodes: Array<DirNode | FileNode>): Array<DirNode | FileNode> {
  return nodes.sort((a, b) => {
    if (a.type === 'file' && b.type === 'dir') {
      return a.name.toLowerCase().includes('grammar') || a.name.toLowerCase().includes('грамматика') ? -1 : 1;
    }
    if (a.type === 'dir' && b.type === 'file') {
      return b.name.toLowerCase().includes('grammar') || b.name.toLowerCase().includes('грамматика') ? 1 : -1;
    }
    if (a.type === 'file' && b.type === 'file') {
      const aGrammar = a.name.toLowerCase().includes('grammar') || a.name.toLowerCase().includes('грамматика');
      const bGrammar = b.name.toLowerCase().includes('grammar') || b.name.toLowerCase().includes('грамматика');
      if (aGrammar && !bGrammar) return -1;
      if (!aGrammar && bGrammar) return 1;
    }
    return naturalCollator.compare(a.name, b.name);
  });
}

function scanDirectory(absDir: string, lang: LangCode, audioPaths: string[], lessonPaths: string[]): DirNode {
  const relDir = toPosix(path.relative(ROOT_DIR, absDir));
  const parts = relDir.split('/');
  const course = parts[1] ?? '';
  const level = parts[2] ?? '';
  const entries = fs.readdirSync(absDir, { withFileTypes: true });
  const children: Array<DirNode | FileNode> = [];
  let fileCount = 0;

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const entryAbs = path.join(absDir, entry.name);
    const entryRel = toPosix(path.relative(ROOT_DIR, entryAbs));

    if (entry.isDirectory()) {
      const subDir = scanDirectory(entryAbs, lang, audioPaths, lessonPaths);
      if (subDir.fileCount > 0) {
        children.push(subDir);
        fileCount += subDir.fileCount;
      }
    } else if (entry.isFile()) {
      const lowerName = entry.name.toLowerCase();
      if (lowerName.endsWith('.md')) {
        const stat = fs.statSync(entryAbs);
        lessonPaths.push(entryRel);
        children.push({
          type: 'file',
          kind: 'lesson',
          name: entry.name,
          title: deriveTitle(entry.name, 'lesson'),
          path: entryRel,
          size: stat.size,
          lang,
          course,
          level,
        });
        fileCount += 1;
      } else if (lowerName.endsWith('.wav')) {
        const stat = fs.statSync(entryAbs);
        audioPaths.push(entryRel);
        children.push({
          type: 'file',
          kind: 'audio',
          name: entry.name,
          title: deriveTitle(entry.name, 'audio'),
          path: entryRel,
          size: stat.size,
          lang,
          course,
          level,
        });
        fileCount += 1;
      }
    }
  }

  return {
    type: 'dir',
    name: path.basename(absDir),
    path: relDir,
    children: sortNodes(children),
    fileCount,
  };
}

let cachedRoots: DirNode[] = [];
let cachedAudioPaths: string[] = [];
let cachedLessonPaths: string[] = [];
let searchIndex: SearchEntry[] = [];

function buildIndex(): void {
  const roots: DirNode[] = [];
  const audioPaths: string[] = [];
  const lessonPaths: string[] = [];

  for (const lang of CONTENT_DIRS) {
    const absLang = path.join(ROOT_DIR, lang);
    if (fs.existsSync(absLang) && fs.statSync(absLang).isDirectory()) {
      roots.push(scanDirectory(absLang, lang, audioPaths, lessonPaths));
    }
  }

  cachedRoots = roots;
  cachedAudioPaths = audioPaths;
  cachedLessonPaths = lessonPaths;

  const entries: SearchEntry[] = [];
  for (const relPath of lessonPaths) {
    const fullPath = resolveSafeFile(relPath);
    if (!fullPath) continue;
    try {
      const raw = fs.readFileSync(fullPath, 'utf-8');
      const parts = relPath.split('/');
      const lang = parts[0] as LangCode;
      const course = parts[1] ?? '';
      const level = parts[2] ?? '';
      const title = deriveTitle(path.basename(relPath), 'lesson');
      entries.push({
        path: relPath,
        title,
        lang,
        course,
        level,
        raw,
        lower: raw.toLowerCase(),
      });
    } catch {
      // Skip unreadable files
    }
  }
  searchIndex = entries;
}

function resolveObsidianAudio(embedRef: string, lessonRelPath: string): string | null {
  const cleaned = embedRef.trim().replace(/\\/g, '/');
  const candidates: string[] = [
    cleaned,
    cleaned.replace(/^English course\//i, 'eng/'),
    cleaned.replace(/^Russian course\//i, 'ru/'),
  ];

  // Try relative to the lesson directory
  const lessonDir = path.posix.dirname(lessonRelPath);
  const fileName = path.posix.basename(cleaned);
  candidates.push(path.posix.join(lessonDir, cleaned));
  candidates.push(path.posix.join(lessonDir, 'Audio', fileName));
  candidates.push(path.posix.join(path.posix.dirname(lessonDir), 'Audio', fileName));

  for (const candidate of candidates) {
    const resolved = resolveSafeFile(candidate);
    if (resolved && candidate.toLowerCase().endsWith('.wav')) {
      return path.posix.normalize(candidate);
    }
  }

  // Fallback: exact match on suffix inside cachedAudioPaths
  const normalizedTarget = cleaned.replace(/^English course\//i, '').toLowerCase();
  const suffixMatch = cachedAudioPaths.find((p) => p.toLowerCase().endsWith(normalizedTarget));
  return suffixMatch ?? null;
}

buildIndex();

const app = express();

app.get('/api/tree', (_req, res) => {
  res.json({
    roots: cachedRoots,
    totalLessons: cachedLessonPaths.length,
    totalAudio: cachedAudioPaths.length,
    audioPaths: cachedAudioPaths,
  });
});

app.get('/api/lesson', (req, res) => {
  const relPath = typeof req.query.path === 'string' ? req.query.path : '';
  if (!relPath.toLowerCase().endsWith('.md')) {
    res.status(400).json({ error: 'Only Markdown lesson files can be loaded.' });
    return;
  }

  const fullPath = resolveSafeFile(relPath);
  if (!fullPath) {
    res.status(404).json({ error: 'Lesson file not found.' });
    return;
  }

  try {
    const content = fs.readFileSync(fullPath, 'utf-8');
    const stat = fs.statSync(fullPath);
    const normalizedPath = path.posix.normalize(relPath.replace(/\\/g, '/'));
    const parts = normalizedPath.split('/');
    const lang = parts[0] as LangCode;
    const course = parts[1] ?? '';
    const level = parts[2] ?? '';
    const name = path.basename(normalizedPath);

    const resolvedAudioMap: Record<string, string | null> = {};
    const embedPattern = /!\[\[([^\]]+?\.wav)\]\]/gi;
    let match: RegExpExecArray | null;
    while ((match = embedPattern.exec(content)) !== null) {
      const ref = match[1];
      if (!(ref in resolvedAudioMap)) {
        resolvedAudioMap[ref] = resolveObsidianAudio(ref, normalizedPath);
      }
    }

    const wordCount = content
      .replace(/[#*_`|>-]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

    res.json({
      path: normalizedPath,
      title: deriveTitle(name, 'lesson'),
      name,
      lang,
      course,
      level,
      content,
      wordCount,
      size: stat.size,
      resolvedAudioMap,
    });
  } catch {
    res.status(500).json({ error: 'Failed to read lesson file.' });
  }
});

app.get('/api/audio', (req, res) => {
  const relPath = typeof req.query.path === 'string' ? req.query.path : '';
  if (!relPath.toLowerCase().endsWith('.wav')) {
    res.status(400).json({ error: 'Invalid audio file path.' });
    return;
  }
  const fullPath = resolveSafeFile(relPath);
  if (!fullPath) {
    res.status(404).json({ error: 'Audio file not found.' });
    return;
  }
  res.setHeader('Content-Type', 'audio/wav');
  res.sendFile(fullPath);
});

app.get('/api/search', (req, res) => {
  const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const langFilter = typeof req.query.lang === 'string' ? req.query.lang : '';

  if (rawQuery.length < 2) {
    res.json({ query: rawQuery, results: [] });
    return;
  }

  const q = rawQuery.toLowerCase();
  const results: Array<{
    path: string;
    title: string;
    lang: LangCode;
    course: string;
    level: string;
    snippet: string;
    matchCount: number;
  }> = [];

  for (const entry of searchIndex) {
    if (langFilter && (langFilter === 'eng' || langFilter === 'ru') && entry.lang !== langFilter) {
      continue;
    }

    const titleMatch = entry.title.toLowerCase().includes(q);
    const firstIdx = entry.lower.indexOf(q);
    if (!titleMatch && firstIdx === -1) continue;

    let matchCount = titleMatch ? 1 : 0;
    let searchPos = 0;
    while (searchPos < entry.lower.length && matchCount < 99) {
      const idx = entry.lower.indexOf(q, searchPos);
      if (idx === -1) break;
      matchCount += 1;
      searchPos = idx + q.length;
    }

    let snippet = '';
    if (firstIdx !== -1) {
      const start = Math.max(0, firstIdx - 48);
      const end = Math.min(entry.raw.length, firstIdx + q.length + 72);
      snippet = entry.raw
        .slice(start, end)
        .replace(/[#*|`]+/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (start > 0) snippet = '…' + snippet;
      if (end < entry.raw.length) snippet = snippet + '…';
    } else {
      snippet = `${entry.course} · ${entry.level}`;
    }

    results.push({
      path: entry.path,
      title: entry.title,
      lang: entry.lang,
      course: entry.course,
      level: entry.level,
      snippet,
      matchCount,
    });
  }

  results.sort((a, b) => b.matchCount - a.matchCount);
  res.json({ query: rawQuery, results: results.slice(0, 40) });
});

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(
      `HSK Course Lessons server running at http://${HOST}:${PORT} (${cachedLessonPaths.length} lessons, ${cachedAudioPaths.length} audio files)`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
