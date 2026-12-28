import { startTransition } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { registerServiceWorker } from './lib/pwa'

const root = document.getElementById("root")!;

/**
 * Beranda sudah berisi banner pertama (api/home.ts). Tunggu gambarnya tampil dulu, karena
 * menyusun halaman dengan React menahan layar beberapa ratus milidetik di HP. Paling lama 1,5 detik.
 */
const bannerPainted = () =>
  new Promise<void>((resolve) => {
    const image = root.querySelector<HTMLImageElement>("[data-hero-shell] picture img");
    if (!image) return resolve();
    setTimeout(resolve, 1500);
    if (PerformanceObserver.supportedEntryTypes?.includes("largest-contentful-paint")) {
      // Browser melaporkan gambar ini setelah benar-benar tampil di layar.
      new PerformanceObserver((list, observer) => {
        if (!list.getEntries().some((entry) => (entry as PerformanceEntry & { element?: Element }).element === image)) return;
        observer.disconnect();
        resolve();
      }).observe({ type: "largest-contentful-paint", buffered: true });
    } else {
      image.decode().catch(() => {}).then(() => requestAnimationFrame(() => setTimeout(resolve)));
    }
  });

// startTransition: halaman disusun sedikit demi sedikit, sentuhan pengunjung tetap ditanggapi.
void bannerPainted().then(() => {
  const app = createRoot(root);
  startTransition(() => app.render(<App />));
});

registerServiceWorker();
