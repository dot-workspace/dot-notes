'use client';

import { useState } from 'react';
import {
  Briefcase,
  Check,
  Copy,
  FilePlus2,
  GraduationCap,
  Loader2,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { AI_ACTIONS, runDobalNoteAction, type AiAction } from '@/lib/dobal-ai';
import { parseQuizCards, type NoteFolder } from '@/lib/notes-model';
import MarkdownView from './MarkdownView';

export default function AiStudioPanel({
  title,
  folder,
  content,
  onAppend,
  onSaveAsNew,
}: {
  title: string;
  folder: NoteFolder;
  content: string;
  onAppend: (markdown: string) => void;
  onSaveAsNew: (newTitle: string, markdown: string) => void;
}) {
  const [group, setGroup] = useState<'study' | 'work'>(
    folder === 'Work' || folder === 'Meetings' ? 'work' : 'study',
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeAction, setActiveAction] = useState<AiAction | null>(null);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});

  const visibleActions = AI_ACTIONS.filter((a) => a.group === group);
  const quizCards = activeAction?.id === 'quiz' && result ? parseQuizCards(result) : [];

  async function trigger(action: AiAction) {
    if (busyId) return;
    setError('');
    setResult('');
    setRevealed({});
    setActiveAction(action);
    setBusyId(action.id);
    try {
      const answer = await runDobalNoteAction({ action, title, folder, content });
      setResult(answer);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reach Dobal AI.');
    } finally {
      setBusyId(null);
    }
  }

  async function copyResult() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <section className="ai-bar" aria-label="Dobal AI note tools">
      <div className="ai-bar-head">
        <div className="ai-title">
          <Sparkles size={15} />
          <strong>Dobal AI</strong>
          <div className="ai-mode-switch" role="tablist" aria-label="AI tool mode">
            <button
              type="button"
              role="tab"
              aria-selected={group === 'study'}
              className={group === 'study' ? 'active' : ''}
              onClick={() => setGroup('study')}
            >
              <GraduationCap size={13} /> Study
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={group === 'work'}
              className={group === 'work' ? 'active' : ''}
              onClick={() => setGroup('work')}
            >
              <Briefcase size={13} /> Work
            </button>
          </div>
        </div>

        <div className="ai-chips">
          {visibleActions.map((action) => (
            <button
              key={action.id}
              type="button"
              className={`ai-chip${activeAction?.id === action.id ? ' active' : ''}`}
              disabled={Boolean(busyId)}
              onClick={() => trigger(action)}
            >
              {busyId === action.id ? <Loader2 size={13} className="spin" /> : null}
              {action.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="ai-error" role="alert">
          <span>{error}</span>
          <button type="button" className="icon-btn" aria-label="Dismiss error" onClick={() => setError('')}>
            <X size={14} />
          </button>
        </div>
      )}

      {result && activeAction && (
        <div className="ai-output">
          <div className="ai-output-head">
            <span>
              <Sparkles size={13} /> {activeAction.label}
            </span>
            <div className="ai-output-actions">
              <button type="button" className="btn xs" onClick={copyResult}>
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                className="btn xs"
                onClick={() => onAppend(`\n\n---\n### Dobal AI — ${activeAction.label}\n\n${result}`)}
              >
                <Plus size={13} /> Append
              </button>
              <button
                type="button"
                className="btn xs primary"
                onClick={() =>
                  onSaveAsNew(`${title || 'Untitled'} — ${activeAction.label}`, result)
                }
              >
                <FilePlus2 size={13} /> Save as Note
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close AI result"
                onClick={() => {
                  setResult('');
                  setActiveAction(null);
                }}
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {quizCards.length > 0 ? (
            <div className="quiz-grid">
              {quizCards.map((card, idx) => {
                const open = Boolean(revealed[idx]);
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`quiz-card${open ? ' open' : ''}`}
                    onClick={() => setRevealed((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                  >
                    <span className="quiz-num">Card {idx + 1} · {open ? 'Hide answer' : 'Tap to reveal'}</span>
                    <strong>{card.question}</strong>
                    {open && <p>{card.answer}</p>}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="ai-output-body">
              <MarkdownView content={result} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
