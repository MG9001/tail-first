import { readPack, type RegularPack } from "../core/pack";
import { parseSave, type SaveData } from "./save";

/** signal이 끊기면 기다리는 쪽이 포기한 것이니, 아직 시작하지 않은 일은 하지 않는다 */
export interface SaveBackend<T = SaveData> {
  read(signal: AbortSignal): Promise<unknown>;
  /** 지금 저장된 값을 읽어 change의 결과로 바꾼다. 그 사이에 다른 창이 끼어들지 못한다 */
  update(change: (raw: unknown) => T, signal: AbortSignal): Promise<T>;
}

/** 저장소가 답하지 않아도 게임이 멈추지 않게 읽기와 쓰기를 각각 이만큼만 기다린다 */
const LIMIT_MS = 3000;

const DB_NAME = "tail-first";
const STORE = "save";
/** 기록과 수첩은 따로 저장한다 */
type SaveKey = "main" | "pack";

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
async function transact<T>(
  signal: AbortSignal,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore, setResult: (value: T) => void) => void,
): Promise<T> {
  const db = await openDb(signal);
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      let result: T;
      run(transaction.objectStore(STORE), (value) => (result = value));
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export function indexedDbBackend<T = SaveData>(key: SaveKey = "main"): SaveBackend<T> {
  return {
    read: (signal) =>
      transact<unknown>(signal, "readonly", (store, setResult) => {
        const request = store.get(key);
        request.onsuccess = () => setResult(request.result);
      }),
    update: (change, signal) =>
      transact<T>(signal, "readwrite", (store, setResult) => {
        const request = store.get(key);
        request.onsuccess = () => {
          const next = change(request.result);
          store.put(next, key);
          setResult(next);
        };
      }),
  };
}

/** 저장된 기록에 이번 일을 더한다. 다시 불릴 수 있어 받은 값만으로 계산한다 */
export type SaveChange<T = SaveData> = (saved: T) => T;

export interface SaveOutcome<T = SaveData> {
  /** 바뀐 뒤의 기록. 저장하지 못했어도 이번 일은 들어 있다 */
  readonly data: T;
  readonly saved: boolean;
}

export interface SaveStore<T = SaveData> {
  load(): Promise<T>;
  /** 던지지 않는다. 읽기에 실패했거나 쓰기가 제때 안 끝난 뒤에는 쓰지 않고 saved가 false */
  update(change: SaveChange<T>): Promise<SaveOutcome<T>>;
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

export const createStore = (backend: SaveBackend): SaveStore => openStore(backend, parseSave);

export const createPackStore = (backend: SaveBackend<RegularPack>): SaveStore<RegularPack> =>
  openStore(backend, readPack);

/** parse는 던지지 않고, 저장한 적이 없으면(undefined) 기본값을 준다 */
function openStore<T>(backend: SaveBackend<T>, parse: (raw: unknown) => T): SaveStore<T> {
  let last: Promise<unknown> = Promise.resolve();
  // 읽지 못한 기록을 기본값으로 덮거나, 늦게 끝난 옛 쓰기가 새 기록을 덮지 않게
  // 읽기에 실패하거나 쓰기가 제때 안 끝나면 이 실행 동안 더 쓰지 않는다
  let closed = false;
  let current = parse(undefined);
  /** 아직 저장하지 못한 일. 다음 저장 때 함께 넣는다 */
  let pending: SaveChange<T>[] = [];

  const write = async (change: SaveChange<T>): Promise<SaveOutcome<T>> => {
    const limit = new AbortController();
    if (!closed) {
      pending.push(change);
      // 다른 창이 그 사이 저장한 기록을 지우지 않게, 지금 저장된 값에 이어서 바꾼다
      const applyAll = (raw: unknown) => pending.reduce((data, next) => next(data), parse(raw));
      try {
        current = await withLimit(LIMIT_MS, limit, () => backend.update(applyAll, limit.signal));
        pending = [];
        return { data: current, saved: true };
      } catch {
        if (limit.signal.aborted) closed = true;
      }
    }
    current = change(current);
    return { data: current, saved: false };
  };

  return {
    async load() {
      const limit = new AbortController();
      const { signal } = limit;
      const read = () => backend.read(signal);
      try {
        // 잠깐의 실패일 수 있어 한 번 더 읽는다. 이미 포기했으면 읽지 않는다
        const raw = await withLimit(LIMIT_MS, limit, () =>
          read().catch((error: unknown) => (signal.aborted ? Promise.reject(error) : read())),
        );
        return (current = parse(raw));
      } catch {
        closed = true;
        return (current = parse(undefined));
      }
    },
    update(change) {
      // 앞의 쓰기가 끝난 뒤에 써야 부른 순서대로 남는다
      const result = last.then(() => write(change));
      last = result;
      return result;
    },
  };
}
