// Penyimpanan bookmark ada di akun: lihat services/bookmarks.ts.

// Extract chapter number from chapter title
export const extractChapterNumber = (title: string): number => {
  // Handle various formats: "Chapter 1", "Ch 1", "Chapter 1: Title", etc.
  const patterns = [
    /chapter\s*(\d+)/i,
    /ch\.?\s*(\d+)/i,
    /(\d+)(?:\s*|$)/,
  ];
  
  for (const pattern of patterns) {
    const match = title.match(pattern);
    if (match) {
      return parseInt(match[1], 10);
    }
  }
  
  return 0;
};