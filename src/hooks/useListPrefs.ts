import { useCallback, useState } from "react";

export type ListKind = "anime" | "comic";
export interface ListPrefs {
  layout: "list" | "grid";
  newestFirst: boolean;
}

const KEY = (kind: ListKind) => `aniwan.listPrefs.${kind}`;
const DEFAULTS: Record<ListKind, ListPrefs> = {
  anime: { layout: "list", newestFirst: false },
  comic: { layout: "list", newestFirst: true },
};

function read(kind: ListKind): ListPrefs {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY(kind)) || "{}") as Partial<ListPrefs> | null;
    return {
      layout: saved?.layout === "grid" || saved?.layout === "list" ? saved.layout : DEFAULTS[kind].layout,
      newestFirst: typeof saved?.newestFirst === "boolean" ? saved.newestFirst : DEFAULTS[kind].newestFirst,
    };
  } catch {
    return DEFAULTS[kind];
  }
}

/**
 * Tampilan (list/grid) dan urutan daftar episode atau chapter. Diingat di browser
 * ini untuk semua judul, terpisah antara anime dan komik (sama dengan aplikasi).
 */
export function useListPrefs(kind: ListKind) {
  const [prefs, setPrefs] = useState(() => read(kind));
  const update = useCallback(
    (change: Partial<ListPrefs>) =>
      setPrefs((old) => {
        const next = { ...old, ...change };
        try {
          localStorage.setItem(KEY(kind), JSON.stringify(next));
        } catch {
          // mode privat: berlaku sampai halaman ditutup
        }
        return next;
      }),
    [kind]
  );
  return { ...prefs, update };
}
