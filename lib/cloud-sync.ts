import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { DotSession } from '@dot-workspace/dot-id';
import type { Note, NoteFolder } from './notes-model';

const VALID_FOLDERS = new Set<NoteFolder>(['Study', 'Work', 'Meetings', 'Personal']);

interface CloudNoteRow {
  id: string;
  user_id: string;
  title: string;
  content: string;
  folder: string;
  tags: string[] | null;
  pinned: boolean;
  archived: boolean;
  created_at: number;
  updated_at: number;
}

export function isCloudSyncConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

function clientFor(accessToken: string): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  return createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function rowToNote(r: CloudNoteRow): Note {
  const folder = VALID_FOLDERS.has(r.folder as NoteFolder) ? (r.folder as NoteFolder) : 'Study';
  return {
    id: r.id,
    title: r.title ?? '',
    content: r.content ?? '',
    folder,
    tags: Array.isArray(r.tags) ? r.tags : [],
    pinned: Boolean(r.pinned),
    archived: Boolean(r.archived),
    createdAt: Number(r.created_at) || Date.now(),
    updatedAt: Number(r.updated_at) || Date.now(),
  };
}

function noteToRow(note: Note, userId: string): CloudNoteRow {
  return {
    id: note.id,
    user_id: userId,
    title: note.title,
    content: note.content,
    folder: note.folder,
    tags: note.tags,
    pinned: note.pinned,
    archived: note.archived,
    created_at: note.createdAt,
    updated_at: note.updatedAt,
  };
}

/** Merges local and cloud notes (last-write-wins by updatedAt) and pushes newer local notes up. */
export async function syncNotesWithCloud(
  session: DotSession,
  localNotes: Note[],
): Promise<{ notes: Note[]; synced: boolean; error?: string }> {
  const db = clientFor(session.accessToken);
  if (!db) return { notes: localNotes, synced: false };

  const { data, error } = await db
    .from('dot_notes')
    .select('*')
    .eq('user_id', session.user.id)
    .order('updated_at', { ascending: false });

  if (error) {
    return { notes: localNotes, synced: false, error: error.message };
  }

  const merged = new Map<string, Note>();
  const cloudRows = (data ?? []) as CloudNoteRow[];
  const cloudUpdated = new Map<string, number>();

  for (const row of cloudRows) {
    const n = rowToNote(row);
    merged.set(n.id, n);
    cloudUpdated.set(n.id, n.updatedAt);
  }

  const toPush: Note[] = [];
  for (const local of localNotes) {
    const existing = merged.get(local.id);
    if (!existing || local.updatedAt > existing.updatedAt) {
      merged.set(local.id, local);
      toPush.push(local);
    }
  }

  if (toPush.length > 0) {
    const rows = toPush
      .filter((n) => (cloudUpdated.get(n.id) ?? -1) < n.updatedAt)
      .map((n) => noteToRow(n, session.user.id));
    if (rows.length > 0) {
      await db.from('dot_notes').upsert(rows, { onConflict: 'id' });
    }
  }

  const sorted = [...merged.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  return { notes: sorted, synced: true };
}

export async function pushNoteToCloud(session: DotSession, note: Note): Promise<boolean> {
  const db = clientFor(session.accessToken);
  if (!db) return false;
  const { error } = await db
    .from('dot_notes')
    .upsert(noteToRow(note, session.user.id), { onConflict: 'id' });
  return !error;
}

export async function deleteNoteFromCloud(session: DotSession, noteId: string): Promise<boolean> {
  const db = clientFor(session.accessToken);
  if (!db) return false;
  const { error } = await db
    .from('dot_notes')
    .delete()
    .eq('id', noteId)
    .eq('user_id', session.user.id);
  return !error;
}
