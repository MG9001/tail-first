import {
  createPack,
  mergePacks,
  newId,
  parseRegular,
  putRegular,
  putSecretName,
  removeRegular,
  type Checked,
  type Regular,
  type RegularPack,
} from "./core/pack";
import { exportPack, readPackFile } from "./storage/packFile";
import { createPackStore, indexedDbBackend } from "./storage/store";
import {
  showDeleteRegular,
  showEditRegular,
  showImport,
  showMemoryCard,
  showNotebook,
  showSecretName,
} from "./ui/notebookScreens";
import { shareFile } from "./ui/shareFile";

export interface Notebook {
  readonly pack: RegularPack;
  load(): Promise<void>;
  open(): void;
}

const NOT_SAVED = "수첩을 저장하지 못했어요. 게임을 닫으면 바뀐 내용이 사라져요";

/** 단골 수첩의 화면 흐름과 저장. notice는 수첩을 열 때마다 보일 안내다. */
export function createNotebook(p: {
  notice: string | null;
  onClose(): void;
  /** 이 단골에게 지금까지 준 딱 좋은 붕어빵 수 */
  perfectOf(id: string): number;
  /** 단골이 지워졌을 때 남은 단골의 번호를 알린다 */
  onRemoved(remaining: readonly string[]): void;
}): Notebook {
  const store = createPackStore(indexedDbBackend<RegularPack>("pack"));
  let pack = createPack();

  /** 저장된 최신 수첩을 바꾼다. 다른 창이 먼저 바꿔서 안 되면 그대로 두고 이유를 보인다. */
  const change = async (next: (saved: RegularPack) => Checked<RegularPack>): Promise<void> => {
    let reason: string | null = null;
    let removed = false;
    const { data, saved } = await store.update((before) => {
      const result = next(before);
      reason = result.ok ? null : result.reason;
      if (!result.ok) return before;
      const ids = new Set(result.value.regulars.map(({ id }) => id));
      removed = before.regulars.some(({ id }) => !ids.has(id));
      return result.value;
    });
    pack = data;
    if (removed && saved) p.onRemoved(pack.regulars.map(({ id }) => id));
    open(reason ?? (saved ? p.notice : NOT_SAVED));
  };

  const edit = (regular: Regular | null): void => {
    showEditRegular({
      id: regular?.id ?? newId(crypto.getRandomValues(new Uint8Array(16))),
      regular,
      secretName: pack.secretFillingName,
      onSave: (raw) => {
        const result = parseRegular(raw);
        if (!result.ok) return result.reason;
        void change((saved) => putRegular(saved, result.value));
        return null;
      },
      onCancel: () => open(),
      onDelete: () => {
        if (regular === null) return;
        showDeleteRegular({
          name: regular.name,
          onCancel: () => edit(regular),
          onDelete: () =>
            void change((saved) => ({ ok: true, value: removeRegular(saved, regular.id) })),
        });
      },
    });
  };

  const secretName = (): void => {
    showSecretName({
      name: pack.secretFillingName ?? "",
      onSave: (name) => {
        const result = putSecretName(pack, name);
        if (!result.ok) return result.reason;
        void change((saved) => putSecretName(saved, name));
        return null;
      },
      onCancel: () => open(),
    });
  };

  const importFile = async (file: File): Promise<void> => {
    const result = await readPackFile(file);
    if (!result.ok) return open(`${result.reason}. 지금 수첩은 그대로예요`);
    const incoming = result.value;
    showImport({
      mine: pack,
      incoming,
      onMerge: () => void change((saved) => mergePacks(saved, incoming)),
      onReplace: () => void change(() => ({ ok: true, value: incoming })),
      onCancel: () => open(),
    });
  };

  const open = (message: string | null = p.notice): void => {
    showNotebook({
      pack,
      message,
      perfectOf: p.perfectOf,
      onCard: (regular) =>
        showMemoryCard({ regular, perfects: p.perfectOf(regular.id), onClose: () => open() }),
      onAdd: () => edit(null),
      onEdit: edit,
      onSecretName: secretName,
      onExport: () => void shareFile(exportPack(pack, new Date())),
      onFile: (file) => void importFile(file),
      onClose: p.onClose,
    });
  };

  return {
    get pack() {
      return pack;
    },
    async load() {
      pack = await store.load();
    },
    open: () => open(),
  };
}
