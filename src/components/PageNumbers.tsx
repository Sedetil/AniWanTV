import { Button } from "@/components/ui/button";

interface PageNumbersProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}

/** Halaman yang ditampilkan: 1 … (sekitar halaman aktif ±2) … terakhir. */
const pageList = (current: number, total: number): (number | "...")[] => {
  const pages: (number | "...")[] = [1];
  const start = Math.max(2, current - 2);
  const end = Math.min(total - 1, current + 2);
  if (start > 2) pages.push("...");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push("...");
  if (total > 1) pages.push(total);
  return pages;
};

/** Pagination bernomor di bawah daftar (gaya halaman Komik Terbaru). */
const PageNumbers = ({ currentPage, totalPages, onPageChange, disabled = false }: PageNumbersProps) => {
  if (totalPages <= 1) return null;
  const go = (page: number) => {
    if (page >= 1 && page <= totalPages && page !== currentPage) onPageChange(page);
  };
  const buttonClass = "text-xs sm:text-sm px-2 py-1 sm:px-3 sm:py-1";

  return (
    <div>
      <div className="flex flex-wrap justify-center items-center gap-1 sm:gap-2 mt-6 sm:mt-8">
        {currentPage > 1 && (
          <Button onClick={() => go(currentPage - 1)} disabled={disabled} variant="outline" size="sm" className={buttonClass}>
            &lt; Sebelumnya
          </Button>
        )}
        {pageList(currentPage, totalPages).map((page, index) =>
          page === "..." ? (
            <span key={`ellipsis-${index}`} className="mx-1">
              ...
            </span>
          ) : (
            <Button
              key={`page-${page}`}
              onClick={() => go(page)}
              disabled={disabled}
              variant={page === currentPage ? "default" : "outline"}
              size="sm"
              className={`min-w-6 sm:min-w-8 ${buttonClass}`}
            >
              {page}
            </Button>
          )
        )}
        {currentPage < totalPages && (
          <Button onClick={() => go(currentPage + 1)} disabled={disabled} variant="outline" size="sm" className={buttonClass}>
            Berikutnya &gt;
          </Button>
        )}
      </div>
      <div className="text-center text-xs sm:text-sm text-muted-foreground mt-3 sm:mt-4">
        Halaman {currentPage} dari {totalPages}
      </div>
    </div>
  );
};

export default PageNumbers;
