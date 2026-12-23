import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSave, type SaveData } from "../src/storage/save";
import { createStore, indexedDbBackend } from "../src/storage/store";

const withWallet = (wallet: number): SaveData => ({ ...createSave(), wallet });

function memoryBackend() {
  let stored: unknown;
  return {
    read: async (): Promise<unknown> => stored,
    write: async (value: SaveData) => {
      stored = structuredClone(value);
    },
  };
}

describe("createStore", () => {
  it("저장한 값을 새 store가 읽는다", async () => {
    const backend = memoryBackend();

    expect(await createStore(backend).save(withWallet(7))).toBe(true);
    expect(await createStore(backend).load()).toEqual(withWallet(7));
  });

  it("깨진 값은 검사해서 돌려준다", async () => {
    const backend = { ...memoryBackend(), read: async () => ({ version: 1, wallet: -1 }) };

    expect(await createStore(backend).load()).toEqual(createSave());
  });

  it("읽기가 실패하면 기본값", async () => {
    const backend = { ...memoryBackend(), read: () => Promise.reject(new Error("막힘")) };

    expect(await createStore(backend).load()).toEqual(createSave());
  });

  it("읽기가 두 번 실패하면 그 뒤로는 저장하지 않는다", async () => {
    const memory = memoryBackend();
    await memory.write(withWallet(50));
    let failures = 2;
    const write = vi.fn(memory.write);
    const store = createStore({
      read: () => (failures-- > 0 ? Promise.reject(new Error("막힘")) : memory.read()),
      write,
    });

    expect(await store.load()).toEqual(createSave());
    expect(await store.save(withWallet(1))).toBe(false);
    expect(write).not.toHaveBeenCalled();
    expect(await memory.read()).toEqual(withWallet(50));
  });

  it("읽기가 한 번만 실패하면 다시 읽고, 저장도 된다", async () => {
    const memory = memoryBackend();
    await memory.write(withWallet(50));
    let failures = 1;
    const store = createStore({
      read: () => (failures-- > 0 ? Promise.reject(new Error("막힘")) : memory.read()),
      write: memory.write,
    });

    expect(await store.load()).toEqual(withWallet(50));
    expect(await store.save(withWallet(60))).toBe(true);
    expect(await memory.read()).toEqual(withWallet(60));
  });

  it("쓰기가 실패하면 false이고, 다음 저장은 된다", async () => {
    const memory = memoryBackend();
    let fail = true;
    const store = createStore({
      read: memory.read,
      write: (value) => {
        // 거부가 아니라 바로 던져도 같아야 한다
        if (fail) throw new Error("가득 참");
        return memory.write(value);
      },
    });

    expect(await store.save(withWallet(1))).toBe(false);
    fail = false;
    expect(await store.save(withWallet(2))).toBe(true);
    expect(await store.load()).toEqual(withWallet(2));
  });

  it("먼저 부른 쓰기가 늦게 끝나도 마지막 값이 남는다", async () => {
    const memory = memoryBackend();
    const delays = [20, 0];
    const store = createStore({
      read: memory.read,
      write: async (value) => {
        const delay = delays.shift()!;
        await new Promise((resolve) => setTimeout(resolve, delay));
        await memory.write(value);
      },
    });

    await Promise.all([store.save(withWallet(1)), store.save(withWallet(2))]);

    expect(await store.load()).toEqual(withWallet(2));
  });
});

describe("답하지 않는 저장소", () => {
  const never = () => new Promise<never>(() => {});
  /** 끝났으면 그 값, 아직이면 "기다림" */
  const settledAfter = async <T>(promise: Promise<T>, ms: number) => {
    let settled: T | "기다림" = "기다림";
    void promise.then((value) => (settled = value));
    await vi.advanceTimersByTimeAsync(ms);
    return settled;
  };

  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("읽기가 3초 안에 안 끝나면 다시 읽지 않고 기본값, 그 뒤로는 저장하지 않는다", async () => {
    const read = vi.fn(never);
    const write = vi.fn(async () => {});
    const store = createStore({ read, write });
    const loading = store.load();

    expect(await settledAfter(loading, 2900)).toBe("기다림");
    expect(await settledAfter(loading, 200)).toEqual(createSave());
    expect(read).toHaveBeenCalledTimes(1);
    expect(await store.save(withWallet(1))).toBe(false);
    expect(write).not.toHaveBeenCalled();
  });

  it("한 번 실패하고 다시 읽어도 합쳐서 3초까지만 기다린다", async () => {
    const read = vi.fn(never).mockImplementationOnce(async () => {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      throw new Error("막힘");
    });
    const loading = createStore({ read, write: never }).load();

    expect(await settledAfter(loading, 3100)).toEqual(createSave());
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("포기한 뒤에 늦게 실패한 읽기는 다시 읽지 않는다", async () => {
    const read = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 4000));
      throw new Error("막힘");
    });
    const loading = createStore({ read, write: never }).load();

    expect(await settledAfter(loading, 5000)).toEqual(createSave());
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("쓰기가 3초 안에 안 끝나면 false이고, 기다리던 저장과 다음 저장도 쓰지 않고 바로 false", async () => {
    const write = vi.fn(never);
    const store = createStore({ read: never, write });
    const first = store.save(withWallet(1));
    const queued = store.save(withWallet(2));

    expect(await settledAfter(first, 2900)).toBe("기다림");
    expect(await settledAfter(first, 200)).toBe(false);
    expect(await settledAfter(queued, 0)).toBe(false);
    expect(await settledAfter(store.save(withWallet(3)), 0)).toBe(false);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("제때 끝난 쓰기는 나중에도 막히지 않는다", async () => {
    const store = createStore(memoryBackend());

    expect(await store.save(withWallet(1))).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await store.save(withWallet(2))).toBe(true);
    expect(await store.load()).toEqual(withWallet(2));
  });

  it("포기한 뒤 늦게 열린 연결은 쓰지 않고 닫는다", async () => {
    const db = { close: vi.fn(), transaction: vi.fn() };
    const request: { result: typeof db; onsuccess?: () => void } = { result: db };
    vi.stubGlobal("indexedDB", { open: () => request });
    const saving = createStore(indexedDbBackend()).save(withWallet(1));

    expect(await settledAfter(saving, 3100)).toBe(false);
    request.onsuccess!();
    await vi.advanceTimersByTimeAsync(0);
    vi.unstubAllGlobals();
    expect(db.close).toHaveBeenCalledTimes(1);
    expect(db.transaction).not.toHaveBeenCalled();
  });
});

describe("indexedDbBackend", () => {
  afterEach(() => vi.unstubAllGlobals());
  const { signal } = new AbortController();

  it("indexedDB가 없으면 거부한다", async () => {
    vi.stubGlobal("indexedDB", undefined);

    await expect(indexedDbBackend().read(signal)).rejects.toThrow();
    await expect(indexedDbBackend().write(createSave(), signal)).rejects.toThrow();
  });

  it("열기가 던지면 거부한다", async () => {
    vi.stubGlobal("indexedDB", {
      open: () => {
        throw new Error("사생활 보호 모드");
      },
    });

    await expect(indexedDbBackend().read(signal)).rejects.toThrow("사생활 보호 모드");
  });
});
