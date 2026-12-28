/** Judul asli episode: "Episode 5: Asta" → "Asta"; "Episode 5" → "" (belum ada judul). */
export const episodeName = (title: string | undefined, number: number): string => {
  const text = (title ?? "").trim();
  const rest = text.match(/^Episode\s+(\d+(?:\.\d+)?)(?:\s*[:\-–]\s*(.+))?$/i);
  return rest && Number(rest[1]) === number ? rest[2] ?? "" : text;
};
