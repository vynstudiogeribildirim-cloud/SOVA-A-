# SOVA DeepMind — Marka Rehberi

> **Sova**, Slav dillerinde *baykuş* demektir. Baykuş, ışığın bittiği yerde avlanır.
> SOVA DeepMind'ın kimliği bu tek fikirden türetilir: **karanlıkta gören zekâ.**

## 1. İşaret

Dosya: [`sova-mark.svg`](./sova-mark.svg)

"S" işareti iki paralel banttan ve iki çentikten oluşur. Üst kenar **−7,1°** eğimle
yükselir; bantlar eşit kalınlıktadır ve çentik uçları işaretin dikey orta eksenine dayanır.

```
polygon: 10,20 90,10 90,32.5 50,39.5 90,46.5 90,80 10,90 10,67 50,60 10,53
```

Kurallar:

- İşaret **hiçbir zaman düzleştirilmez** — eğim kimliğin kendisidir.
- İşaret tek renklidir: Gece zemininde SOVA Mavisi, Kâğıt zemininde Koyu Mavi (`#0847DB`).
- Çevresinde en az işaret genişliğinin ¼'ü kadar boşluk bırakılır.
- Gölge, kontur, degrade ve döndürme uygulanmaz.

## 2. Açı motifi: −7,1°

Logonun eğimi sistemin DNA'sıdır ve üç yerde tekrar eder:

| Öğe | Uygulama |
|---|---|
| Kahraman başlığı | `transform: skewY(-7.1deg)` |
| Bölüm etiketi çubuğu | 26×9 px paralelkenar, aynı eğim |
| Buton / renk çipi | Sağ kenardan içeri kesilen logo çentiği (`clip-path`) |

Motif yön gösterir; dekor değildir. Aynı ekranda en fazla bir büyük eğik öğe bulunur.

## 3. Renk

| Belirteç | Ad | Hex | Rol |
|---|---|---|---|
| `--accent` | SOVA Mavisi | `#0B5CFF` | Eylem, vurgu, işaret (koyu zemin) |
| `--accent` (açık tema) | Koyu Mavi | `#0847DB` | Aynı roller, Kâğıt zemininde |
| `--accent-ink` | Ay Mavisi | `#6E97FF` | Koyu zeminde mavi metin |
| `--bg` | Gece | `#050810` | Varsayılan zemin |
| `--ink` | Tüy Beyazı | `#E9EDF7` | Koyu zeminde metin |
| `--muted` | Sis | `#97A0B5` | İkincil metin |
| `--bg` (açık tema) | Kâğıt | `#F2F4FA` | Açık zemin |

Gece paleti varsayılandır. Aksan **tek renktir** ve yalnızca yön gösteren öğelerde
kullanılır: eylem, bağlantı, vurgu. Durum renkleri (başarı/uyarı/plan) aksandan ayrıdır.

## 4. Tipografi

| Rol | Yazıtipi | Ağırlık | Not |
|---|---|---|---|
| Başlık | **Chakra Petch** | 700 | Köşeli, mühendislik karakteri; işaretin kesik geometrisini yankılar |
| Metin | **Archivo** | 400 / 600 | Nötr grotesk; 62ch satır genişliği |
| Etiket & veri | **IBM Plex Mono** | 400 | Büyük harf + `letter-spacing: 0.12–0.2em`; sayılarda `tabular-nums` |

Web'de üç yazıtipi de Türkçe karakter setine göre subset'lenip data URI olarak gömülür
(`index.html` kendi kendine yeterlidir, dış istek yapmaz).

## 5. Ses tonu

- Kısa cümle, etken çatı, somut iddia. "Devrim" yok, ölçü var: *veri başına öğrenme*.
- Baykuş metaforu bir kez kurulur, sonra terminolojiye siner: **Tüy** (hafif model),
  **Gece** (derin muhakeme), *sessiz uçuş* (verimlilik), *270° görüş* (denetlenebilirlik).
- Türkçe birincil dildir; model kodları Latin harfleriyle yazılır: `SOVA-A-1`.

## 6. Model adlandırma

| Ad | Kod | Rol |
|---|---|---|
| SOVA-A | `SOVA-A-1` | Amiral gemisi |
| SOVA-A Tüy | `SOVA-A-T` | Uç cihaz, gerçek zamanlı |
| SOVA-A Gece | `SOVA-A-G` | Uzun görev, ajan iş akışları |
