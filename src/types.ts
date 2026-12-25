export type ContentKind = 'lesson' | 'audio';

export interface FileNode {
  type: 'file';
  kind: ContentKind;
  name: string;
  title: string;
  path: string;
  size: number;
  lang: 'eng' | 'ru';
  course: string;
  level: string;
}

export interface DirNode {
  type: 'dir';
  name: string;
  path: string;
  children: TreeNode[];
  fileCount: number;
}

export type TreeNode = DirNode | FileNode;

export interface TreeResponse {
  roots: DirNode[];
  totalLessons: number;
  totalAudio: number;
  audioPaths: string[];
}

export interface LessonResponse {
  path: string;
  title: string;
  name: string;
  lang: 'eng' | 'ru';
  course: string;
  level: string;
  content: string;
  wordCount: number;
  size: number;
  resolvedAudioMap: Record<string, string | null>;
}

export interface SearchResult {
  path: string;
  title: string;
  lang: 'eng' | 'ru';
  course: string;
  level: string;
  snippet: string;
  matchCount: number;
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
}
