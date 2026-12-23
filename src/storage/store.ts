import { createSave, parseSave, type SaveData } from "./save";

/** signal이 끊기면 기다리는 쪽이 포기한 것이니, 아직 시작하지 않은 일은 하지 않는다 */
export interface SaveBackend {
  read(signal: AbortSignal): Promise<unknown>;
  write(value: SaveData, signal: AbortSignal): Promise<void>;
}

/** 저장소가 답하지 않아도 게임이 멈추지 않게 읽기와 쓰기를 각각 이만큼만 기다린다 */
const LIMIT_MS = 3000;

const DB_NAME = "tail-first";
const STORE = "save";
const KEY = "main";

function openDb(signal: AbortSignal): Promise<IDBDatabase> {
  // indexedDB가 없거나 open이 던지면 약속이 거부된다
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    let givenUp = false;
    const giveUp = (reason: Error): void => {
      givenUp = true;
      reject(reason);
    };
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => {
      // 이미 포기한 뒤에 열리면 바로 닫는다
      if (givenUp) request.result.close();
      else resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => giveUp(new Error("저장소가 다른 창에 막혀 있음"));
    signal.addEventListener("abort", () => giveUp(new Error("저장소가 제때 열리지 않음")));
  });
}

/** 저장은 드물어서 쓸 때마다 열고 닫는다. 거래가 끝나야 성공이다 */
async function transact(
  signal: AbortSignal,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest,
): Promise<unknown> {
  const db = await openDb(signal);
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
    read: (signal) => transact(signal, "readonly", (store) => store.get(KEY)),
    write: async (value, signal) => {
      await transact(signal, "readwrite", (store) => store.put(value, KEY));
    },
  };
}

export interface SaveStore {
  load(): Promise<SaveData>;
  /** 성공 여부. 던지지 않는다. 읽기에 실패했거나 쓰기가 제때 안 끝난 뒤에는 쓰지 않고 false */
  save(data: SaveData): Promise<boolean>;
}

/** run이 limitMs 안에 끝나지 않으면 limit을 끊고 거부한다 */
function withLimit<T>(
  limitMs: number,
  limit: AbortController,
  run: () => Promise<T>,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      limit.abort();
      reject(new Error("저장소가 제때 답하지 않음"));
    }, limitMs);
    // run이 바로 던져도 거부로 받는다
    void Promise.resolve()
      .then(run)
      .then(resolve, reject)
      .finally(() => clearTimeout(timer));
  });
}

export function createStore(backend: SaveBackend, limitMs = LIMIT_MS): SaveStore {
  let last: Promise<unknown> = Promise.resolve();
  // 읽지 못한 기록을 기본값으로 덮거나, 늦게 끝난 옛 쓰기가 새 기록을 덮지 않게
  // 읽기에 실패하거나 쓰기가 제때 안 끝나면 이 실행 동안 더 쓰지 않는다
  let closed = false;

  const write = async (data: SaveData): Promise<boolean> => {
    if (closed) return false;
    const limit = new AbortController();
    try {
      await withLimit(limitMs, limit, () => backend.write(data, limit.signal));
      return true;
    } catch {
      if (limit.signal.aborted) closed = true;
      return false;
    }
  };

  return {
    async load() {
      const limit = new AbortController();
      const { signal } = limit;
      const read = () => backend.read(signal);
      try {
        // 잠깐의 실패일 수 있어 한 번 더 읽는다. 이미 포기했으면 읽지 않는다
        const raw = await withLimit(limitMs, limit, () =>
          read().catch((error: unknown) => (signal.aborted ? Promise.reject(error) : read())),
        );
        return parseSave(raw);
      } catch {
        closed = true;
        return createSave();
      }
    },
    save(data) {
      // 앞의 쓰기가 끝난 뒤에 써야 마지막 값이 남는다
      const result = last.then(() => write(data));
      last = result;
      return result;
    },
  };
}
