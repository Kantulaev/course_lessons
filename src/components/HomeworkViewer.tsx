import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { QuizSection } from '../lib/homework';

interface HomeworkViewerProps {
  lessonPath: string;
  sections: QuizSection[];
  fontSize: number;
}

type AnswerMap = Record<string, Record<string, 'A' | 'B' | 'C' | 'D'>>;

function storageKey(path: string): string {
  return `hsk_hw_answers_v1:${path}`;
}

function loadAnswers(path: string): AnswerMap {
  try {
    const raw = localStorage.getItem(storageKey(path));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AnswerMap) : {};
  } catch {
    return {};
  }
}

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#1F1D1A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function HomeworkViewer({
  lessonPath,
  sections,
  fontSize,
}: HomeworkViewerProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [answersBySection, setAnswersBySection] = useState<AnswerMap>(() =>
    loadAnswers(lessonPath)
  );

  useEffect(() => {
    setActiveIdx(0);
    setAnswersBySection(loadAnswers(lessonPath));
  }, [lessonPath]);

  const activeSection = sections[activeIdx] ?? sections[0];
  const sectionAnswers = answersBySection[activeSection?.id ?? ''] ?? {};

  const sectionStats = useMemo(() => {
    return sections.map((section) => {
      const saved = answersBySection[section.id] ?? {};
      let answered = 0;
      let correct = 0;
      for (const q of section.questions) {
        const picked = saved[q.id];
        if (picked) {
          answered += 1;
          if (picked === q.answer) correct += 1;
        }
      }
      return { answered, correct, total: section.questions.length };
    });
  }, [sections, answersBySection]);

  const currentStats = sectionStats[activeIdx] ?? { answered: 0, correct: 0, total: 0 };

  const totalStats = useMemo(() => {
    return sectionStats.reduce(
      (acc, st) => ({
        answered: acc.answered + st.answered,
        correct: acc.correct + st.correct,
        total: acc.total + st.total,
      }),
      { answered: 0, correct: 0, total: 0 }
    );
  }, [sectionStats]);

  const handleSelectOption = (questionId: string, optionKey: 'A' | 'B' | 'C' | 'D') => {
    if (!activeSection) return;
    setAnswersBySection((prev) => {
      const next: AnswerMap = {
        ...prev,
        [activeSection.id]: {
          ...(prev[activeSection.id] ?? {}),
          [questionId]: optionKey,
        },
      };
      try {
        localStorage.setItem(storageKey(lessonPath), JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleResetSection = () => {
    if (!activeSection) return;
    setAnswersBySection((prev) => {
      const next = { ...prev };
      delete next[activeSection.id];
      try {
        localStorage.setItem(storageKey(lessonPath), JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  if (!activeSection) return null;

  const isEn = lessonPath.startsWith('eng/');
  const ui = isEn
    ? {
        chooseLesson: `Select a lesson (${sections.length})`,
        totalCorrect: 'Total correct:',
        lessonFallback: (i: number) => `Lesson ${i + 1}`,
        correctShort: 'correct',
        answered: (a: number, t: number) => `Answered: ${a} of ${t} · Correct: `,
        resetLesson: 'Reset lesson',
        right: 'Correct!',
        wrong: (ans: string) => `Correct answer: ${ans}.`,
        prev: 'Previous lesson',
        next: 'Next lesson',
      }
    : {
        chooseLesson: `Выберите урок (${sections.length})`,
        totalCorrect: 'Всего верно:',
        lessonFallback: (i: number) => `Урок ${i + 1}`,
        correctShort: 'верно',
        answered: (a: number, t: number) => `Отвечено: ${a} из ${t} · Верно: `,
        resetLesson: 'Сбросить урок',
        right: 'Верно!',
        wrong: (ans: string) => `Правильный ответ: ${ans}.`,
        prev: 'Предыдущий урок',
        next: 'Следующий урок',
      };

  const progressPct =
    currentStats.total > 0
      ? Math.round((currentStats.answered / currentStats.total) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Compact lesson selector grid */}
      <div className="bg-white border border-[#E4DDD2] rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-[12px] font-semibold uppercase tracking-wider text-[#7A7165]">
            {ui.chooseLesson}
          </span>
          <span className="text-[12px] text-[#5C554B] tabular-nums">
            {ui.totalCorrect} <strong className="text-[#2F6A49]">{totalStats.correct}</strong> / {totalStats.total}
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
          {sections.map((section, idx) => {
            const st = sectionStats[idx];
            const isActive = idx === activeIdx;
            const isComplete = st.answered === st.total && st.total > 0;
            const shortLabel = section.title.split(/\s+[—-]\s+/)[0] || ui.lessonFallback(idx);
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`px-2.5 py-1.5 rounded-md border text-left transition-colors ${
                  isActive
                    ? 'bg-[#F7ECE9] border-[#D9ABA2] text-[#8F281B]'
                    : isComplete
                      ? 'bg-[#EEF5F0] border-[#BCD6C5] text-[#2F6A49] hover:bg-[#E4EFE7]'
                      : 'bg-[#FAF8F5] border-[#E4DDD2] text-[#4E473E] hover:bg-[#F2EEE7]'
                }`}
              >
                <div className="text-[12px] font-medium truncate leading-tight">
                  {shortLabel}
                </div>
                <div className="text-[10.5px] opacity-75 tabular-nums mt-0.5">
                  {st.correct}/{st.total} {ui.correctShort}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active section header & progress */}
      <div className="bg-white border border-[#E4DDD2] rounded-xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-serif font-bold text-[#1F1D1A]">
              {activeSection.title}
            </h2>
            <p className="text-[12.5px] text-[#676056] mt-0.5 tabular-nums">
              {ui.answered(currentStats.answered, currentStats.total)}
              <span className="font-semibold text-[#2F6A49]">
                {currentStats.correct}
              </span>
            </p>
          </div>
          {currentStats.answered > 0 && (
            <button
              type="button"
              onClick={handleResetSection}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#DDD5C9] bg-[#FAF8F5] hover:bg-[#F2EEE7] text-[12px] font-medium text-[#4E473E]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {ui.resetLesson}
            </button>
          )}
        </div>
        <div className="mt-3 h-1.5 bg-[#EFEAE1] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#B53A2A] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Questions */}
      <div className="space-y-4">
        {activeSection.questions.map((q) => {
          const picked = sectionAnswers[q.id];
          const isAnswered = Boolean(picked);
          const isRight = picked === q.answer;

          return (
            <section
              key={q.id}
              className="bg-white border border-[#E4DDD2] rounded-xl p-4 sm:p-5"
              style={{ fontSize: `${fontSize}px` }}
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <h3 className="font-medium text-[#1F1D1A] leading-snug">
                  <span className="text-[#B53A2A] font-semibold tabular-nums mr-1.5">
                    {q.number}.
                  </span>
                  {q.prompt}
                </h3>
                <span className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded bg-[#F5F1EA] text-[#676056] border border-[#E4DDD2]">
                  {q.category}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt) => {
                  const isSelected = picked === opt.key;
                  const isCorrectOpt = opt.key === q.answer;

                  let stateClass =
                    'bg-[#FAF8F5] border-[#E4DDD2] text-[#2F2A24] hover:border-[#C7BCAE] hover:bg-[#F2EEE7]';
                  if (isAnswered) {
                    if (isCorrectOpt) {
                      stateClass =
                        'bg-[#EEF5F0] border-[#84B596] text-[#1F4A32] font-medium';
                    } else if (isSelected && !isCorrectOpt) {
                      stateClass =
                        'bg-[#FBF0EE] border-[#D98F84] text-[#8F281B]';
                    } else {
                      stateClass =
                        'bg-[#FAF8F5] border-[#ECE6DC] text-[#7A7165] opacity-80';
                    }
                  }

                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleSelectOption(q.id, opt.key)}
                      className={`flex items-start gap-2.5 text-left px-3 py-2.5 rounded-lg border transition-colors ${stateClass}`}
                    >
                      <span className="font-semibold text-[0.9em] tabular-nums shrink-0 mt-0.5">
                        {opt.key})
                      </span>
                      <span className="flex-1 leading-snug">{opt.text}</span>
                      {isAnswered && isCorrectOpt && (
                        <CheckCircle2 className="w-4 h-4 text-[#2F6A49] shrink-0 mt-0.5" />
                      )}
                      {isAnswered && isSelected && !isCorrectOpt && (
                        <XCircle className="w-4 h-4 text-[#B53A2A] shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div
                  className={`mt-3 px-3.5 py-2.5 rounded-lg border text-[0.9em] leading-relaxed ${
                    isRight
                      ? 'bg-[#F4F9F5] border-[#C6DEC9] text-[#255238]'
                      : 'bg-[#FDF6F4] border-[#ECCAC4] text-[#6B261C]'
                  }`}
                >
                  <span className="font-semibold mr-1">
                    {isRight ? ui.right : ui.wrong(q.answer)}
                  </span>
                  {renderInlineBold(q.explanation)}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Prev / Next lesson switcher inside homework */}
      <div className="flex items-center justify-between gap-3 pt-2">
        {activeIdx > 0 ? (
          <button
            type="button"
            onClick={() => setActiveIdx(activeIdx - 1)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-[#E4DDD2] hover:border-[#C7BCAE] text-[13px] font-medium text-[#3A342C]"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{ui.prev}</span>
          </button>
        ) : (
          <div />
        )}
        {activeIdx < sections.length - 1 && (
          <button
            type="button"
            onClick={() => setActiveIdx(activeIdx + 1)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#B53A2A] hover:bg-[#9D3022] text-[13px] font-medium text-white"
          >
            <span>{ui.next}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
