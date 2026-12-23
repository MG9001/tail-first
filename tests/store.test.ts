import { afterEach, describe, expect, it, vi } from "vitest";
import { createSave, type SaveData } from "../src/storage/save";
import { createStore, indexedDbBackend, type SaveBackend } from "../src/storage/store";

const withWallet = (wallet: number): SaveData => ({ ...createSave(), wallet });

function memoryBackend(): SaveBackend {
  let stored: unknown;
  return {
    read: async () => stored,
    write: async (value) => {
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

describe("indexedDbBackend", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("indexedDB가 없으면 거부한다", async () => {
    vi.stubGlobal("indexedDB", undefined);

    await expect(indexedDbBackend().read()).rejects.toThrow();
    await expect(indexedDbBackend().write(createSave())).rejects.toThrow();
  });

  it("열기가 던지면 거부한다", async () => {
    vi.stubGlobal("indexedDB", {
      open: () => {
        throw new Error("사생활 보호 모드");
      },
    });

    await expect(indexedDbBackend().read()).rejects.toThrow("사생활 보호 모드");
  });
});
