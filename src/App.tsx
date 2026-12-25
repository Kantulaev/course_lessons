import { useCallback, useEffect, useMemo, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { LessonViewer } from './components/LessonViewer';
import type {
  DirNode,
  FileNode,
  LessonResponse,
  SearchResult,
  TreeNode,
  TreeResponse,
} from './types';

const STORAGE_COMPLETED_KEY = 'hsk_reader_completed_v1';
const STORAGE_FONT_SIZE_KEY = 'hsk_reader_font_size_v1';
const STORAGE_LAST_PATH_KEY = 'hsk_reader_last_path_v1';

function flattenFiles(nodes: TreeNode[]): FileNode[] {
  const result: FileNode[] = [];
  for (const node of nodes) {
    if (node.type === 'file') result.push(node);
    else result.push(...flattenFiles(node.children));
  }
  return result;
}

function loadCompleted(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_COMPLETED_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function loadFontSize(): number {
  try {
    const raw = Number(localStorage.getItem(STORAGE_FONT_SIZE_KEY));
    if (raw >= 13 && raw <= 22) return raw;
  } catch {
    // ignore
  }
  return 15;
}

export default function App() {
  const [roots, setRoots] = useState<DirNode[]>([]);
  const [treeLoading, setTreeLoading] = useState(true);
  const [treeError, setTreeError] = useState<string | null>(null);

  const [selectedLang, setSelectedLang] = useState<'eng' | 'ru'>('eng');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [selectedPath, setSelectedPath] = useState<string | null>(null);

  const [lesson, setLesson] = useState<LessonResponse | null>(null);
  const [lessonLoading, setLessonLoading] = useState(false);
  const [lessonError, setLessonError] = useState<string | null>(null);

  const [completedPaths, setCompletedPaths] = useState<Set<string>>(loadCompleted);
  const [fontSize, setFontSize] = useState<number>(loadFontSize);
  const [mobileOpen, setMobileOpen] = useState(false);

  const allFiles = useMemo(() => flattenFiles(roots), [roots]);

  const filesByPath = useMemo(() => {
    const map = new Map<string, FileNode>();
    for (const file of allFiles) {
      map.set(file.path, file);
    }
    return map;
  }, [allFiles]);

  const viewLessons = useMemo(
    () =>
      allFiles.filter(
        (f) =>
          f.kind === 'lesson' &&
          f.lang === selectedLang &&
          (selectedCourse === 'all' || f.course === selectedCourse)
      ),
    [allFiles, selectedLang, selectedCourse]
  );

  const completedInView = useMemo(
    () => viewLessons.filter((f) => completedPaths.has(f.path)).length,
    [viewLessons, completedPaths]
  );

  const selectedFile = selectedPath ? filesByPath.get(selectedPath) ?? null : null;

  const { prevFile, nextFile } = useMemo(() => {
    if (!selectedFile) return { prevFile: null, nextFile: null };
    const idx = allFiles.findIndex((f) => f.path === selectedFile.path);
    if (idx === -1) return { prevFile: null, nextFile: null };
    const prev = idx > 0 ? allFiles[idx - 1] : null;
    const next = idx < allFiles.length - 1 ? allFiles[idx + 1] : null;
    return { prevFile: prev, nextFile: next };
  }, [allFiles, selectedFile]);

  // Fetch course tree on startup
  useEffect(() => {
    let active = true;
    fetch('/api/tree')
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load course library.');
        return (await res.json()) as TreeResponse;
      })
      .then((data) => {
        if (!active) return;
        setRoots(data.roots);
        const flat = flattenFiles(data.roots);
        const savedPath = (() => {
          try {
            return localStorage.getItem(STORAGE_LAST_PATH_KEY);
          } catch {
            return null;
          }
        })();
        const initial =
          (savedPath && flat.find((f) => f.path === savedPath)) ||
          flat.find((f) => f.path === 'eng/HSK 3.0/HSK 1/Grammar.md') ||
          flat.find((f) => f.kind === 'lesson') ||
          null;

        if (initial) {
          setSelectedLang(initial.lang);
          setSelectedPath(initial.path);
        }
      })
      .catch((err) => {
        if (!active) return;
        setTreeError(err instanceof Error ? err.message : 'Unable to load courses.');
      })
      .finally(() => {
        if (active) setTreeLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Load Markdown content whenever a lesson file is selected
  useEffect(() => {
    if (!selectedFile || selectedFile.kind !== 'lesson') {
      setLesson(null);
      setLessonError(null);
      setLessonLoading(false);
      return;
    }

    const controller = new AbortController();
    setLessonLoading(true);
    setLessonError(null);

    fetch(`/api/lesson?path=${encodeURIComponent(selectedFile.path)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(data?.error ?? 'Failed to load lesson.');
        }
        return (await res.json()) as LessonResponse;
      })
      .then((data) => {
        setLesson(data);
        try {
          localStorage.setItem(STORAGE_LAST_PATH_KEY, data.path);
        } catch {
          // ignore
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setLessonError(err instanceof Error ? err.message : 'Failed to load lesson.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLessonLoading(false);
      });

    return () => controller.abort();
  }, [selectedFile]);

  const handleSelectFile = useCallback((file: FileNode) => {
    setSelectedLang(file.lang);
    setSelectedPath(file.path);
  }, []);

  const handleSelectSearchResult = useCallback(
    (result: SearchResult) => {
      const target = filesByPath.get(result.path);
      if (target) {
        setSelectedLang(target.lang);
        setSelectedPath(target.path);
      }
    },
    [filesByPath]
  );

  const handleToggleComplete = useCallback(() => {
    if (!selectedPath) return;
    setCompletedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(selectedPath)) next.delete(selectedPath);
      else next.add(selectedPath);
      try {
        localStorage.setItem(STORAGE_COMPLETED_KEY, JSON.stringify([...next]));
      } catch {
        // ignore
      }
      return next;
    });
  }, [selectedPath]);

  const handleChangeFontSize = useCallback((next: number) => {
    setFontSize(next);
    try {
      localStorage.setItem(STORAGE_FONT_SIZE_KEY, String(next));
    } catch {
      // ignore
    }
  }, []);

  if (treeLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#FAF8F5] text-[#676056] text-sm">
        Loading HSK course library…
      </div>
    );
  }

  if (treeError) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#FAF8F5] px-6 text-center">
        <div>
          <h1 className="text-lg font-semibold text-[#1F1D1A]">Unable to open courses</h1>
          <p className="text-sm text-[#676056] mt-1">{treeError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#FAF8F5]">
      <Sidebar
        roots={roots}
        selectedLang={selectedLang}
        onSelectLang={setSelectedLang}
        selectedCourse={selectedCourse}
        onSelectCourse={setSelectedCourse}
        selectedPath={selectedPath}
        onSelectFile={handleSelectFile}
        onSelectSearchResult={handleSelectSearchResult}
        completedPaths={completedPaths}
        totalLessonsInView={viewLessons.length}
        completedInView={completedInView}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <LessonViewer
        selectedFile={selectedFile}
        lesson={lesson}
        loading={lessonLoading}
        error={lessonError}
        fontSize={fontSize}
        onChangeFontSize={handleChangeFontSize}
        isCompleted={selectedPath ? completedPaths.has(selectedPath) : false}
        onToggleComplete={handleToggleComplete}
        prevFile={prevFile}
        nextFile={nextFile}
        onNavigate={handleSelectFile}
        onOpenSidebar={() => setMobileOpen(true)}
      />
    </div>
  );
}
