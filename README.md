# Beril, Beni Seviyor Musun? 💗

Beril için hazırlanmış, tek sayfalık romantik bir sürpriz. React + Vite + Tailwind + TypeScript ile geliştirildi; harici görsel bağımlılığı yok, müzik ve tüm görseller proje içinde.

## Özellikler

- **Tamamen Türkçe** ve doğrudan Beril'e hitap eden içerik
- **3 değiştirilebilir tema:** Pembe Rüya, Yıldızlı Gece, Altın Şafak (seçim tarayıcıda saklanır)
- Arka planda süzülen **"Beril"** yazıları, aurora ışıkları, bokeh, kalpler ve parıltılar
- "Hayır" bastıkça büyüyen "Evet" ve kart içinde kaçan "Hayır" butonu (mobil uyumlu)
- Kutlama ekranı: canvas ile konfeti + kalp yağmuru, "Kutlamayı Tekrarla" ve "Başa Dön"
- Arka plan müziği: `public/music.mp3`, sağ üstten aç/kapat, ilk etkileşimde otomatik başlatma, döngü, yumuşak ses seviyesi
- Mobil ve masaüstü optimization, `prefers-reduced-motion` desteği

## Yerel çalıştırma

```bash
pnpm install
pnpm dev
```

Üretim derlemesi ve kontrol:

```bash
pnpm build
pnpm lint
```

## GitHub Pages'e Yayınlama

Proje **göreli yollar** (`base: "./"`) ve `.nojekyll` ile hazırlandığı için repo adı ne olursa olsun çalışır.

### Yöntem 1 — Otomatik (önerilen)

1. GitHub'da yeni bir repo oluştur ve bu dosyaları `main` dalına yükle.
2. Repo → **Settings → Pages → Build and deployment** bölümünde **Source: GitHub Actions** seç.
3. `.github/workflows/deploy.yml` her `push`'ta otomatik derleyip yayınlar.
4. Link: `https://<kullanici>.github.io/<repo-adi>/`

### Yöntem 2 — `gh-pages` dalı ile

```bash
pnpm install
pnpm deploy
```

Ardından **Settings → Pages → Source: Deploy from a branch → `gh-pages` / `/ (root)`** seç.

## Müziği Değiştirme

`public/music.mp3` dosyasını kendi MP3 dosyanla değiştirmen yeterli. Dosya yoksa uygulama sessizce ve hatasız devam eder.

## Klasörler

- `src/App.tsx` — tüm etkileşim, içerik, müzik, kutlama ve tema mantığı
- `src/index.css` — tema değişkenleri, arka plan katmanları ve animasyonlar
- `index.html` — Türkçe başlık ve meta bilgileri
- `public/music.mp3`, `public/favicon.svg`, `public/.nojekyll` — statik dosyalar
- `.github/workflows/deploy.yml` — otomatik GitHub Pages yayını

Beril için sevgiyle hazırlandı. 💌
