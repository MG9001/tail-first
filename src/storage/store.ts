import { createSave, parseSave, type SaveData } from "./save";

export interface SaveBackend {
  read(): Promise<unknown>;
  write(value: SaveData): Promise<void>;
}

const DB_NAME = "tail-first";
const STORE = "save";
const KEY = "main";

function openDb(): Promise<IDBDatabase> {
  // indexedDB가 없거나 open이 던지면 약속이 거부된다
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => {
      // 이미 포기한 뒤에 열리면 바로 닫는다
      if (blocked) request.result.close();
      else resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(new Error("저장소가 다른 창에 막혀 있음"));
    };
  });
}

/** 저장은 드물어서 쓸 때마다 열고 닫는다. 거래가 끝나야 성공이다 */
async function transact(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest,
): Promise<unknown> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = run(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export function indexedDbBackend(): SaveBackend {
  return {
    read: () => transact("readonly", (store) => store.get(KEY)),
    write: async (value) => {
      await transact("readwrite", (store) => store.put(value, KEY));
    },
  };
}

export interface SaveStore {
  load(): Promise<SaveData>;
  /** 성공 여부. 던지지 않는다. 읽기에 실패한 뒤에는 쓰지 않고 false */
  save(data: SaveData): Promise<boolean>;
}

export function createStore(backend: SaveBackend): SaveStore {
  let last: Promise<unknown> = Promise.resolve();
  // 읽지 못한 기록을 기본값으로 덮어쓰지 않으려고, 읽기에 실패하면 쓰기를 막는다
  let unreadable = false;
  return {
    async load() {
      try {
        // 잠깐의 실패일 수 있어 한 번 더 읽는다
        return parseSave(await backend.read().catch(() => backend.read()));
      } catch {
        unreadable = true;
        return createSave();
      }
    },
    save(data) {
      if (unreadable) return Promise.resolve(false);
      // 앞의 쓰기가 끝난 뒤에 써야 마지막 값이 남는다
      const result = last
        .then(() => backend.write(data))
        .then(
          () => true,
          () => false,
        );
      last = result;
      return result;
    },
  };
}
