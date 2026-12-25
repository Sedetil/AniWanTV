import japanFlag from "@/assets/images/japan-flag.png";
import koreaFlag from "@/assets/images/korea-flag.png";
import chinaFlag from "@/assets/images/china-flag.png";

/** Jenis komik → bendera negara asalnya. Jenis lain ("Unknown") tidak punya bendera. */
export const COMIC_FLAGS: Record<string, string> = { Manga: japanFlag, Manhwa: koreaFlag, Manhua: chinaFlag };

/** Nilai kosong dari sumber ("N/A", "Unknown") dianggap tidak ada. */
export const known = (value?: string | null) => (value && value !== "N/A" && value !== "Unknown" ? value : null);

/**
 * Info yang hanya ada di daftar komik, tidak di data detail. Dititipkan kartu lewat state tautan,
 * jadi tidak ada bila halaman detail dibuka langsung dari alamatnya.
 */
export interface ComicListInfo {
  colored?: boolean;
  hot?: boolean;
  rank?: string;
}
