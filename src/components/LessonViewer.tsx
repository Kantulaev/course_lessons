import { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Headphones,
  List,
  Menu,
  Minus,
  Plus,
} from 'lucide-react';
import type { FileNode, LessonResponse } from '../types';
import {
  extractHeadings,
  formatBytes,
  preprocessObsidianEmbeds,
  slugifyHeading,
} from '../lib/markdown';
import { isHomeworkMarkdown, parseHomeworkMarkdown } from '../lib/homework';
import { HomeworkViewer } from './HomeworkViewer';

interface LessonViewerProps {
  selectedFile: FileNode | null;
  lesson: LessonResponse | null;
  loading: boolean;
  error: string | null;
  fontSize: number;
  onChangeFontSize: (next: number) => void;
  isCompleted: boolean;
  onToggleComplete: () => void;
  prevFile: FileNode | null;
  nextFile: FileNode | null;
  onNavigate: (file: FileNode) => void;
  onOpenSidebar: () => void;
}

export function LessonViewer({
  selectedFile,
  lesson,
  loading,
  error,
  fontSize,
  onChangeFontSize,
  isCompleted,
  onToggleComplete,
  prevFile,
  nextFile,
  onNavigate,
  onOpenSidebar,
}: LessonViewerProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'quiz' | 'markdown'>('quiz');

  useEffect(() => {
    setViewMode('quiz');
  }, [lesson?.path]);

  const quizSections = useMemo(() => {
    if (!lesson || !isHomeworkMarkdown(lesson.name)) return [];
    return parseHomeworkMarkdown(lesson.content);
  }, [lesson]);

  const isQuizAvailable = quizSections.length > 0;
  const showQuiz = isQuizAvailable && viewMode === 'quiz';

  const headings = useMemo(
    () => (lesson ? extractHeadings(lesson.content) : []),
    [lesson]
  );

  const processedMarkdown = useMemo(
    () => (lesson ? preprocessObsidianEmbeds(lesson.content) : ''),
    [lesson]
  );

  const headingCounter = useRef<Map<string, number>>(new Map());
  headingCounter.current.clear();

  const getHeadingId = (children: React.ReactNode): string => {
    const extractText = (node: React.ReactNode): string => {
      if (typeof node === 'string' || typeof node === 'number') return String(node);
      if (Array.isArray(node)) return node.map(extractText).join('');
      if (node && typeof node === 'object' && 'props' in node) {
        const props = (node as { props?: { children?: React.ReactNode } }).props;
        return extractText(props?.children);
      }
      return '';
    };
    const raw = extractText(children);
    const base = slugifyHeading(raw);
    const count = headingCounter.current.get(base) ?? 0;
    headingCounter.current.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  const breadcrumbs = selectedFile
    ? selectedFile.path.split('/').slice(0, -1)
    : [];

  return (
    <main className="flex-1 flex flex-col min-w-0 h-full bg-[#FAF8F5]">
      {/* Sticky top reader toolbar */}
      <header className="h-14 px-4 lg:px-6 border-b border-[#E4DDD2] bg-[#FAF8F5]/95 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0 z-10">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="lg:hidden p-1.5 -ml-1.5 rounded-md text-[#4E473E] hover:bg-[#EFEAE1]"
            aria-label="Open course navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            {selectedFile ? (
              <>
                <p className="text-[11px] text-[#7A7165] truncate">
                  {breadcrumbs.join(' / ')}
                </p>
                <h2 className="text-[14px] font-semibold text-[#1F1D1A] truncate leading-tight">
                  {selectedFile.title}
                </h2>
              </>
            ) : (
              <h2 className="text-[14px] font-semibold text-[#1F1D1A]">
                Select a lesson
              </h2>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {selectedFile?.kind === 'lesson' && (
            <>
              {isQuizAvailable && (
                <div className="flex items-center bg-[#EAE3D8] p-0.5 rounded-md">
                  <button
                    type="button"
                    onClick={() => setViewMode('quiz')}
                    className={`px-2 py-1 text-[11.5px] font-medium rounded transition-colors ${
                      viewMode === 'quiz'
                        ? 'bg-white text-[#1F1D1A] shadow-xs'
                        : 'text-[#676056] hover:text-[#1F1D1A]'
                    }`}
                  >
                    {lesson?.path.startsWith('eng/') ? 'Quiz' : 'Тест'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('markdown')}
                    className={`px-2 py-1 text-[11.5px] font-medium rounded transition-colors ${
                      viewMode === 'markdown'
                        ? 'bg-white text-[#1F1D1A] shadow-xs'
                        : 'text-[#676056] hover:text-[#1F1D1A]'
                    }`}
                  >
                    {lesson?.path.startsWith('eng/') ? 'Text' : 'Текст'}
                  </button>
                </div>
              )}

              {/* Font size stepper */}
              <div className="hidden sm:flex items-center border border-[#DDD5C9] bg-white rounded-md overflow-hidden">
                <button
                  type="button"
                  onClick={() => onChangeFontSize(Math.max(13, fontSize - 1))}
                  className="px-2 py-1 text-[#5C554B] hover:bg-[#F2EEE7]"
                  aria-label="Decrease font size"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-[11.5px] font-medium text-[#4E473E] tabular-nums border-x border-[#E8E2D8]">
                  {fontSize}px
                </span>
                <button
                  type="button"
                  onClick={() => onChangeFontSize(Math.min(22, fontSize + 1))}
                  className="px-2 py-1 text-[#5C554B] hover:bg-[#F2EEE7]"
                  aria-label="Increase font size"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Mark completed toggle */}
              <button
                type="button"
                onClick={onToggleComplete}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-medium border transition-colors ${
                  isCompleted
                    ? 'bg-[#EEF5F0] border-[#BCD6C5] text-[#2F6A49]'
                    : 'bg-white border-[#DDD5C9] text-[#4E473E] hover:border-[#C7BCAE]'
                }`}
              >
                {isCompleted ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Circle className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">
                  {isCompleted ? 'Completed' : 'Mark read'}
                </span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main scroll area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto subtle-scroll"
      >
        {!selectedFile ? (
          <div className="max-w-xl mx-auto px-6 py-20 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#B53A2A]/10 text-[#B53A2A] font-serif font-bold text-2xl flex items-center justify-center mx-auto mb-4">
              书
            </div>
            <h3 className="text-xl font-serif font-semibold text-[#1F1D1A]">
              Choose a lesson to begin
            </h3>
            <p className="text-[14px] text-[#676056] mt-2 leading-relaxed">
              Browse HSK 3.0 and New HSK Course lessons in English and Russian, search
              vocabulary or grammar notes, and play included audio recordings.
            </p>
          </div>
        ) : selectedFile.kind === 'audio' ? (
          <div className="max-w-2xl mx-auto px-6 py-12">
            <div className="bg-white border border-[#E4DDD2] rounded-xl p-6 sm:p-8 shadow-xs">
              <div className="flex items-start gap-4 mb-6">
                <div className="w-12 h-12 rounded-lg bg-[#F7ECE9] text-[#B53A2A] flex items-center justify-center shrink-0">
                  <Headphones className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-[#8A8174] uppercase tracking-wide">
                    Audio Recording
                  </p>
                  <h1 className="text-2xl font-serif font-semibold text-[#1F1D1A] mt-0.5">
                    {selectedFile.name}
                  </h1>
                  <p className="text-[13px] text-[#676056] mt-1">
                    {selectedFile.path} · {formatBytes(selectedFile.size)}
                  </p>
                </div>
              </div>

              <audio
                key={selectedFile.path}
                controls
                preload="metadata"
                className="w-full"
                src={`/api/audio?path=${encodeURIComponent(selectedFile.path)}`}
              />
            </div>

            <div className="mt-8 flex items-center justify-between gap-4">
              {prevFile ? (
                <button
                  type="button"
                  onClick={() => onNavigate(prevFile)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E4DDD2] bg-white hover:border-[#CFC5B6] text-[13px] text-[#3A342C]"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="truncate max-w-[180px]">{prevFile.title}</span>
                </button>
              ) : (
                <div />
              )}
              {nextFile && (
                <button
                  type="button"
                  onClick={() => onNavigate(nextFile)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E4DDD2] bg-white hover:border-[#CFC5B6] text-[13px] text-[#3A342C]"
                >
                  <span className="truncate max-w-[180px]">{nextFile.title}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ) : loading ? (
          <div className="max-w-3xl mx-auto px-6 py-12 space-y-4">
            <div className="h-8 w-2/3 bg-[#EDE7DD] rounded animate-pulse" />
            <div className="h-4 w-full bg-[#EDE7DD] rounded animate-pulse" />
            <div className="h-4 w-5/6 bg-[#EDE7DD] rounded animate-pulse" />
            <div className="h-4 w-4/5 bg-[#EDE7DD] rounded animate-pulse" />
            <div className="h-28 w-full bg-[#EDE7DD] rounded animate-pulse mt-6" />
          </div>
        ) : error ? (
          <div className="max-w-xl mx-auto px-6 py-16 text-center">
            <AlertCircle className="w-8 h-8 text-[#B53A2A] mx-auto mb-3" />
            <h3 className="text-base font-semibold text-[#1F1D1A]">
              Unable to load lesson
            </h3>
            <p className="text-[13.5px] text-[#676056] mt-1">{error}</p>
          </div>
        ) : lesson ? (
          <div className="max-w-[1220px] mx-auto px-5 sm:px-8 lg:px-10 py-8 flex items-start gap-10">
            {/* Article column */}
            <article className="flex-1 min-w-0 max-w-[780px]">
              {/* Document title header */}
              <div className="mb-7 pb-5 border-b border-[#E4DDD2]">
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#7A7165] mb-2">
                  <span className="font-medium text-[#B53A2A]">
                    {lesson.course}
                  </span>
                  <span>·</span>
                  <span>{lesson.level}</span>
                  <span>·</span>
                  <span>{formatBytes(lesson.size)}</span>
                  <span>·</span>
                  <span>{lesson.wordCount.toLocaleString()} words</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#1F1D1A] leading-tight">
                  {lesson.title}
                </h1>
              </div>

              {/* Quiz mode or rendered Markdown */}
              {showQuiz ? (
                <HomeworkViewer
                  lessonPath={lesson.path}
                  sections={quizSections}
                  fontSize={fontSize}
                />
              ) : (
                <div
                  className="lesson-prose"
                  style={{ fontSize: `${fontSize}px` }}
                >
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      h1: ({ children }) => {
                        const id = getHeadingId(children);
                        return <h1 id={id}>{children}</h1>;
                      },
                      h2: ({ children }) => {
                        const id = getHeadingId(children);
                        return <h2 id={id}>{children}</h2>;
                      },
                      h3: ({ children }) => {
                        const id = getHeadingId(children);
                        return <h3 id={id}>{children}</h3>;
                      },
                      a: ({ href, children }) => {
                        if (href && href.startsWith('#obsidian-audio:')) {
                          const rawRef = decodeURIComponent(
                            href.slice('#obsidian-audio:'.length)
                          );
                          const resolved = lesson.resolvedAudioMap[rawRef] ?? null;

                          if (resolved) {
                            return (
                              <span className="block my-4 p-4 rounded-lg bg-white border border-[#E4DDD2] shadow-xs">
                                <span className="flex items-center gap-2 text-[12.5px] font-medium text-[#3A342C] mb-2">
                                  <Headphones className="w-4 h-4 text-[#B53A2A]" />
                                  <span>{resolved.split('/').pop()}</span>
                                </span>
                                <audio
                                  controls
                                  preload="metadata"
                                  className="w-full"
                                  src={`/api/audio?path=${encodeURIComponent(resolved)}`}
                                />
                              </span>
                            );
                          }

                          return (
                            <span className="block my-4 px-4 py-3 rounded-lg bg-[#F5F1EA] border border-[#E4DDD2] text-[13px] text-[#676056]">
                              <span className="inline-flex items-center gap-2 font-medium text-[#4E473E]">
                                <Headphones className="w-4 h-4 text-[#8A8174]" />
                                Audio file not included in repository: {rawRef}
                              </span>
                            </span>
                          );
                        }

                        return (
                          <a href={href} target="_blank" rel="noreferrer">
                            {children}
                          </a>
                        );
                      },
                    }}
                  >
                    {processedMarkdown}
                  </ReactMarkdown>
                </div>
              )}

              {/* Bottom lesson navigation */}
              <nav className="mt-14 pt-6 border-t border-[#E4DDD2] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                {prevFile ? (
                  <button
                    type="button"
                    onClick={() => onNavigate(prevFile)}
                    className="flex items-center gap-3 px-4 py-3 rounded-lg bg-white border border-[#E4DDD2] hover:border-[#C7BCAE] text-left transition-colors sm:max-w-[48%]"
                  >
                    <ChevronLeft className="w-4 h-4 text-[#7A7165] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#8A8174]">Previous</p>
                      <p className="text-[13.5px] font-medium text-[#1F1D1A] truncate">
                        {prevFile.title}
                      </p>
                    </div>
                  </button>
                ) : (
                  <div />
                )}

                {nextFile && (
                  <button
                    type="button"
                    onClick={() => onNavigate(nextFile)}
                    className="flex items-center justify-end gap-3 px-4 py-3 rounded-lg bg-white border border-[#E4DDD2] hover:border-[#C7BCAE] text-right transition-colors sm:max-w-[48%] ml-auto"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#8A8174]">Next</p>
                      <p className="text-[13.5px] font-medium text-[#1F1D1A] truncate">
                        {nextFile.title}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#7A7165] shrink-0" />
                  </button>
                )}
              </nav>
            </article>

            {/* Right Table of Contents rail (wide screens only) */}
            {!showQuiz && headings.length >= 3 && (
              <aside className="hidden xl:block w-[240px] shrink-0 sticky top-6 max-h-[calc(100vh-6rem)] overflow-y-auto subtle-scroll">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#7A7165] mb-2.5 px-2">
                  <List className="w-3.5 h-3.5" />
                  On this page
                </div>
                <ul className="space-y-0.5 border-l border-[#E4DDD2] pl-2.5">
                  {headings.slice(0, 60).map((heading) => (
                    <li key={heading.id}>
                      <a
                        href={`#${heading.id}`}
                        className={`block py-1 text-[12px] leading-snug rounded px-1.5 transition-colors hover:text-[#B53A2A] hover:bg-[#F5F1EA] truncate ${
                          heading.level === 1
                            ? 'font-semibold text-[#3A342C]'
                            : heading.level === 2
                              ? 'pl-2.5 text-[#5C554B]'
                              : 'pl-4 text-[#7A7165]'
                        }`}
                      >
                        {heading.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </aside>
            )}
          </div>
        ) : null}
      </div>
    </main>
  );
}
