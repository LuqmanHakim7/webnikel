-- =============================================================================
-- MIGRATION 002: Seed Data Referensi Resmi (2 Provinsi, 30 Kab/Kota,
-- Taksonomi Multi-Komoditas UU 3/2020 & PP 96/2021, Peran, & Sumber Data)
-- =============================================================================

-- 1. Provinsi (Kode BPS Resmi)
INSERT INTO provinces (bps_code, name, source_name, quality_grade) VALUES
  ('72', 'Sulawesi Tengah', 'BIG KSP / BPS (Permendagri)', 'A'),
  ('74', 'Sulawesi Tenggara', 'BIG KSP / BPS (Permendagri)', 'A')
ON CONFLICT (bps_code) DO NOTHING;

-- 2. Seluruh 30 Kabupaten/Kota (13 Sulawesi Tengah + 17 Sulawesi Tenggara)
INSERT INTO regencies (province_id, bps_code, name, ksp_alias, kind, centroid_lat, centroid_lng, source_name, quality_grade)
SELECT p.id, v.bps_code, v.name, v.ksp_alias, v.kind, v.lat, v.lng, 'Geoportal ESDM SJN Batas_Administrasi_KSP_Area / BPS', 'A'
FROM (VALUES
  -- Sulawesi Tengah (13)
  ('72', '72.71', 'Kota Palu',               'Kota Palu',          'Kota',      -0.8917, 119.8707),
  ('72', '72.01', 'Kab. Banggai',            'Banggai',            'Kabupaten', -1.0315, 122.7900),
  ('72', '72.07', 'Kab. Banggai Kepulauan',  'Banggai Kepulauan',  'Kabupaten', -1.3510, 123.2250),
  ('72', '72.11', 'Kab. Banggai Laut',       'Banggai Laut',       'Kabupaten', -1.6180, 123.5120),
  ('72', '72.05', 'Kab. Buol',               'Buol',               'Kabupaten',  0.9850, 121.3550),
  ('72', '72.03', 'Kab. Donggala',           'Donggala',           'Kabupaten', -0.4350, 119.7700),
  ('72', '72.06', 'Kab. Morowali',           'Morowali',           'Kabupaten', -2.7050, 121.9600),
  ('72', '72.12', 'Kab. Morowali Utara',     'Morowali Utara',     'Kabupaten', -1.9650, 121.3450),
  ('72', '72.08', 'Kab. Parigi Moutong',     'Parigi Moutong',     'Kabupaten',  0.0450, 120.2350),
  ('72', '72.02', 'Kab. Poso',               'Poso',               'Kabupaten', -1.6550, 120.5950),
  ('72', '72.10', 'Kab. Sigi',               'Sigi',               'Kabupaten', -1.3350, 119.9950),
  ('72', '72.09', 'Kab. Tojo Una-Una',       'Tojo Una Una',       'Kabupaten', -1.1650, 121.6250),
  ('72', '72.04', 'Kab. Tolitoli',           'Toli Toli',          'Kabupaten',  0.9350, 120.8250),
  -- Sulawesi Tenggara (17)
  ('74', '74.71', 'Kota Kendari',            'Kota Kendari',       'Kota',      -3.9985, 122.5130),
  ('74', '74.72', 'Kota Baubau',             'Kota Bau Bau',       'Kota',      -5.4633, 122.6022),
  ('74', '74.06', 'Kab. Bombana',            'Bombana',            'Kabupaten', -4.8350, 121.8250),
  ('74', '74.04', 'Kab. Buton',              'Buton',              'Kabupaten', -5.3150, 122.9250),
  ('74', '74.15', 'Kab. Buton Selatan',      'Buton Selatan',      'Kabupaten', -5.5850, 122.7150),
  ('74', '74.14', 'Kab. Buton Tengah',       'Buton Tengah',       'Kabupaten', -5.3250, 122.4150),
  ('74', '74.10', 'Kab. Buton Utara',        'Buton Utara',        'Kabupaten', -4.7750, 123.0250),
  ('74', '74.01', 'Kab. Kolaka',             'Kolaka',             'Kabupaten', -4.2250, 121.6050),
  ('74', '74.11', 'Kab. Kolaka Timur',       'Kolaka Timur',       'Kabupaten', -4.0550, 121.9150),
  ('74', '74.08', 'Kab. Kolaka Utara',       'Kolaka Utara',       'Kabupaten', -3.3850, 121.0950),
  ('74', '74.02', 'Kab. Konawe',             'Konawe',             'Kabupaten', -3.8650, 122.1450),
  ('74', '74.12', 'Kab. Konawe Kepulauan',   'Konawe Kepulauan',   'Kabupaten', -4.1150, 123.0850),
  ('74', '74.05', 'Kab. Konawe Selatan',     'Konawe Selatan',     'Kabupaten', -4.3250, 122.4550),
  ('74', '74.09', 'Kab. Konawe Utara',       'Konawe Utara',       'Kabupaten', -3.4150, 122.1850),
  ('74', '74.03', 'Kab. Muna',               'Muna',               'Kabupaten', -4.8650, 122.6350),
  ('74', '74.13', 'Kab. Muna Barat',         'Muna Barat',         'Kabupaten', -4.8250, 122.4150),
  ('74', '74.07', 'Kab. Wakatobi',           'Wakatobi',           'Kabupaten', -5.4250, 123.6950)
) AS v(prov_bps, bps_code, name, ksp_alias, kind, lat, lng)
JOIN provinces p ON p.bps_code = v.prov_bps
ON CONFLICT (bps_code) DO NOTHING;

-- 3. Kelompok Komoditas Resmi (UU No. 3 Tahun 2020 & PP No. 96 Tahun 2021 jo. PP 25/2024)
INSERT INTO commodity_groups (code, name, legal_basis, is_minerba, is_separate_energy, display_order, description) VALUES
  ('mineral_logam',                'Mineral Logam',                         'UU No. 3/2020 & PP No. 96/2021 Pasal 2 ayat (2) huruf b', TRUE,  FALSE, 1, 'Logam besi & paduan besi, logam mulia, logam dasar, dan logam ringan sesuai nomenklatur ESDM.'),
  ('mineral_bukan_logam',          'Mineral Bukan Logam',                   'UU No. 3/2020 & PP No. 96/2021 Pasal 2 ayat (2) huruf c', TRUE,  FALSE, 2, 'Mineral industri, bahan keramik, dan batu mulia/hias non-logam umum.'),
  ('mineral_bukan_logam_tertentu', 'Mineral Bukan Logam Jenis Tertentu',    'UU No. 3/2020 & PP No. 96/2021 Pasal 2 ayat (2) huruf c (kategori tersendiri)', TRUE, FALSE, 3, 'Kategori hukum tersendiri untuk batugamping industri/semen, pasir kuarsa/silika, kuarsit, dolomit, feldspar, kaolin, bentonit, zeolit, magnesit, gipsum, fosfat, belerang, grafit, dan kalsit.'),
  ('batuan_mblb',                  'Batuan / MBLB',                         'UU No. 3/2020 & PP No. 96/2021 Pasal 2 ayat (2) huruf d', TRUE,  FALSE, 4, 'Material konstruksi & batuan (andesit, granit, marmer, sirtu, pasir, basal, gabro, diorit, peridotit, lempung bangunan, tras).'),
  ('batubara',                     'Batubara & Bitumen Padat',              'UU No. 3/2020 & PP No. 96/2021 Pasal 2 ayat (3) huruf b', TRUE,  FALSE, 5, 'Mencakup batubara, bitumen padat/aspal batu (Asbuton), dan gambut. Tidak diasumsikan ada di setiap kabupaten.'),
  ('mineral_radioaktif',           'Mineral Radioaktif',                    'UU No. 3/2020 Pasal 1 & UU Ketenaganukliran (BAPETEN/BRIN/ESDM)', TRUE, FALSE, 6, 'Uranium & torium — hanya ditampilkan apabila terdapat data resmi publik yang terverifikasi.'),
  ('energi_non_minerba',           'Energi Non-Minerba (Layer Terpisah)',   'UU Panas Bumi & UU Migas (Dikeluarkan dari statistik Minerba)', FALSE, TRUE, 7, 'Panas bumi (geothermal) serta minyak dan gas bumi (WK Migas) — ditampilkan terpisah, tidak dicampur ke statistik IUP Minerba.')
ON CONFLICT (code) DO NOTHING;

-- 4. Peran RBAC
INSERT INTO roles (code, name, permissions) VALUES
  ('publik',      'Pengguna Publik',   '{"read_public":true,"export_public":true,"submit_observation":false,"verify_data":false,"import_data":false,"trigger_sync":false,"view_audit":false}'),
  ('operator',    'Operator Data',     '{"read_public":true,"export_public":true,"submit_observation":true,"verify_data":false,"import_data":true,"trigger_sync":true,"view_audit":false}'),
  ('verifikator', 'Verifikator GIS',   '{"read_public":true,"export_public":true,"submit_observation":true,"verify_data":true,"import_data":false,"trigger_sync":false,"view_audit":true}'),
  ('admin',       'Administrator',     '{"read_public":true,"export_public":true,"submit_observation":true,"verify_data":true,"import_data":true,"trigger_sync":true,"view_audit":true,"manage_users":true}')
ON CONFLICT (code) DO NOTHING;

-- 5. Sumber Data Resmi & Konektor
INSERT INTO data_sources (code, name, agency, base_url, access_type, license_notes, expected_cadence, is_realtime_feed, requires_auth, auth_docs) VALUES
  ('geoportal_esdm_ksp',      'Geoportal ESDM — Batas Administrasi KSP',          'Kementerian ESDM / BIG',             'https://geoportal.esdm.go.id/gis1/rest/services/SJN/Batas_Administrasi_KSP_Area/MapServer', 'public_rest', 'Layanan peta publik resmi Geoportal ESDM (atribusi wajib)', 'berkala_instansi', FALSE, FALSE, NULL),
  ('geoportal_esdm_bgd',      'Geoportal ESDM — Badan Geologi (Logam, Non-Logam, Batuan, Bitumen, Batubara, Panas Bumi)', 'Badan Geologi — Kementerian ESDM', 'https://geoportal.esdm.go.id/gis4/rest/services/BGD_TU', 'public_rest', 'Layanan ArcGIS REST publik resmi Badan Geologi ESDM (atribusi wajib)', 'berkala_instansi', FALSE, FALSE, NULL),
  ('geoportal_esdm_migas',    'Geoportal ESDM — Wilayah Kerja Migas Konvensional','Ditjen Migas — Kementerian ESDM',    'https://geoportal.esdm.go.id/gis3/rest/services/DMEW/Wilayah_Kerja_Migas_Konvensional/MapServer', 'public_rest', 'Layer energi non-Minerba publik resmi Ditjen Migas ESDM', 'berkala_instansi', FALSE, FALSE, NULL),
  ('momi_esdm',               'MOMI — Minerba One Map Indonesia',                 'Ditjen Minerba — Kementerian ESDM',  'https://momi.minerba.esdm.go.id/', 'auth_required', 'Poligon WIUP kadastral memerlukan autentikasi resmi ESDM', 'berkala_instansi', FALSE, TRUE, 'Endpoint internal /gisserver/rest/services/Pusat & /monaresia proxy menolak akses anonim (CONT_0001 / empty catalog). Diperlukan akun/token resmi Ditjen Minerba ESDM atau ekspor resmi terverifikasi.'),
  ('modi_esdm',               'MODI — Minerba One Data Indonesia',                'Ditjen Minerba — Kementerian ESDM',  'https://modi.esdm.go.id/', 'auth_required', 'Portal SPA publik; tidak menyediakan dump JSON publik terbuka tanpa sesi portal/integrasi resmi', 'berkala_instansi', FALSE, TRUE, 'Verifikasi SK IUP/RKAB dilakukan lewat pencarian resmi di modi.esdm.go.id atau integrasi API antar-instansi.'),
  ('big_onemap_wiup',         'BIG One Map — PERIZINAN_DAN_PERTANAHAN/MapServer/4','Badan Informasi Geospasial (BIG)',  'https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/PERIZINAN_DAN_PERTANAHAN/MapServer/4', 'auth_required', 'Layer ID 4 mengembalikan HTTP error 500 JSON; layanan publik tidak menyediakan poligon WIUP aktif', 'berkala_instansi', FALSE, TRUE, 'Diperlukan akses resmi Jaringan Informasi Geospasial Nasional (JIGN) / Kebijakan Satu Peta BIG.'),
  ('ina_geoportal_big',       'Ina-Geoportal BIG',                                'Badan Informasi Geospasial (BIG)',   'https://tanahair.indonesia.go.id/portal-web/', 'manual_upload', 'Unduhan peta RBI/KSP resmi melalui login akun Ina-Geoportal', 'dokumen_manual', FALSE, TRUE, 'Unduh shapefile resmi melalui akun Ina-Geoportal lalu unggah via modul Impor Terverifikasi.'),
  ('copernicus_stac',         'Copernicus Data Space Ecosystem — STAC Sentinel-2','European Space Agency / Copernicus', 'https://stac.dataspace.copernicus.eu/v1/search', 'public_stac', 'Katalog metadata Sentinel-2 L2A publik; pemrosesan NDVI/Sentinel Hub Process API butuh OAuth Client ID/Secret', 'akuisisi_satelit', TRUE, FALSE, 'Katalog STAC publik tanpa token; untuk pemrosesan piksel/NDVI penuh atur COPERNICUS_CLIENT_ID & COPERNICUS_CLIENT_SECRET.'),
  ('nasa_gibs',               'NASA GIBS — MODIS TrueColor',                      'NASA EOSDIS',                        'https://gibs.earthdata.nasa.gov/', 'public_rest', 'Layanan tile publik terbuka NASA GIBS', 'akuisisi_satelit', TRUE, FALSE, NULL),
  ('google_news_rss',         'Umpan Berita RSS Publik (Sulteng & Sultra)',       'Agregator Berita Publik',            'https://news.google.com/rss', 'public_rss', 'Indeks berita media nasional/daerah Indonesia', 'rss_berkala', TRUE, FALSE, NULL)
ON CONFLICT (code) DO NOTHING;
