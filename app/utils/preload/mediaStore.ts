/**
 * app/utils/preload/mediaStore.ts
 *
 * Videos and button icons kept on the tablet (IndexedDB) between sessions, so a study whose files
 * are already here starts without downloading anything. Works over plain HTTP too, unlike the Cache API.
 * Files are kept by mediaKey(url); syncMedia.ts fills the store for active studies and empties it of the rest.
 */

const DB_NAME = 'tablet-media';
const STORE = 'media';

/**
 * The part of a media URL that names the file. Signed Supabase URLs carry a token in the query that
 * changes every time, so the query is dropped. Uploaded files are never overwritten (each upload gets
 * a new path), so the same key always means the same bytes.
 */
export function mediaKey(url: string): string {
  const base = typeof window === 'undefined' ? 'http://localhost/' : window.location.href;
  const parsed = new URL(url, base);
  return parsed.origin + parsed.pathname;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB is not available'));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result as T);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export const saveMedia = (key: string, blob: Blob) => run<IDBValidKey>('readwrite', (store) => store.put(blob, key));

export const loadMedia = (key: string) =>
  run<Blob | undefined>('readonly', (store) => store.get(key)).then((blob) => blob ?? null);

export const deleteMedia = (key: string) => run<undefined>('readwrite', (store) => store.delete(key));

export const listMediaKeys = () =>
  run<IDBValidKey[]>('readonly', (store) => store.getAllKeys()).then((keys) => keys.map(String));

/** Asks the browser not to clear the downloads when the tablet runs low on space. */
export function keepMediaStored(): void {
  void navigator.storage?.persist?.().catch(() => undefined);
}
