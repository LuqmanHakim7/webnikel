# WebNikel Morowali — Portal GIS IUP Nikel (Adaptasi MOMI ESDM)

Portal WebGIS statis bergaya **Minerba One Map Indonesia (MOMI) / ESDM One Map** untuk memantau **IUP nikel resmi**, **IUP dengan catatan evaluasi/penindakan PPKH**, **IUP dicabut (BKPM/ESDM 2022)**, serta **zona indikasi tambang ilegal / di luar IUP** melalui perbandingan citra satelit di **Kabupaten Morowali (& irisan perbatasan Morowali Utara), Sulawesi Tengah**.

## Pembaruan Utama

- **Antarmuka Portal GIS ala MOMI ESDM**:
  - Bilah header `SaddleBrown (#8B4513)` dengan aksen kuning-emas & cyan-teal khas portal MOMI/ESDM One Map.
  - Kanvas peta layar penuh dengan toolbar gelap melayang (*Peta Dasar*, *Banding Satelit*, *Cek Titik IUP*, *Ukur Luas Ha*, *Tandai Temuan*).
  - Panel samping kanan (*Peta Aktif / Layer*, *Daftar*, *Legenda*, *Info*) dan laci **Tabel Atribut** yang dapat dibuka/ditutup di bagian bawah peta.
- **Studio Cek Citra Satelit (Before/After Swipe)**:
  - Bandingkan **Sentinel-2 cloudless (2020–2023)** vs **Esri World Imagery terbaru / Sentinel-2 (2024)** dengan slider geser langsung di atas batas IUP resmi.
  - **Cek Koordinat Otomatis (`Point-in-Polygon`)**: Tempel koordinat desimal dari Google Maps atau klik langsung di peta untuk mengetahui apakah titik berada di dalam IUP Resmi, Evaluasi, IUP Dicabut, Zona Penindakan, atau **TIDAK TERDAFTAR**.
  - **Tandai Temuan Satelit Lokal** & ekspor ke GeoJSON.
- **Pembedaan Tegas Resmi vs Evaluasi vs Dicabut vs Ilegal**:
  - **IUP Resmi Aktif**: 10 perusahaan (IUPK & IUP OP).
  - **IUP Resmi · Catatan Evaluasi / Penindakan**: 9 perusahaan (termasuk rilis Satgas PKH Nov 2025 untuk PT BMU & PT DSMI, Gakkum Kemenhut untuk PT BCPM, dan penyidikan Kejati Sulteng Apr 2026 untuk PT Cocoman disertai hak jawab).
  - **IUP Dicabut (18 Feb 2022)**: 4 perusahaan berdasarkan SK Pencabutan BKPM/ESDM (PT Sinar Morokarta Perkasa, PT Kurnia Degess Raptama, PT Mandiri Jaya Nickel, PT Sulawesi Resources).
  - **Daftar Kasus Ilegal / Luar IUP / Tanpa PPKH & Zona Pantauan Satelit**: 8 entri terperinci lengkap dengan luas, denda potensi, instansi penindak, modus, dan tautan sumber.
- **Denah Sketsa Blueprint SVG**: Mode tampilan kolektif & modal unduhan SVG satuan per perusahaan.

## Menjalankan Secara Lokal

Cukup buka `index.html` di browser atau jalankan web server statis:

```bash
npx serve .
# atau
python -m http.server 8000
```

## Deploy ke Vercel

Repositori terhubung langsung ke Vercel (`webnikel.vercel.app`) sebagai static site (`framework: null`, output `.`).
