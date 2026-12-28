-- =============================================================================
-- MIGRATION 003: Poligon WIUP Resmi (BIG One Map), PPKH, WKP,
-- Pemisahan 6 Status Hukum, & Penyimpanan Observasi Lintas Perangkat
-- =============================================================================

-- 1. Tambah kolom metadata wajib & 6 status hukum terpisah pada permits
ALTER TABLE permits
  ADD COLUMN IF NOT EXISTS source_id_code       VARCHAR(60),
  ADD COLUMN IF NOT EXISTS source_url           TEXT,
  ADD COLUMN IF NOT EXISTS revocation_status    VARCHAR(80) NOT NULL DEFAULT 'tidak_ada_catatan_pencabutan',
  ADD COLUMN IF NOT EXISTS supervision_notes    TEXT,
  ADD COLUMN IF NOT EXISTS enforcement_status   VARCHAR(100) NOT NULL DEFAULT 'tidak_ada',
  ADD COLUMN IF NOT EXISTS enforcement_doc_ref  TEXT,
  ADD COLUMN IF NOT EXISTS observation_status   VARCHAR(60) NOT NULL DEFAULT 'tidak_tersedia',
  ADD COLUMN IF NOT EXISTS verification_status  VARCHAR(60) NOT NULL DEFAULT 'belum_diverifikasi';

-- 2. Tabel Poligon Resmi WIUP Publik (BIG One Map KSP — Grade A)
CREATE TABLE IF NOT EXISTS official_wiup_polygons (
  id                  BIGSERIAL PRIMARY KEY,
  external_key        VARCHAR(140) UNIQUE NOT NULL,
  source_id           VARCHAR(60) NOT NULL DEFAULT 'big_onemap_wiup',
  source_url          TEXT NOT NULL,
  object_id_src       INTEGER,
  wiup_code           VARCHAR(80),
  company_name        VARCHAR(240) NOT NULL,
  company_type        VARCHAR(30),
  permit_number       VARCHAR(200),
  permit_type         VARCHAR(40),
  issuer              VARCHAR(60),
  province_name       VARCHAR(100) NOT NULL,
  regency_name        VARCHAR(120),
  bps_code            VARCHAR(12),
  location_desc       TEXT,
  commodity_group     VARCHAR(60) NOT NULL,
  commodity_raw       VARCHAR(140),
  commodity_std       VARCHAR(140) NOT NULL,
  official_area_ha    NUMERIC(14, 2),
  computed_area_ha    NUMERIC(14, 2),
  valid_from          DATE,
  valid_until         DATE,
  status_izin         VARCHAR(60) NOT NULL DEFAULT 'tercatat_ksp_big',
  status_kegiatan     VARCHAR(60) NOT NULL DEFAULT 'tidak_diketahui',
  status_pencabutan   VARCHAR(80) NOT NULL DEFAULT 'perlu_verifikasi_modi',
  crs                 VARCHAR(20) NOT NULL DEFAULT 'EPSG:4326',
  geometry_type       VARCHAR(30) NOT NULL DEFAULT 'MultiPolygon',
  data_grade          spatial_quality_grade NOT NULL DEFAULT 'A',
  verification_status VARCHAR(60) NOT NULL DEFAULT 'terverifikasi_ksp_big',
  source_updated_at   TIMESTAMPTZ,
  fetched_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_verified_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  geom                geometry(MultiPolygon, 4326) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_official_wiup_geom     ON official_wiup_polygons USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_official_wiup_prov_reg ON official_wiup_polygons (province_name, regency_name);
CREATE INDEX IF NOT EXISTS idx_official_wiup_comm     ON official_wiup_polygons (commodity_group, commodity_std);

-- 3. Tabel Poligon PPKH Resmi (BIG One Map Kehutanan Layer 10 — Grade A)
CREATE TABLE IF NOT EXISTS official_ppkh_polygons (
  id                  BIGSERIAL PRIMARY KEY,
  external_key        VARCHAR(140) UNIQUE NOT NULL,
  source_id           VARCHAR(60) NOT NULL DEFAULT 'big_onemap_ppkh',
  source_url          TEXT NOT NULL,
  holder_name         VARCHAR(240) NOT NULL,
  sk_number           VARCHAR(180),
  sk_date             DATE,
  area_ha             NUMERIC(14, 2),
  province_name       VARCHAR(100) NOT NULL,
  crs                 VARCHAR(20) NOT NULL DEFAULT 'EPSG:4326',
  geometry_type       VARCHAR(30) NOT NULL DEFAULT 'MultiPolygon',
  data_grade          spatial_quality_grade NOT NULL DEFAULT 'A',
  verification_status VARCHAR(60) NOT NULL DEFAULT 'terverifikasi_ksp_big',
  source_updated_at   TIMESTAMPTZ,
  fetched_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_verified_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  geom                geometry(MultiPolygon, 4326) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_official_ppkh_geom ON official_ppkh_polygons USING GIST (geom);

-- 4. Pastikan tabel observations dapat menyimpan temuan lintas perangkat (pengganti localStorage)
ALTER TABLE observations
  ADD COLUMN IF NOT EXISTS province_name       VARCHAR(100),
  ADD COLUMN IF NOT EXISTS regency_name        VARCHAR(120),
  ADD COLUMN IF NOT EXISTS source_id           VARCHAR(60) DEFAULT 'user_satellite_observation',
  ADD COLUMN IF NOT EXISTS source_url          TEXT,
  ADD COLUMN IF NOT EXISTS verification_notes  TEXT,
  ADD COLUMN IF NOT EXISTS last_verified_at    TIMESTAMPTZ;

-- 5. Fungsi PostGIS cek koordinat resmi (hanya memakai geometri Grade A/B valid)
CREATE OR REPLACE VIEW v_official_wiup_valid AS
SELECT *
FROM official_wiup_polygons
WHERE data_grade IN ('A', 'B')
  AND geom IS NOT NULL
  AND ST_IsValid(geom);
