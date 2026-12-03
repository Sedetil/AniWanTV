# Solusi CORS Error

## 🔴 Masalah

Error yang terjadi:
```
Access to fetch at 'https://ani-me.web.id/api/v2/hianime/home' from origin 'http://localhost:8080' 
has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
```

## ✅ Solusi yang Diterapkan

### 1. **Vite Proxy Configuration**

Menambahkan proxy di `vite.config.ts` untuk mengatasi CORS saat development:

```typescript
server: {
  proxy: {
    '/api/v2/hianime': {
      target: 'https://ani-me.web.id',
      changeOrigin: true,
      secure: false,
    },
    '/api/animexin': {
      target: 'https://ani-me.web.id',
      changeOrigin: true,
      secure: false,
      rewrite: (path) => path.replace(/^\/api\/animexin/, '/animexin'),
    },
  },
}
```

### 2. **Dynamic API Base URL**

Update `src/api/animeApi.ts` untuk menggunakan proxy saat development:

```typescript
const API_BASE_URL = import.meta.env.DEV 
  ? "" // Gunakan proxy Vite saat development
  : "https://ani-me.web.id"; // Gunakan URL langsung saat production
```

### 3. **Graceful Error Handling**

Menambahkan error handling untuk endpoint yang tidak tersedia (404):

```typescript
if (response.status === 404) {
  console.warn("Endpoint not available");
  return []; // Return empty data instead of throwing error
}
```

## 🚀 Cara Menggunakan

### Development (localhost)

1. **Restart development server** setelah mengubah `vite.config.ts`:
   ```bash
   npm run dev
   ```

2. API akan otomatis menggunakan proxy lokal
3. Tidak ada CORS error karena request dari `localhost:8080` ke `localhost:8080/api/...`

### Production

1. Build aplikasi:
   ```bash
   npm run build
   ```

2. API akan menggunakan URL langsung `https://ani-me.web.id`
3. Pastikan server production memiliki CORS header yang benar

## 📊 Endpoint Status

### ✅ Tersedia (Working)
- `/api/v2/hianime/home` - Home page data
- `/api/v2/hianime/category/*` - Category animes
- `/api/v2/hianime/search` - Search anime
- `/api/v2/hianime/anime/{id}` - Anime details
- `/api/v2/hianime/episode/*` - Episode data

### ❌ Tidak Tersedia (404)
- `/latest-comics` - Latest comics
- `/popular-comics` - Popular comics
- `/animexin/popular-today` - Donghua popular today

**Solusi**: Endpoint yang tidak tersedia akan return empty array `[]` tanpa error.

## 🔧 Troubleshooting

### Jika masih ada CORS error:

1. **Clear browser cache**:
   - Chrome: `Ctrl + Shift + Delete`
   - Firefox: `Ctrl + Shift + Delete`

2. **Hard reload**:
   - `Ctrl + F5` atau `Ctrl + Shift + R`

3. **Restart dev server**:
   ```bash
   # Stop server (Ctrl + C)
   npm run dev
   ```

4. **Check console**:
   - Pastikan request ke `/api/v2/hianime/...` bukan `https://ani-me.web.id/api/...`
   - Jika masih ke `https://ani-me.web.id`, berarti proxy belum aktif

### Jika endpoint 404:

Endpoint yang return 404 akan otomatis return empty data. Tidak perlu action tambahan.

## 📝 Catatan Penting

1. **Development**: Proxy hanya bekerja di development mode (`npm run dev`)
2. **Production**: Pastikan deploy ke platform yang support CORS atau gunakan proxy server
3. **API Changes**: Jika API endpoint berubah, update `vite.config.ts` dan `animeApi.ts`

## 🌐 Deployment Options

### Option 1: Vercel (Recommended)
Vercel otomatis handle CORS dengan `vercel.json`:

```json
{
  "rewrites": [
    {
      "source": "/api/v2/hianime/:path*",
      "destination": "https://ani-me.web.id/api/v2/hianime/:path*"
    }
  ]
}
```

### Option 2: Netlify
Gunakan `_redirects` file:

```
/api/v2/hianime/*  https://ani-me.web.id/api/v2/hianime/:splat  200
```

### Option 3: Custom Server
Deploy dengan Express.js proxy atau Nginx reverse proxy.

## 📚 Resources

- [Vite Proxy Documentation](https://vitejs.dev/config/server-options.html#server-proxy)
- [CORS Explained](https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS)
- [Vercel Rewrites](https://vercel.com/docs/concepts/projects/project-configuration#rewrites)
