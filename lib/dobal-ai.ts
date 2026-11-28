export type AiActionId =
  | 'summarize'
  | 'key-formulas'
  | 'quiz'
  | 'explain'
  | 'mom'
  | 'email'
  | 'polish'
  | 'brief';

export interface AiAction {
  id: AiActionId;
  label: string;
  group: 'study' | 'work';
  prompt: string;
}

export const AI_ACTIONS: AiAction[] = [
  {
    id: 'summarize',
    label: 'Summarize',
    group: 'study',
    prompt:
      'Summarize this note clearly into concise bullet points with a 1-line TL;DR at the top. Keep all critical facts.',
  },
  {
    id: 'key-formulas',
    label: 'Key Notes & Formulas',
    group: 'study',
    prompt:
      'Extract all key definitions, concepts, formulas, rules, and important exam/revision takeaways from this note as a structured cheat-sheet.',
  },
  {
    id: 'quiz',
    label: '5 Study Flashcards',
    group: 'study',
    prompt:
      'Create exactly 5 high-value revision flashcards from this note. Format EVERY card strictly as:\nQ1: <short question>\nA1: <concise clear answer>\n(repeat for Q2/A2 up to Q5/A5).',
  },
  {
    id: 'explain',
    label: 'Explain Simply',
    group: 'study',
    prompt:
      'Explain the core concepts in this note in simple, easy-to-understand language with a real-world example.',
  },
  {
    id: 'mom',
    label: 'MoM & Action Items',
    group: 'work',
    prompt:
      'Convert this note into crisp Minutes of Meeting (MoM) with sections: Key Discussion Points, Decisions Made, and Action Items (formatted as Markdown checkboxes `- [ ] Owner: Task`).',
  },
  {
    id: 'email',
    label: 'Follow-up Email',
    group: 'work',
    prompt:
      'Draft a concise, polite, ready-to-send professional follow-up email based on this note, including a clear Subject line, summary bullets, and next steps.',
  },
  {
    id: 'polish',
    label: 'Polish & Structure',
    group: 'work',
    prompt:
      'Rewrite and structure this note cleanly with clear headings, crisp grammar, and scannable bullets without losing any facts.',
  },
  {
    id: 'brief',
    label: 'Executive Brief',
    group: 'work',
    prompt:
      'Turn this note into a sharp 30-second executive brief: Objective, Current Status, Key Risks/Blockers, and Next Steps.',
  },
];

const DOBAL_ASK_ENDPOINT = 'https://dobal.vercel.app/api/ask';

export async function runDobalNoteAction(params: {
  action: AiAction;
  title: string;
  folder: string;
  content: string;
}): Promise<string> {
  const { action, title, folder, content } = params;
  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error('Write or import some note content first so Dobal AI has context.');
  }

  const context = `Note Title: ${title || 'Untitled'}\nFolder: ${folder}\n\n${trimmed.slice(0, 3600)}`;
  const res = await fetch(DOBAL_ASK_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      app: 'dot-notes',
      question: action.prompt,
      context,
      history: [],
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { answer?: string; reply?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Dobal AI request failed (${res.status})`);
  }
  return data.answer || data.reply || 'No response from Dobal.';
}
