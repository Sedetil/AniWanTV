import { startTransition, useEffect, useState } from "react";

let loaded = false;

/**
 * Isi yang belum terlihat saat web baru dibuka: disusun setelah bagian atasnya tampil, supaya HP
 * tidak tersendat. Setelah itu (pindah halaman, tombol kembali) langsung disusun seperti biasa.
 */
const AfterFirstPaint = ({ children }: { children: React.ReactNode }) => {
  const [ready, setReady] = useState(loaded);
  useEffect(() => {
    loaded = true;
    const timer = setTimeout(() => startTransition(() => setReady(true)), 50);
    return () => clearTimeout(timer);
  }, []);
  return ready ? <>{children}</> : null;
};

export default AfterFirstPaint;
