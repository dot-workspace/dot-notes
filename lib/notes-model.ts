export type NoteFolder = 'Study' | 'Work' | 'Meetings' | 'Personal';

export const FOLDERS: NoteFolder[] = ['Study', 'Work', 'Meetings', 'Personal'];

export interface Note {
  id: string;
  title: string;
  content: string;
  folder: NoteFolder;
  tags: string[];
  pinned: boolean;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface QuizCard {
  question: string;
  answer: string;
}

const STORAGE_KEY = 'dot_notes:items:v1';

export function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `note-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createStarterNotes(): Note[] {
  const now = Date.now();
  return [
    {
      id: 'starter-study-os',
      title: 'Operating Systems — Process Scheduling & Deadlocks',
      folder: 'Study',
      tags: ['exam', 'cs-core'],
      pinned: true,
      archived: false,
      createdAt: now - 3600_000,
      updatedAt: now - 1800_000,
      content: `# Process Scheduling Quick Notes

## Key Metrics
- **Turnaround Time (TAT)** = Completion Time - Arrival Time
- **Waiting Time (WT)** = Turnaround Time - Burst Time
- **Response Time** = First CPU Allocation - Arrival Time

## Algorithms Compared
- **FCFS:** Simple queue, but suffers from the *convoy effect*.
- **SJF / SRTF:** Optimal average waiting time, can cause starvation for long jobs.
- **Round Robin:** Fair time quantum \`q\`; too small increases context-switch overhead.

## Deadlock — 4 Necessary Conditions (Coffman)
1. Mutual Exclusion
2. Hold and Wait
3. No Preemption
4. Circular Wait

## Revision Checklist
- [x] Memorize TAT and WT formulas
- [ ] Practice 3 Round Robin Gantt chart numericals
- [ ] Review Banker's Algorithm safety check

> Tip: Click **5 Study Flashcards** or **Summarize** in the Dobal AI bar above to test yourself!`,
    },
    {
      id: 'starter-work-meeting',
      title: 'Weekly Product Sync — Release Checklist & Blockers',
      folder: 'Meetings',
      tags: ['sprint', 'client'],
      pinned: false,
      archived: false,
      createdAt: now - 7200_000,
      updatedAt: now - 3600_000,
      content: `# Weekly Product Sync

**Attendees:** Priya (PM), Rohit (Backend), Ananya (Design), You  
**Date:** Today · 11:00 AM IST

## Discussion Summary
- Onboarding flow drop-off fell from 28% to 19% after simplifying the signup screen.
- Payment webhook retries need idempotency keys before Friday's rollout.
- Customer support requested a CSV export option on the billing dashboard.

## Decisions
- Freeze new feature scope by Wednesday 6 PM.
- Ship CSV export in v1.4 next Tuesday.

## Action Items
- [ ] Rohit: Add webhook idempotency guard and unit tests by Wednesday
- [ ] Ananya: Share updated mobile empty-state mocks by Tuesday EOD
- [ ] You: Send release summary email to stakeholders before 5 PM

> Tip: Click **MoM & Actions** or **Follow-up Email** in the Dobal AI bar to generate a ready-to-send summary!`,
    },
  ];
}

const LEGACY_STARTER_IDS = new Set(['starter-study-os', 'starter-work-meeting']);

export function loadLocalNotes(): Note[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const list = parsed as Note[];
    // Auto-clean old pre-seeded starter notes if user hasn't created any own notes
    if (list.length > 0 && list.every((n) => LEGACY_STARTER_IDS.has(n.id))) {
      saveLocalNotes([]);
      return [];
    }
    return list;
  } catch {
    return [];
  }
}

export function saveLocalNotes(notes: Note[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore quota/private-mode storage errors
  }
}

export function countWords(text: string): { words: number; readMinutes: number } {
  const cleaned = text.trim();
  if (!cleaned) return { words: 0, readMinutes: 0 };
  const words = cleaned.split(/\s+/).filter(Boolean).length;
  return { words, readMinutes: Math.max(1, Math.ceil(words / 200)) };
}

export function formatRelativeTime(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function toggleChecklistLine(content: string, lineIndex: number): string {
  const lines = content.split(/\r?\n/);
  const line = lines[lineIndex];
  if (line == null) return content;
  if (/^(\s*[-*]\s+)\[ \]/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*[-*]\s+)\[ \]/, '$1[x]');
  } else if (/^(\s*[-*]\s+)\[[xX]\]/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*[-*]\s+)\[[xX]\]/, '$1[ ]');
  }
  return lines.join('\n');
}

export function exportNoteMarkdown(note: Note): void {
  const safeName =
    (note.title || 'untitled-note')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'dot-note';
  const frontmatter = `---\ntitle: "${note.title.replace(/"/g, '\\"')}"\nfolder: ${note.folder}\ntags: [${note.tags.join(', ')}]\n---\n\n`;
  const blob = new Blob([frontmatter + note.content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Parses Q:/A: blocks generated by Dobal AI into interactive flip flashcards. */
export function parseQuizCards(raw: string): QuizCard[] {
  const cards: QuizCard[] = [];
  const blocks = raw.split(/(?:^|\n)\s*(?:\*\*)?Q\d*[:.)]\s*(?:\*\*)?/i).slice(1);
  for (const block of blocks) {
    const match = block.split(/\n\s*(?:\*\*)?A\d*[:.)]\s*(?:\*\*)?/i);
    if (match.length >= 2) {
      const q = match[0].replace(/\*\*/g, '').trim();
      const a = match.slice(1).join('\n').replace(/\*\*/g, '').trim();
      if (q && a) cards.push({ question: q, answer: a });
    }
  }
  return cards;
}
