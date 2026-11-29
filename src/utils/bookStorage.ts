/**
 * Persistent workspace storage (IndexedDB, with localStorage fallback).
 * Saves the user's books and the currently open book so work survives a reload.
 */
import { Book } from '../types';

const DB_NAME = 'impact_publishing_db';
const DB_VERSION = 1;
const STORE_NAME = 'workspace';
const RECORD_KEY = 'books_v1';
const LS_KEY = 'impact_books_v1';

export interface PersistedWorkspace {
  booksList: Book[];
  currentBookId: string | null;
  savedAt: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('indexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveWorkspace(data: PersistedWorkspace): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return;
  } catch {
    try {
      window.localStorage.setItem(LS_KEY, JSON.stringify(data));
    } catch {
      /* storage full or blocked - ignore */
    }
  }
}

export async function loadWorkspace(): Promise<PersistedWorkspace | null> {
  try {
    const db = await openDatabase();
    const value = await new Promise<PersistedWorkspace | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      request.onsuccess = () => resolve((request.result as PersistedWorkspace) || null);
      request.onerror = () => reject(request.error);
    });
    db.close();
    if (value) return value;
  } catch {
    /* fall through to localStorage */
  }
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw) as PersistedWorkspace;
  } catch {
    /* ignore */
  }
  return null;
}

export async function clearWorkspace(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    /* ignore */
  }
  try {
    window.localStorage.removeItem(LS_KEY);
  } catch {
    /* ignore */
  }
}
