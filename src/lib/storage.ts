import { openDB, type IDBPDatabase } from "idb";
import type { AppState } from "@/lib/types";

const DB_NAME = "systeme-kyllian";
const STORE = "kv";
const KEY = "state";

let database: Promise<IDBPDatabase> | null = null;

function db(): Promise<IDBPDatabase> {
  if (!database) {
    database = openDB(DB_NAME, 1, {
      upgrade(next) {
        if (!next.objectStoreNames.contains(STORE)) next.createObjectStore(STORE);
      },
    });
  }
  return database;
}

export async function loadState(): Promise<AppState | null> {
  const store = await db();
  const value = await store.get(STORE, KEY);
  if (!value || typeof value !== "object") return null;
  return value as AppState;
}

export async function saveState(state: AppState): Promise<void> {
  const store = await db();
  await store.put(STORE, state, KEY);
}
