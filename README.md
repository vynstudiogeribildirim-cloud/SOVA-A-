# SOVA DeepMind

Seedance modeliyle **metinden ve görselden video üreten**, 3D animasyonlu arka plana sahip web uygulaması.

![SOVA DeepMind](docs/screenshot-desktop.png)

## Özellikler

- **Metinden video**: Sahne açıklaması yaz, Seedance sinematik video üretsin.
- **Görselden video**: Bir başlangıç görseli (URL veya dosya) ver, videoya dönüşsün.
- **3D arka plan**: Three.js ile dalga parçacık alanı, yıldızlar ve marka mavisi tel kafes çekirdek. Fare ile paralaks, kaydırma ile kamera hareketi, `prefers-reduced-motion` desteği.
- **Çoklu sağlayıcı**: BytePlus ModelArk (global), Volcengine Ark (Çin) ve fal.ai anahtarlarıyla çalışır.
- **Parametreler**: Süre (5/10 sn), çözünürlük (480p/720p/1080p), en-boy oranı (16:9, 9:16, 1:1, 4:3, otomatik), sabit kamera, filigran kapalı.
- **Geçmiş**: Üretimler tarayıcıda (localStorage) saklanır, tek tıkla indirilir.
- **Güvenli anahtar akışı**: API anahtarı tarayıcıya asla gömülmez; sunucu üzerinden Seedance'e iletilir. Anahtar ister sunucuda (`.env`), ister arayüzdeki "API Anahtarı" penceresinden girilir.

## Kurulum

Node.js 18 veya üzeri gerekir.

```bash
git clone https://github.com/vynstudiogeribildirim-cloud/SOVA-A-.git
cd SOVA-A-
npm install
cp .env.example .env   # anahtarinizi .env icine yazin (istege bagli)
npm start
```

Tarayıcıda `http://localhost:3000` adresini açın.

> `.env` dosyasına anahtar yazmadıysanız sorun değil: sitenin sağ üstündeki **API Anahtarı** düğmesinden sağlayıcınızı seçip anahtarınızı girebilirsiniz. Anahtar yalnızca sizin tarayıcınızda saklanır.

## Seedance API anahtarı nereden alınır?

| Sağlayıcı | Nereden | Model örneği |
|---|---|---|
| **BytePlus ModelArk** (global, önerilen) | [console.byteplus.com](https://console.byteplus.com) → ModelArk → API Key oluştur, Seedance modelini etkinleştir | `seedance-1-0-pro-250528` |
| **Volcengine Ark** (Çin) | [console.volcengine.com](https://console.volcengine.com) → Ark | `doubao-seedance-1-0-pro-250528` |
| **fal.ai** | [fal.ai/dashboard/keys](https://fal.ai/dashboard/keys) | `fal-ai/bytedance/seedance/v1/pro` |

Sağlayıcıyı ve modeli `.env` içinde ya da arayüzdeki pencerede seçebilirsiniz. Model alanını boş bırakırsanız sağlayıcının varsayılan Seedance 1.0 Pro modeli kullanılır.

## Ortam değişkenleri

| Değişken | Açıklama | Varsayılan |
|---|---|---|
| `PORT` | Sunucu portu | `3000` |
| `SEEDANCE_PROVIDER` | `ark-intl`, `ark-cn` veya `fal` | `ark-intl` |
| `SEEDANCE_API_KEY` | API anahtarınız | boş |
| `SEEDANCE_MODEL` | Model kimliği | sağlayıcı varsayılanı |
| `SEEDANCE_API_BASE` | Ark taban adresi (gelişmiş) | BytePlus global |

## Dağıtım (yayına alma)

Uygulama tek bir Node.js sunucusudur; [Render](https://render.com), [Railway](https://railway.app), [Fly.io](https://fly.io) gibi ücretsiz katmanı olan her Node barındırıcısında çalışır:

1. Bu depoyu barındırıcıya bağlayın.
2. Build komutu: `npm install` · Başlatma komutu: `npm start`
3. Ortam değişkenlerini (en azından `SEEDANCE_API_KEY`) panelden ekleyin.

> **Güvenlik notu:** `SEEDANCE_API_KEY` değişkenini sunucuya koyarsanız siteye erişen herkes sizin anahtarınızla video üretebilir. Siteyi herkese açık yayınlayacaksanız anahtarı sunucuya koymayın (herkes kendi anahtarını girsin) ya da sitenin önüne bir erişim koruması ekleyin.

## Mimari

```
server.js          Express sunucusu + Seedance proxy (Ark ve fal.ai adaptörleri)
public/index.html  Tek sayfalık arayüz (Türkçe)
public/js/bg3d.js  Three.js 3D arka plan sahnesi
public/js/app.js   Üretim akışı, durum takibi, geçmiş, anahtar yönetimi
public/css/        Stiller (Outfit + IBM Plex Mono, koyu tema, marka mavisi)
public/vendor/     three.js (yerel kopya, CDN bağımlılığı yok)
public/fonts/      Yerel woff2 fontlar
```

- Video üretimi eşzamansızdır: `POST /api/generate` görevi başlatır, arayüz `GET /api/task/:token` ile 5 saniyede bir durumu sorar.
- Ark video bağlantıları yaklaşık 24 saat geçerlidir; arayüz bu yüzden "videonu hemen indir" uyarısı gösterir.

## Lisans

MIT
