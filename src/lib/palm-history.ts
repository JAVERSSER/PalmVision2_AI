/**
 * Palm reading history, kept only in this browser (IndexedDB: photos are too
 * big for localStorage). Every finished reading is saved automatically while
 * history is switched on; the user can open, delete or clear entries, or turn
 * saving off. Nothing here is sent anywhere.
 */
import type { PreparedPhoto } from "./image-quality";
import type { PalmResultData } from "@/components/palm/PalmResult";

export interface PalmHistoryEntry {
  id: string;
  /** ISO time the reading was made. */
  createdAt: string;
  hand: "left" | "right" | null;
  /** Language the reading was written in. */
  locale: string;
  data: PalmResultData;
  /** Downscaled photo with its traced lines (normalised, so they still fit). */
  photo: PreparedPhoto | null;
}

const DB_NAME = "palmvision";
const STORE = "palm-history";
const MAX_ENTRIES = 30;
/** Long side of the stored photo, enough for the result's line drawings. */
const PHOTO_SIDE = 900;
const ENABLED_KEY = "pv-palm-history-enabled";
/** Fired on window whenever the history changes, so every list can refresh. */
export const HISTORY_EVENT = "pv-palm-history";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB unavailable"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDb();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

const changed = () => window.dispatchEvent(new Event(HISTORY_EVENT));

/** Whether finished readings are saved (on unless the user turned it off). */
export function historyEnabled(): boolean {
  try {
    return localStorage.getItem(ENABLED_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setHistoryEnabled(on: boolean): void {
  try {
    localStorage.setItem(ENABLED_KEY, on ? "on" : "off");
  } catch {
    /* storage unavailable */
  }
  changed();
}

/** All saved readings, newest first. Empty if storage is unavailable. */
export async function listHistory(): Promise<PalmHistoryEntry[]> {
  try {
    const all = (await run<PalmHistoryEntry[]>("readonly", (s) => s.getAll())) ?? [];
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

/** Shrinks a photo data URL for storage (lines are normalised, so they still line up). */
async function shrinkPhoto(photo: PreparedPhoto): Promise<PreparedPhoto> {
  const scale = Math.min(1, PHOTO_SIDE / Math.max(photo.width, photo.height));
  if (scale >= 1) return photo;
  const img = new Image();
  img.src = photo.dataUrl;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(photo.width * scale);
  canvas.height = Math.round(photo.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { ...photo, dataUrl: canvas.toDataURL("image/jpeg", 0.82), width: canvas.width, height: canvas.height };
}

/** Saves a finished reading (if history is on), keeping the newest MAX_ENTRIES. Returns its id, or null if not saved. */
export async function addHistory(entry: Omit<PalmHistoryEntry, "id" | "createdAt">): Promise<string | null> {
  if (!historyEnabled()) return null;
  try {
    const photo = entry.photo?.dataUrl ? await shrinkPhoto(entry.photo).catch(() => null) : null;
    const record: PalmHistoryEntry = { ...entry, photo, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    await run("readwrite", (s) => void s.put(record));
    const extra = (await listHistory()).slice(MAX_ENTRIES);
    if (extra.length) await run("readwrite", (s) => extra.forEach((e) => s.delete(e.id)));
    changed();
    return record.id;
  } catch (err) {
    console.warn("[palm-history] could not save", err);
    return null;
  }
}

export async function deleteHistory(id: string): Promise<void> {
  await run("readwrite", (s) => void s.delete(id)).catch(() => {});
  changed();
}

export async function clearHistory(): Promise<void> {
  await run("readwrite", (s) => void s.clear()).catch(() => {});
  changed();
}
