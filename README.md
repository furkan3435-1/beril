# Beril, Beni Seviyor Musun?

Beril için hazırlanmış tek sayfalık bir sürpriz. React + Vite + Tailwind + TypeScript.

## Özellikler

- Arka planda `public/eyes.jpg` üzerine kurulu göz katmanı: yumuşak geçişli parlak görüntü, parallax, dokunma/kaydırma tepkisi ve "Hayır" sayısına bağlı çok ince gerilim (`prefers-reduced-motion` destekli)
- 24 Aralık 2026, 21.32 (`+03:00`) baz alınarak saniyelik canlı tanışma sayacı
- Samimi Türkçe "Hayır" notları, sınırlar içinde kalan ve mobilde tıklanabilir kalan kaçan "Hayır" düğmesi
- "Evet" ekranı: tanışma sayacı, zaman kapsülü (saati gelince açılan not), buluşma gününü/saatini (ve isteğe bağlı yeri) Beril'in seçip `.ics` takvim dosyası indirmesi, bağlantı kopyalama, soruyu tekrar gösterme ve "Sadece gözleri izle" modu
- `public/music.mp3` arka plan müziği: ilk etkileşimde başlama, aç/kapat, ses seviyesi ve durum göstergesi

## Yerel çalıştırma

```bash
pnpm install
pnpm dev
```

Kontrol ve üretim derlemesi:

```bash
pnpm exec tsc --noEmit
pnpm run build
```

## GitHub Pages'e Yayınlama

Proje göreli yollar (`base: "./"`) ve `.nojekyll` ile hazırlandığı için repo adı ne olursa olsun çalışır.

### Yöntem 1 — Otomatik (önerilen)

1. Dosyaları GitHub reposunun `main` dalına yükle.
2. Repo → **Settings → Pages → Build and deployment** bölümünde **Source: GitHub Actions** seç.
3. `.github/workflows/deploy.yml` her push'ta otomatik derleyip yayınlar.

### Yöntem 2 — `gh-pages` dalı ile

```bash
pnpm install
pnpm deploy
```

Ardından **Settings → Pages → Source: Deploy from a branch → `gh-pages` / `/ (root)`** seç.

## Dosyaları Değiştirme

- Göz görselini değiştirmek için `public/eyes.jpg` dosyasını değiştir.
- Müziği değiştirmek için `public/music.mp3` dosyasını değiştir.
- Tanışma tarihini değiştirmek için `src/components/MeetCounter.tsx` içindeki `MET_AT_ISO` sabitini güncelle.
- Buluşma takvimindeki önerilen ilk tarih (`DEFAULT_MEETING_LOCAL`), süre (`MEETING_DURATION_MINUTES`) ve başlık/açıklama için `src/data/calendarPlan.ts` dosyasını düzenle. Kesin tarihi, saati ve yeri sayfada ziyaretçi (Beril) seçer; seçimi kendi tarayıcısında saklanır.
- Zaman kapsülünün açılacağı tarihi ve mesajı değiştirmek için `src/data/capsule.ts` içindeki `CAPSULE_*` sabitlerini güncelle.
