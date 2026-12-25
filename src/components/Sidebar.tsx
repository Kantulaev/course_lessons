import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Folder,
  FolderOpen,
  Headphones,
  Search,
  X,
} from 'lucide-react';
import type { DirNode, FileNode, SearchResult, TreeNode } from '../types';

interface SidebarProps {
  roots: DirNode[];
  selectedLang: 'eng' | 'ru';
  onSelectLang: (lang: 'eng' | 'ru') => void;
  selectedCourse: string;
  onSelectCourse: (course: string) => void;
  selectedPath: string | null;
  onSelectFile: (file: FileNode) => void;
  onSelectSearchResult: (result: SearchResult) => void;
  completedPaths: Set<string>;
  totalLessonsInView: number;
  completedInView: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  roots,
  selectedLang,
  onSelectLang,
  selectedCourse,
  onSelectCourse,
  selectedPath,
  onSelectFile,
  onSelectSearchResult,
  completedPaths,
  totalLessonsInView,
  completedInView,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(
    () =>
      new Set([
        'eng/HSK 3.0',
        'eng/HSK 3.0/HSK 1',
        'eng/HSK 3.0/HSK 3',
        'ru/HSK 3.0',
        'ru/HSK 3.0/HSK 1',
      ])
  );
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Auto-expand ancestor directories of the currently selected file
  useEffect(() => {
    if (!selectedPath) return;
    const parts = selectedPath.split('/');
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      let acc = parts[0];
      next.add(acc);
      for (let i = 1; i < parts.length - 1; i++) {
        acc = `${acc}/${parts[i]}`;
        next.add(acc);
      }
      return next;
    });
  }, [selectedPath]);

  // Keyboard shortcut: "/" focuses search
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // Debounced full-text search
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&lang=${selectedLang}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as { results: SearchResult[] };
          setSearchResults(data.results);
        }
      } catch {
        // Ignore aborted requests
      } finally {
        setSearching(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, selectedLang]);

  const toggleDir = (dirPath: string) => {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirPath)) next.delete(dirPath);
      else next.add(dirPath);
      return next;
    });
  };

  const activeRoot = roots.find((r) => r.name === selectedLang);
  const courseDirs = (activeRoot?.children ?? []).filter(
    (c): c is DirNode => c.type === 'dir'
  );
  const visibleNodes: TreeNode[] =
    selectedCourse === 'all'
      ? courseDirs
      : courseDirs.filter((d) => d.name === selectedCourse);

  const renderNode = (node: TreeNode, depth: number) => {
    if (node.type === 'dir') {
      const isOpen = expandedDirs.has(node.path);
      return (
        <div key={node.path}>
          <button
            type="button"
            onClick={() => toggleDir(node.path)}
            style={{ paddingLeft: `${depth * 14 + 10}px` }}
            className="w-full flex items-center gap-1.5 pr-3 py-1.5 text-left text-[13px] font-medium text-[#3A342C] hover:bg-[#EFEAE1] rounded-md transition-colors"
          >
            {isOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#8A8174] shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#8A8174] shrink-0" />
            )}
            {isOpen ? (
              <FolderOpen className="w-3.5 h-3.5 text-[#B53A2A] shrink-0" />
            ) : (
              <Folder className="w-3.5 h-3.5 text-[#9C9284] shrink-0" />
            )}
            <span className="truncate flex-1">{node.name}</span>
            <span className="text-[11px] font-normal text-[#968D80] tabular-nums">
              {node.fileCount}
            </span>
          </button>
          {isOpen && (
            <div className="mt-0.5 space-y-0.5">
              {node.children.map((child) => renderNode(child, depth + 1))}
            </div>
          )}
        </div>
      );
    }

    const isSelected = selectedPath === node.path;
    const isCompleted = completedPaths.has(node.path);
    const isGrammar =
      node.name.toLowerCase().includes('grammar') ||
      node.name.toLowerCase().includes('грамматика');
    const isHomework =
      node.name.toLowerCase().includes('домашнее задание') ||
      node.name.toLowerCase().includes('homework');

    return (
      <button
        key={node.path}
        type="button"
        onClick={() => {
          onSelectFile(node);
          onCloseMobile();
        }}
        style={{ paddingLeft: `${depth * 14 + 18}px` }}
        className={`w-full flex items-center gap-2 pr-3 py-1.5 text-left text-[13px] rounded-md transition-colors ${
          isSelected
            ? 'bg-[#F7ECE9] text-[#8F281B] font-medium'
            : 'text-[#4E473E] hover:bg-[#EFEAE1]'
        }`}
      >
        {node.kind === 'audio' ? (
          <Headphones
            className={`w-3.5 h-3.5 shrink-0 ${
              isSelected ? 'text-[#B53A2A]' : 'text-[#8C6D46]'
            }`}
          />
        ) : isGrammar ? (
          <BookOpen
            className={`w-3.5 h-3.5 shrink-0 ${
              isSelected ? 'text-[#B53A2A]' : 'text-[#B53A2A]/75'
            }`}
          />
        ) : isHomework ? (
          <ClipboardCheck
            className={`w-3.5 h-3.5 shrink-0 ${
              isSelected ? 'text-[#B53A2A]' : 'text-[#2F6A49]'
            }`}
          />
        ) : (
          <FileText
            className={`w-3.5 h-3.5 shrink-0 ${
              isSelected ? 'text-[#B53A2A]' : 'text-[#9C9284]'
            }`}
          />
        )}
        <span className="truncate flex-1">{node.title}</span>
        {isCompleted && (
          <Check
            className="w-3.5 h-3.5 text-[#3B7A57] shrink-0"
            aria-label="Completed"
          />
        )}
      </button>
    );
  };

  const progressPct =
    totalLessonsInView > 0
      ? Math.round((completedInView / totalLessonsInView) * 100)
      : 0;

  const sidebarContent = (
    <aside className="h-full w-[300px] bg-[#F5F1EA] border-r border-[#E4DDD2] flex flex-col shrink-0">
      {/* Brand header */}
      <div className="px-4 pt-4 pb-3 border-b border-[#E4DDD2]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded bg-[#B53A2A] text-white font-serif font-bold text-sm flex items-center justify-center shrink-0">
              汉
            </span>
            <div className="min-w-0">
              <h1 className="text-[14px] font-semibold text-[#1F1D1A] leading-tight truncate">
                HSK Course Lessons
              </h1>
              <p className="text-[11px] text-[#7A7165] leading-tight">
                {completedInView} of {totalLessonsInView} read ({progressPct}%)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-md text-[#676056] hover:bg-[#E7E0D5]"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Language toggle */}
        <div className="grid grid-cols-2 bg-[#EAE3D8] p-0.5 rounded-lg mb-2.5">
          <button
            type="button"
            onClick={() => onSelectLang('eng')}
            className={`py-1.5 text-[12px] font-medium rounded-md transition-colors ${
              selectedLang === 'eng'
                ? 'bg-white text-[#1F1D1A] shadow-xs'
                : 'text-[#676056] hover:text-[#1F1D1A]'
            }`}
          >
            English (eng)
          </button>
          <button
            type="button"
            onClick={() => onSelectLang('ru')}
            className={`py-1.5 text-[12px] font-medium rounded-md transition-colors ${
              selectedLang === 'ru'
                ? 'bg-white text-[#1F1D1A] shadow-xs'
                : 'text-[#676056] hover:text-[#1F1D1A]'
            }`}
          >
            Русский (ru)
          </button>
        </div>

        {/* Course filter */}
        <div className="flex items-center gap-1 mb-2.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'HSK 3.0', label: 'HSK 3.0' },
            { id: 'New HSK Course', label: 'New HSK' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectCourse(item.id)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                selectedCourse === item.id
                  ? 'bg-[#1F1D1A] text-white'
                  : 'text-[#5C554B] hover:bg-[#E7E0D5]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#8A8174] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search hanzi, pinyin, notes…  (/)"
            className="w-full pl-8 pr-7 py-1.5 text-[12.5px] bg-white border border-[#DCD4C8] rounded-md text-[#1F1D1A] placeholder:text-[#968D80] focus:outline-none focus:border-[#B53A2A]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8A8174] hover:text-[#1F1D1A]"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Subtle progress bar */}
        <div className="mt-2.5 h-1 bg-[#E2DAD0] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#B53A2A] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Scrollable tree or search results */}
      <div className="flex-1 overflow-y-auto subtle-scroll p-2.5 space-y-1">
        {query.trim().length >= 2 ? (
          <div>
            <div className="px-2 py-1 text-[11px] font-medium text-[#7A7165] flex items-center justify-between">
              <span>{searching ? 'Searching…' : `${searchResults.length} matches`}</span>
              <span className="uppercase">{selectedLang}</span>
            </div>
            {!searching && searchResults.length === 0 ? (
              <p className="px-2 py-6 text-center text-[12.5px] text-[#8A8174]">
                No lessons matched “{query.trim()}”.
              </p>
            ) : (
              <div className="space-y-1 mt-1">
                {searchResults.map((result) => (
                  <button
                    key={result.path}
                    type="button"
                    onClick={() => {
                      onSelectSearchResult(result);
                      onCloseMobile();
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-md border transition-colors ${
                      selectedPath === result.path
                        ? 'bg-[#F7ECE9] border-[#E7C6BF]'
                        : 'bg-white border-[#E7E0D5] hover:border-[#CFC5B6]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-[#1F1D1A] truncate">
                        {result.title}
                      </span>
                      <span className="text-[10.5px] text-[#968D80] tabular-nums shrink-0">
                        {result.matchCount}×
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8A8174] truncate mt-0.5">
                      {result.course} · {result.level}
                    </p>
                    <p className="text-[11.5px] text-[#5C554B] line-clamp-2 mt-1 leading-snug">
                      {result.snippet}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          visibleNodes.map((node) => renderNode(node, 0))
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block h-full">{sidebarContent}</div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1F1D1A]/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full shadow-xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
