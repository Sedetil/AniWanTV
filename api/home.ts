/**
 * Halaman beranda dari Vercel: app.html hasil build + data beranda + banner pertama.
 * Tanpa ini browser harus menunggu JavaScript/data dulu sebelum tahu gambar banner yang diminta.
 * Hasilnya disimpan CDN Vercel; salinan lama tetap dikirim selagi yang baru disiapkan, dan web
 * meminta ulang datanya sendiri bila sudah lewat 5 menit (src/lib/embeddedHome.ts).
 *
 * Susunan bannernya mengikuti Carousel3D.tsx, alamat gambarnya src/lib/images.ts.
 */
// Variabel dan cadangannya sama dengan src/api/client.ts.
declare const process: { env: Record<string, string | undefined> };
const API_BASE_URL = (process.env.VITE_API_BASE_URL || "https://ani-me.web.id").replace(/\/+$/, "");
const HOME_API = `${API_BASE_URL}/api/v2/hianime/home`;

interface Spotlight {
  id: string;
  name: string;
  poster: string;
  type?: string;
  episodes?: { sub?: number; dub?: number };
  otherInfo?: string[];
}

const escapeHtml = (value: string) =>
  value
    // Data sumber kadang sudah berisi entitas (&#039;), jangan sampai menjadi ganda.
    .replace(/&(?!(?:#\d+|#x[\da-f]+|[a-z]+);)/gi, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const resized = (url: string, width: number) =>
  escapeHtml(`https://wsrv.nl/?url=${encodeURIComponent(url)}&w=${width}&we&output=webp&q=75`);

const heroImage = (url: string, width: number) => {
  const path = url.match(/^https:\/\/cdn\.anipixcdn\.co\/([\w./-]+)$/)?.[1];
  return path ? `/hero/${width}/${path}` : resized(url, width);
};

const fade = (stops: string) =>
  `-webkit-mask-image:linear-gradient(to bottom,${stops});mask-image:linear-gradient(to bottom,${stops})`;

function banner(item: Spotlight): string {
  const info = item.otherInfo ?? [];
  const rating = info.find((value) => /^\d(?:\.\d+)?$|^10$/.test(value));
  const year = info.map((value) => value.match(/\b(?:19|20)\d{2}\b/)?.[0]).find(Boolean);
  const episodes = item.episodes?.sub || item.episodes?.dub;
  const facts = [rating && `★ ${rating}`, year, item.type, episodes && `${episodes} episode`].filter(Boolean) as string[];
  const blur = `<img alt="" src="${resized(item.poster, 64)}" class="absolute inset-0 h-full w-full scale-110 object-cover object-[center_22%] blur-3xl saturate-150">`;
  const sharp = heroImage(item.poster, 1080);
  return (
    `<div data-hero-shell>` +
    `<div aria-hidden="true" class="pointer-events-none fixed inset-0 -z-10 overflow-hidden" style="background-color:rgb(48,22,24)">${blur}<div class="absolute inset-0 bg-background/80 dark:bg-black/60"></div></div>` +
    `<div class="relative h-[78vh] min-h-[480px] w-full overflow-hidden md:h-[86vh]">` +
    `<div class="absolute inset-0" style="${fade("black 68%,rgba(0,0,0,.6) 84%,transparent 100%")}">${blur}<div class="absolute inset-0 bg-black/60"></div></div>` +
    `<div class="absolute inset-0" style="${fade("black 40%,rgba(0,0,0,.75) 55%,rgba(0,0,0,.3) 72%,transparent 88%")}">` +
    `<picture><source media="(min-width:768px)" srcset="${heroImage(item.poster, 1600)}"><img alt="" fetchpriority="high" src="${sharp}" class="absolute inset-0 h-full w-full object-cover object-[center_22%]"></picture></div>` +
    `<div class="absolute inset-0" style="background:linear-gradient(to right,rgba(0,0,0,.6) 0%,rgba(0,0,0,.25) 40%,transparent 65%),linear-gradient(to bottom,rgba(0,0,0,.35),transparent 20%);${fade("black 60%,transparent 100%")}"></div>` +
    `<div class="absolute inset-0 md:hidden" style="background:linear-gradient(to top,transparent 0%,rgba(0,0,0,.55) 18%,rgba(0,0,0,.5) 45%,transparent 72%)"></div>` +
    `<div class="relative z-10 container mx-auto flex h-full items-end justify-between gap-10 px-4 pb-20 md:px-16 md:pb-28"><div class="min-w-0 max-w-xl text-white [text-shadow:0_1px_10px_rgba(0,0,0,0.55)]">` +
    `<h1 class="mb-3 line-clamp-2 text-3xl font-extrabold leading-tight drop-shadow-lg md:line-clamp-3 md:text-5xl md:leading-tight">${escapeHtml(item.name)}</h1>` +
    `<div class="mb-3 flex flex-wrap items-center gap-y-1 text-sm font-semibold text-white/85 md:text-base">${facts
      .map((fact, i) => `<span class="flex items-center">${i ? '<span class="mx-3 h-4 w-px bg-white/35"></span>' : ""}${escapeHtml(fact)}</span>`)
      .join("")}</div>` +
    `<div class="mb-6 animate-pulse" aria-hidden="true"><div class="mb-3 h-6 w-56 rounded-full bg-white/15"></div><div class="h-[2.875rem] w-full rounded-md bg-white/15 md:h-[3.25rem]"></div></div>` +
    `<a href="/anime/${encodeURIComponent(item.id)}" class="inline-flex h-12 items-center gap-2 rounded-full bg-white [text-shadow:none] px-6 text-sm font-bold text-black shadow-lg transition-transform hover:scale-[1.03] md:h-14 md:px-7 md:text-base">` +
    `<svg class="h-5 w-5 fill-current" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>Tonton sekarang</a>` +
    `</div></div></div></div>` +
    // Service worker menyimpan halaman ini untuk dibuka saat offline, juga di alamat lain.
    `<script>if(location.pathname!=="/")document.querySelector("[data-hero-shell]").remove()</script>`
  );
}

/**
 * Di jaringan lambat, JavaScript berebut jalur dengan gambar banner. Unduh JavaScript begitu gambarnya
 * selesai (atau gagal), paling lambat 2 detik setelah halaman dibuka.
 */
function scriptAfterBanner(html: string): string {
  const tag = html.match(/<script type="module" crossorigin src="(\/assets\/[^"]+\.js)"><\/script>/);
  if (!tag) return html;
  const loader =
    "<script>(function(){var done,img=document.querySelector('[data-hero-shell] picture img');" +
    "function go(){if(done)return;done=1;var s=document.createElement('script');s.type='module';s.crossOrigin='';" +
    `s.src=${JSON.stringify(tag[1])};document.head.appendChild(s)}` +
    "if(!img||img.complete)return go();img.onload=img.onerror=go;setTimeout(go,2000)})()</script>";
  return html.replace(tag[0], "").replace("</body>", () => `${loader}</body>`);
}

async function getText(url: string, timeout: number): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  return response.text();
}

/** app.html dengan CSS di dalamnya, supaya browser tidak perlu permintaan lagi sebelum menggambar. */
async function loadPage(origin: string): Promise<string> {
  const html = await getText(`${origin}/app.html`, 5000);
  // Alamat khusus tiap deploy dikunci Vercel: jawabannya halaman login berstatus 200.
  if (!html.includes('<div id="root"></div>')) throw new Error(`${origin}/app.html bukan halaman web ini`);
  const link = html.match(/<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/);
  if (!link) return html;
  try {
    const css = await getText(origin + link[1], 5000);
    return html.replace(link[0], () => `<style>${css}</style>`);
  } catch {
    return html;
  }
}

/** Disimpan per alamat, supaya kegagalan di satu alamat tidak terbawa ke alamat lain. */
const pages = new Map<string, Promise<string>>();

function getPage(request: Request): Promise<string> {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const origin = host ? `https://${host}` : new URL(request.url).origin;
  const known = pages.get(origin);
  if (known) return known;
  const loading = loadPage(origin);
  pages.set(origin, loading);
  loading.catch(() => pages.delete(origin));
  return loading;
}

async function loadHome(): Promise<{ data: { spotlightAnimes: Spotlight[] } } | null> {
  try {
    const json = JSON.parse(await getText(HOME_API, 6000));
    return json?.data?.spotlightAnimes?.[0]?.name ? json : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request): Promise<Response> {
  const page = getPage(request);
  const home = loadHome();
  let html: string;
  try {
    html = await page;
  } catch {
    return new Response(
      '<!DOCTYPE html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>AniWanTV</title><body style="font-family:sans-serif;text-align:center;padding:30vh 24px"><p>Halaman gagal dimuat.</p><a href="/">Muat ulang</a></body></html>',
      { status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } }
    );
  }
  const json = await home;
  if (json) {
    const first = json.data.spotlightAnimes[0];
    // "<" di dalam data tidak boleh menutup tag script.
    const embedded = JSON.stringify({ at: Date.now(), json }).replace(/</g, "\\u003c");
    // Poster tegak disusun berbeda di layar lebar, jadi menunggu React.
    const shell = /^https?:/.test(first.poster) && !first.poster.includes("/thumbnail/") ? banner(first) : "";
    html = html
      .replace("<!--home-data-->", () => `<script>window.__aniwanHomeData=${embedded}</script>`)
      .replace('<div id="root"></div>', () => `<div id="root">${shell}</div>`);
    if (shell) html = scriptAfterBanner(html);
  }
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
      // Tanpa data beranda (backend sedang mati) hanya disimpan sebentar.
      "vercel-cdn-cache-control": json ? "s-maxage=300, stale-while-revalidate=86400" : "s-maxage=10",
    },
  });
}
