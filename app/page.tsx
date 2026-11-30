'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  Briefcase,
  CheckSquare,
  Cloud,
  CloudOff,
  Code2,
  Columns2,
  Download,
  Eye,
  FileUp,
  FolderOpen,
  Heading2,
  Loader2,
  Menu,
  Moon,
  PenLine,
  Pin,
  Plus,
  Quote,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { defineAskDobal } from '@dot-workspace/ask-dobal';
import { createDotIdClient, type DotSession } from '@dot-workspace/dot-id';
import {
  FOLDERS,
  countWords,
  exportNoteMarkdown,
  formatRelativeTime,
  loadLocalNotes,
  makeId,
  saveLocalNotes,
  toggleChecklistLine,
  type Note,
  type NoteFolder,
} from '@/lib/notes-model';
import { extractPdfToMarkdown } from '@/lib/pdf-import';
import {
  deleteNoteFromCloud,
  isCloudSyncConfigured,
  pushNoteToCloud,
  syncNotesWithCloud,
} from '@/lib/cloud-sync';
import MarkdownView from '@/components/MarkdownView';
import AiStudioPanel from '@/components/AiStudioPanel';

type FilterView = 'all' | 'pinned' | 'archive' | NoteFolder;
type EditorMode = 'write' | 'split' | 'preview';

const FOLDER_ICONS: Record<NoteFolder, typeof BookOpen> = {
  Study: BookOpen,
  Work: Briefcase,
  Meetings: Users,
  Personal: User,
};

const LECTURE_TEMPLATE = `# Lecture Title

**Subject:**  
**Date:** ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}

## Key Concepts
- 

## Formulas / Definitions
- 

## Questions to Revise
- [ ] 
`;

const MEETING_TEMPLATE = `# Meeting Title

**Attendees:**  
**Date:** ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}

## Agenda & Discussion
- 

## Decisions
- 

## Action Items
- [ ] Owner: Task (Due date)
`;

export default function DotNotesWorkspace() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [activeId, setActiveId] = useState<string>('');
  const [filter, setFilter] = useState<FilterView>('all');
  const [search, setSearch] = useState('');
  const [editorMode, setEditorMode] = useState<EditorMode>('split');
  const [tagDraft, setTagDraft] = useState('');
  const [aiOpen, setAiOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [importing, setImporting] = useState('');
  const [notice, setNotice] = useState('');
  const [dotSession, setDotSession] = useState<DotSession | null>(null);
  const [syncState, setSyncState] = useState<'local' | 'syncing' | 'synced'>('local');

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dotClient = useMemo(() => createDotIdClient({ appId: 'dot-notes' }), []);

  // Hydrate notes + theme on mount
  useEffect(() => {
    const initial = loadLocalNotes();
    setNotes(initial);
    const first = initial.find((n) => !n.archived) ?? initial[0];
    if (first) setActiveId(first.id);
    setHydrated(true);

    try {
      const savedTheme = window.localStorage.getItem('dot_notes:theme:v1');
      if (savedTheme === 'dark' || savedTheme === 'light') {
        setTheme(savedTheme);
        document.documentElement.dataset.theme = savedTheme;
      } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        setTheme('dark');
        document.documentElement.dataset.theme = 'dark';
      }
    } catch {
      // ignore
    }
  }, []);

  // Register Ask Dobal + Dot ID session + optional Supabase cloud sync
  useEffect(() => {
    defineAskDobal();
    const applySession = async (session: DotSession | null) => {
      setDotSession(session);
      if (session && isCloudSyncConfigured()) {
        setSyncState('syncing');
        const currentLocal = loadLocalNotes();
        const res = await syncNotesWithCloud(session, currentLocal);
        if (res.synced) {
          setNotes(res.notes);
          saveLocalNotes(res.notes);
          setSyncState('synced');
        } else {
          setSyncState('local');
        }
      } else {
        setSyncState('local');
      }
    };

    const unsub = dotClient.onAuthChange((s) => {
      void applySession(s);
    });
    dotClient.consumeCallback().then((s) => {
      void applySession(s);
    });
    return unsub;
  }, [dotClient]);

  // Persist local notes whenever changed after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveLocalNotes(notes);
  }, [notes, hydrated]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeId) ?? null,
    [notes, activeId],
  );

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (filter === 'archive') return n.archived;
        if (n.archived) return false;
        if (filter === 'pinned') return n.pinned;
        if (filter !== 'all' && n.folder !== filter) return false;
        return true;
      })
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [notes, filter, search]);

  const counts = useMemo(() => {
    const active = notes.filter((n) => !n.archived);
    return {
      all: active.length,
      pinned: active.filter((n) => n.pinned).length,
      archive: notes.filter((n) => n.archived).length,
      Study: active.filter((n) => n.folder === 'Study').length,
      Work: active.filter((n) => n.folder === 'Work').length,
      Meetings: active.filter((n) => n.folder === 'Meetings').length,
      Personal: active.filter((n) => n.folder === 'Personal').length,
    };
  }, [notes]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((cur) => (cur === msg ? '' : cur)), 3200);
  }, []);

  const scheduleCloudPush = useCallback(
    (updatedNote: Note) => {
      if (!dotSession || !isCloudSyncConfigured()) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      setSyncState('syncing');
      saveTimerRef.current = setTimeout(async () => {
        const ok = await pushNoteToCloud(dotSession, updatedNote);
        setSyncState(ok ? 'synced' : 'local');
      }, 900);
    },
    [dotSession],
  );

  const updateActiveNote = useCallback(
    (patch: Partial<Note>) => {
      if (!activeId) return;
      setNotes((prev) =>
        prev.map((n) => {
          if (n.id !== activeId) return n;
          const next = { ...n, ...patch, updatedAt: Date.now() };
          scheduleCloudPush(next);
          return next;
        }),
      );
    },
    [activeId, scheduleCloudPush],
  );

  const createNote = useCallback(
    (preset?: Partial<Note>) => {
      const folder: NoteFolder =
        preset?.folder ??
        (FOLDERS.includes(filter as NoteFolder) ? (filter as NoteFolder) : 'Study');
      const now = Date.now();
      const created: Note = {
        id: makeId(),
        title: preset?.title ?? '',
        content: preset?.content ?? '',
        folder,
        tags: preset?.tags ?? [],
        pinned: Boolean(preset?.pinned),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      setNotes((prev) => [created, ...prev]);
      setActiveId(created.id);
      if (filter === 'archive') setFilter('all');
      setSidebarOpen(false);
      scheduleCloudPush(created);
      return created;
    },
    [filter, scheduleCloudPush],
  );

  // Keyboard shortcuts: Ctrl/Cmd+K for search, Alt+N for new note
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createNote();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [createNote]);

  async function handlePdfUpload(file: File | undefined) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      showNotice('Please select a PDF file.');
      if (pdfInputRef.current) pdfInputRef.current.value = '';
      return;
    }
    setImporting(`Reading ${file.name}…`);
    try {
      const parsed = await extractPdfToMarkdown(file, (done, total) => {
        setImporting(`Extracting page ${done} of ${total}…`);
      });
      createNote({
        title: parsed.title,
        content: parsed.markdown,
        tags: ['pdf-import'],
      });
      showNotice(`Imported ${parsed.extractedPages} page(s) from ${file.name}`);
    } catch (e) {
      showNotice(e instanceof Error ? e.message : 'Failed to import PDF.');
    } finally {
      setImporting('');
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  }

  function deleteNote(noteId: string) {
    if (!window.confirm('Permanently delete this note?')) return;
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== noteId);
      if (activeId === noteId) {
        const fallback = next.find((n) => !n.archived) ?? next[0];
        setActiveId(fallback?.id ?? '');
      }
      return next;
    });
    if (dotSession && isCloudSyncConfigured()) {
      void deleteNoteFromCloud(dotSession, noteId);
    }
  }

  function addTag() {
    if (!activeNote) return;
    const clean = tagDraft.trim().toLowerCase().replace(/^#/, '').slice(0, 24);
    if (!clean || activeNote.tags.includes(clean)) {
      setTagDraft('');
      return;
    }
    updateActiveNote({ tags: [...activeNote.tags, clean] });
    setTagDraft('');
  }

  function insertSnippet(snippet: string) {
    if (!activeNote) return;
    const el = textareaRef.current;
    if (!el) {
      updateActiveNote({ content: activeNote.content + snippet });
      return;
    }
    const start = el.selectionStart ?? activeNote.content.length;
    const end = el.selectionEnd ?? activeNote.content.length;
    const next = activeNote.content.slice(0, start) + snippet + activeNote.content.slice(end);
    updateActiveNote({ content: next });
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  }

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem('dot_notes:theme:v1', next);
    } catch {
      // ignore
    }
  }

  const stats = useMemo(() => countWords(activeNote?.content ?? ''), [activeNote?.content]);

  const askContext = useMemo(() => {
    if (!activeNote) {
      return `User is on Dot Notes (${notes.length} notes saved). No note currently selected.`;
    }
    return `Note Title: ${activeNote.title || 'Untitled'} | Folder: ${activeNote.folder} | Tags: ${activeNote.tags.join(', ') || 'none'}\n\n${activeNote.content.slice(0, 3500)}`;
  }, [activeNote, notes.length]);

  return (
    <div className="shell">
      <header className="topbar">
        <div className="top-left">
          <button
            type="button"
            className="icon-btn mobile-only"
            aria-label="Toggle notes sidebar"
            onClick={() => setSidebarOpen((v) => !v)}
          >
            <Menu size={19} />
          </button>
          <button
            type="button"
            className="brand"
            aria-label="Dot Notes Home"
            onClick={() => {
              setFilter('all');
              setSearch('');
              setSidebarOpen(false);
              if (typeof window !== 'undefined') window.scrollTo(0, 0);
            }}
          >
            <img src="/favicon.svg" alt="Dot Notes" width={30} height={30} />
            <div className="brand-lockup">
              <strong>dot notes</strong>
              <span>smart notes</span>
            </div>
          </button>
        </div>

        <label className="search-box" aria-label="Search notes">
          <Search size={15} />
          <input
            ref={searchInputRef}
            type="search"
            placeholder="Search notes, tags… (Ctrl+K)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => setSearch('')}>
              <X size={14} />
            </button>
          )}
        </label>

        <div className="top-actions">
          <span
            className={`sync-pill ${syncState}`}
            title={
              syncState === 'synced'
                ? 'Synced across devices via Dot ID'
                : syncState === 'syncing'
                  ? 'Syncing changes…'
                  : 'Saved locally in your browser'
            }
          >
            {syncState === 'synced' ? <Cloud size={13} /> : <CloudOff size={13} />}
            <span>{syncState === 'synced' ? 'Synced' : syncState === 'syncing' ? 'Syncing…' : 'Local'}</span>
          </span>

          <button
            type="button"
            className="icon-btn"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          {dotSession ? (
            <button
              type="button"
              className="btn sm"
              title={`Signed in as ${dotSession.user.email} — click to sign out`}
              onClick={() => dotClient.signOut()}
            >
              {dotSession.user.name} · Sign out
            </button>
          ) : (
            <button
              type="button"
              className="btn sm primary"
              onClick={() => dotClient.signIn({ returnTo: window.location.href })}
            >
              Sign in with Dot ID
            </button>
          )}
        </div>
      </header>

      <div className="workspace">
        {sidebarOpen && <div className="backdrop" onClick={() => setSidebarOpen(false)} />}

        <aside className={`sidebar${sidebarOpen ? ' open' : ''}`} aria-label="Folders and notes">
          <div className="side-actions">
            <button type="button" className="btn primary full" onClick={() => createNote()}>
              <Plus size={16} /> New Note
            </button>
            <button
              type="button"
              className="btn"
              title="Import PDF into a new note (100% browser-side)"
              disabled={Boolean(importing)}
              onClick={() => pdfInputRef.current?.click()}
            >
              {importing ? <Loader2 size={15} className="spin" /> : <FileUp size={15} />}
              PDF
            </button>
            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,application/pdf"
              hidden
              onChange={(e) => {
                void handlePdfUpload(e.target.files?.[0]);
              }}
            />
          </div>

          {importing && <div className="side-status">{importing}</div>}

          <nav className="folder-list" aria-label="Folders">
            <button
              type="button"
              className={filter === 'all' ? 'active' : ''}
              onClick={() => setFilter('all')}
            >
              <FolderOpen size={15} /> All Notes <span>{counts.all}</span>
            </button>
            <button
              type="button"
              className={filter === 'pinned' ? 'active' : ''}
              onClick={() => setFilter('pinned')}
            >
              <Pin size={15} /> Pinned <span>{counts.pinned}</span>
            </button>
            <div className="folder-divider">WORKSPACES</div>
            {FOLDERS.map((f) => {
              const Icon = FOLDER_ICONS[f];
              return (
                <button
                  key={f}
                  type="button"
                  className={filter === f ? 'active' : ''}
                  onClick={() => setFilter(f)}
                >
                  <Icon size={15} /> {f} <span>{counts[f]}</span>
                </button>
              );
            })}
            <button
              type="button"
              className={filter === 'archive' ? 'active' : ''}
              onClick={() => setFilter('archive')}
            >
              <Archive size={15} /> Archive <span>{counts.archive}</span>
            </button>
          </nav>

          <div className="note-list" role="list" aria-label="Note list">
            {filteredNotes.length === 0 ? (
              <div className="empty-list">
                <p>No notes match this view.</p>
                <button type="button" className="btn sm" onClick={() => createNote()}>
                  <Plus size={14} /> Create one
                </button>
              </div>
            ) : (
              filteredNotes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className={`note-card${n.id === activeId ? ' active' : ''}`}
                  onClick={() => {
                    setActiveId(n.id);
                    setSidebarOpen(false);
                  }}
                >
                  <div className="note-card-top">
                    <strong>{n.title || 'Untitled note'}</strong>
                    {n.pinned && <Pin size={12} className="pin-mark" />}
                  </div>
                  <p>{n.content.replace(/[#>*`[\]]/g, '').trim().slice(0, 76) || 'Empty note…'}</p>
                  <div className="note-card-meta">
                    <span className={`folder-dot ${n.folder.toLowerCase()}`}>{n.folder}</span>
                    <span>{formatRelativeTime(n.updatedAt)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>

        <main className="editor-pane">
          {notice && (
            <div className="toast" role="status">
              {notice}
            </div>
          )}

          {!activeNote ? (
            <div className="empty-editor">
              <img src="/favicon.svg" alt="" width={48} height={48} />
              <h2>Your calm space to study, plan, and ship.</h2>
              <p>Create a fresh note, pick a Study/Meeting template, or drop any PDF to summarize with Dobal AI.</p>
              <div className="empty-editor-actions">
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => createNote({ folder: 'Study', title: 'New Lecture Note', content: LECTURE_TEMPLATE })}
                >
                  <BookOpen size={15} /> New Study Note
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => createNote({ folder: 'Meetings', title: 'New Meeting MoM', content: MEETING_TEMPLATE })}
                >
                  <Users size={15} /> New Meeting Note
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="editor-header">
                <input
                  type="text"
                  className="title-input"
                  placeholder="Untitled note…"
                  value={activeNote.title}
                  onChange={(e) => updateActiveNote({ title: e.target.value })}
                />

                <div className="editor-controls">
                  <select
                    aria-label="Note folder"
                    className="select"
                    value={activeNote.folder}
                    onChange={(e) => updateActiveNote({ folder: e.target.value as NoteFolder })}
                  >
                    {FOLDERS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>

                  <div className="mode-group" role="group" aria-label="Editor view mode">
                    <button
                      type="button"
                      className={editorMode === 'write' ? 'active' : ''}
                      title="Write only"
                      onClick={() => setEditorMode('write')}
                    >
                      <PenLine size={14} /> Write
                    </button>
                    <button
                      type="button"
                      className={editorMode === 'split' ? 'active' : ''}
                      title="Split editor & preview"
                      onClick={() => setEditorMode('split')}
                    >
                      <Columns2 size={14} /> Split
                    </button>
                    <button
                      type="button"
                      className={editorMode === 'preview' ? 'active' : ''}
                      title="Formatted preview"
                      onClick={() => setEditorMode('preview')}
                    >
                      <Eye size={14} /> Preview
                    </button>
                  </div>

                  <button
                    type="button"
                    className={`btn sm${aiOpen ? ' primary' : ''}`}
                    onClick={() => setAiOpen((v) => !v)}
                    title="Toggle Dobal AI Study & Work Actions"
                  >
                    <Sparkles size={14} /> Dobal AI
                  </button>

                  <div className="editor-icon-actions">
                    <button
                      type="button"
                      className={`icon-btn${activeNote.pinned ? ' active' : ''}`}
                      title={activeNote.pinned ? 'Unpin note' : 'Pin note'}
                      aria-label={activeNote.pinned ? 'Unpin note' : 'Pin note'}
                      onClick={() => updateActiveNote({ pinned: !activeNote.pinned })}
                    >
                      <Pin size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Export Markdown (.md)"
                      aria-label="Export Markdown"
                      onClick={() => {
                        exportNoteMarkdown(activeNote);
                        showNotice('Exported as Markdown (.md)');
                      }}
                    >
                      <Download size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title={activeNote.archived ? 'Restore from Archive' : 'Archive note'}
                      aria-label={activeNote.archived ? 'Restore note' : 'Archive note'}
                      onClick={() => {
                        updateActiveNote({ archived: !activeNote.archived });
                        showNotice(activeNote.archived ? 'Note restored' : 'Moved to Archive');
                      }}
                    >
                      {activeNote.archived ? <RotateCcw size={16} /> : <Archive size={16} />}
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="Delete permanently"
                      aria-label="Delete note"
                      onClick={() => deleteNote(activeNote.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className="tags-row">
                  <Tag size={13} className="muted-icon" />
                  {activeNote.tags.map((tag) => (
                    <span key={tag} className="tag-chip">
                      #{tag}
                      <button
                        type="button"
                        aria-label={`Remove tag ${tag}`}
                        onClick={() =>
                          updateActiveNote({ tags: activeNote.tags.filter((t) => t !== tag) })
                        }
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    className="tag-input"
                    placeholder="+ add tag…"
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                    onBlur={addTag}
                  />
                </div>
              </div>

              {aiOpen && (
                <AiStudioPanel
                  key={activeNote.id}
                  title={activeNote.title}
                  folder={activeNote.folder}
                  content={activeNote.content}
                  onAppend={(md) => {
                    updateActiveNote({ content: activeNote.content + md });
                    showNotice('Appended Dobal AI output to your note');
                  }}
                  onSaveAsNew={(newTitle, md) => {
                    createNote({
                      title: newTitle,
                      content: md,
                      folder: activeNote.folder,
                      tags: [...new Set([...activeNote.tags, 'dobal-ai'])],
                    });
                    showNotice('Saved Dobal AI output as a new note');
                  }}
                />
              )}

              {editorMode !== 'preview' && (
                <div className="fmt-bar" role="toolbar" aria-label="Markdown formatting">
                  <button type="button" onClick={() => insertSnippet('\n## Heading\n')}>
                    <Heading2 size={14} /> Heading
                  </button>
                  <button type="button" onClick={() => insertSnippet('**bold text**')}>
                    <strong>B</strong> Bold
                  </button>
                  <button type="button" onClick={() => insertSnippet('\n- [ ] Action item\n')}>
                    <CheckSquare size={14} /> Checklist
                  </button>
                  <button type="button" onClick={() => insertSnippet('\n> Key takeaway\n')}>
                    <Quote size={14} /> Quote
                  </button>
                  <button type="button" onClick={() => insertSnippet('\n```\ncode\n```\n')}>
                    <Code2 size={14} /> Code
                  </button>
                  <span className="fmt-sep" />
                  <button
                    type="button"
                    onClick={() =>
                      updateActiveNote({
                        content: activeNote.content
                          ? `${activeNote.content}\n\n${LECTURE_TEMPLATE}`
                          : LECTURE_TEMPLATE,
                      })
                    }
                  >
                    + Lecture Template
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateActiveNote({
                        content: activeNote.content
                          ? `${activeNote.content}\n\n${MEETING_TEMPLATE}`
                          : MEETING_TEMPLATE,
                      })
                    }
                  >
                    + Meeting MoM Template
                  </button>
                </div>
              )}

              <div className={`editor-body mode-${editorMode}`}>
                {editorMode !== 'preview' && (
                  <textarea
                    ref={textareaRef}
                    className="md-input"
                    aria-label="Note content"
                    placeholder="Start writing in Markdown, use - [ ] for checklists, or import a PDF from the sidebar…"
                    value={activeNote.content}
                    onChange={(e) => updateActiveNote({ content: e.target.value })}
                  />
                )}
                {editorMode !== 'write' && (
                  <div className="md-preview-wrap">
                    <MarkdownView
                      content={activeNote.content}
                      onToggleCheckbox={(lineIdx) =>
                        updateActiveNote({
                          content: toggleChecklistLine(activeNote.content, lineIdx),
                        })
                      }
                    />
                  </div>
                )}
              </div>

              <footer className="editor-footer">
                <span>
                  {stats.words} words · {stats.readMinutes} min read
                </span>
                <span>Updated {formatRelativeTime(activeNote.updatedAt)}</span>
              </footer>
            </>
          )}
        </main>
      </div>

      <dot-ask-dobal app="dot-notes" title="Ask Dobal (Notes AI)" context={askContext} />
    </div>
  );
}
