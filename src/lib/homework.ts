export interface QuizQuestion {
  id: string;
  number: number;
  category: string;
  prompt: string;
  options: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }>;
  answer: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

export interface QuizSection {
  id: string;
  title: string;
  questions: QuizQuestion[];
}

export function isHomeworkMarkdown(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return lower.includes('домашнее задание') || lower.includes('homework');
}

export function parseHomeworkMarkdown(markdown: string): QuizSection[] {
  const normalized = markdown.replace(/\r\n/g, '\n');
  const sectionBlocks = normalized.split(/^##\s+/m).slice(1);
  const sections: QuizSection[] = [];

  for (let sIdx = 0; sIdx < sectionBlocks.length; sIdx++) {
    const block = sectionBlocks[sIdx];
    const lines = block.split('\n');
    const title = lines[0]?.trim() ?? `Урок ${sIdx + 1}`;
    const body = lines.slice(1).join('\n');

    const questionBlocks = body.split(/^###\s+/m).slice(1);
    const questions: QuizQuestion[] = [];

    for (let qIdx = 0; qIdx < questionBlocks.length; qIdx++) {
      const qBlock = questionBlocks[qIdx].trim();
      const qLines = qBlock.split('\n').map((l) => l.trim()).filter(Boolean);
      if (qLines.length === 0) continue;

      const headerMatch = /^(\d+)\.\s*(?:\[([^\]]+)\]\s*)?(.+)$/.exec(qLines[0]);
      if (!headerMatch) continue;

      const number = Number(headerMatch[1]);
      const category = (headerMatch[2] ?? 'Тест').trim();
      const prompt = headerMatch[3].trim();

      const options: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }> = [];
      let answer: 'A' | 'B' | 'C' | 'D' | null = null;
      let explanation = '';

      for (const line of qLines.slice(1)) {
        const optMatch = /^-\s+([A-D])\)\s+(.+)$/.exec(line);
        if (optMatch) {
          options.push({
            key: optMatch[1] as 'A' | 'B' | 'C' | 'D',
            text: optMatch[2].trim(),
          });
          continue;
        }

        const ansMatch = /^>\s*\*\*(?:Ответ|Answer):\*\*\s*([A-D])\s*[—–-]\s*(.+)$/.exec(line);
        if (ansMatch) {
          answer = ansMatch[1] as 'A' | 'B' | 'C' | 'D';
          explanation = ansMatch[2].trim();
        }
      }

      if (options.length >= 2 && answer) {
        questions.push({
          id: `s${sIdx}-q${qIdx}`,
          number,
          category,
          prompt,
          options,
          answer,
          explanation,
        });
      }
    }

    if (questions.length > 0) {
      sections.push({
        id: `section-${sIdx}`,
        title,
        questions,
      });
    }
  }

  return sections;
}
