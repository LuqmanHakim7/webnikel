-- =============================================================================
-- MIGRATION 001: Portal GIS Pertambangan Multi-Komoditas
-- Wilayah: Sulawesi Tengah & Sulawesi Tenggara
-- Target : Neon PostgreSQL 16+ dengan Ekstensi PostGIS
-- CRS    : WGS84 (EPSG:4326) untuk penyimpanan, EPSG:3857/UTM untuk metrik
-- =============================================================================

-- 1. Ekstensi wajib (uji dukungan PostGIS terlebih dahulu di Neon Console)
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Enum / Domain untuk pemisahan ketat status & kualitas data (A-E)
DO $$ BEGIN
  CREATE TYPE spatial_quality_grade AS ENUM ('A', 'B', 'C', 'D', 'E');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE permit_legal_status AS ENUM (
    'berlaku', 'berakhir', 'dicabut', 'dalam_proses', 'ditangguhkan', 'tidak_diketahui'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE operational_activity_status AS ENUM (
    'eksplorasi', 'konstruksi', 'operasi_produksi', 'pascatambang', 'pengangkutan_penjualan', 'tidak_beroperasi', 'tidak_diketahui'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE observation_verification_status AS ENUM (
    'teramati', 'belum_diverifikasi', 'terverifikasi', 'tidak_teramati', 'ditolak', 'menunggu_dokumen', 'tidak_tersedia'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE connector_health_status AS ENUM (
    'aktif', 'tertunda', 'gagal', 'memerlukan_autentikasi', 'tidak_tersedia', 'statis_berkala'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =============================================================================
-- A. WILAYAH ADMINISTRASI (BIG / KSP / BPS — 2 Provinsi, 30 Kab/Kota)
-- =============================================================================
CREATE TABLE IF NOT EXISTS provinces (
  id              SMALLSERIAL PRIMARY KEY,
  bps_code        VARCHAR(10) UNIQUE NOT NULL,
  name            VARCHAR(120) UNIQUE NOT NULL,
  geom            geometry(MultiPolygon, 4326),
  source_name     VARCHAR(160) NOT NULL DEFAULT 'Geoportal ESDM / BIG KSP',
  source_date     DATE,
  quality_grade   spatial_quality_grade NOT NULL DEFAULT 'A',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS regencies (
  id              SERIAL PRIMARY KEY,
  province_id     SMALLINT NOT NULL REFERENCES provinces(id) ON DELETE RESTRICT,
  bps_code        VARCHAR(12) UNIQUE NOT NULL,
  name            VARCHAR(150) NOT NULL,
  ksp_alias       VARCHAR(150),
  kind            VARCHAR(20) NOT NULL CHECK (kind IN ('Kabupaten', 'Kota')),
  centroid_lat    DOUBLE PRECISION,
  centroid_lng    DOUBLE PRECISION,
  geom            geometry(MultiPolygon, 4326),
  source_name     VARCHAR(160) NOT NULL DEFAULT 'Geoportal ESDM / BIG KSP',
  source_date     DATE,
  quality_grade   spatial_quality_grade NOT NULL DEFAULT 'A',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (province_id, name)
);

CREATE TABLE IF NOT EXISTS districts (
  id              SERIAL PRIMARY KEY,
  regency_id      INTEGER NOT NULL REFERENCES regencies(id) ON DELETE CASCADE,
  bps_code        VARCHAR(16) UNIQUE,
  name            VARCHAR(150) NOT NULL,
  geom            geometry(MultiPolygon, 4326),
  source_name     VARCHAR(160),
  quality_grade   spatial_quality_grade NOT NULL DEFAULT 'A',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (regency_id, name)
);

-- =============================================================================
-- B. TAKSONOMI MULTI-KOMODITAS (UU 3/2020 & PP 96/2021 + Layer Energi Terpisah)
-- =============================================================================
CREATE TABLE IF NOT EXISTS commodity_groups (
  id                  SMALLSERIAL PRIMARY KEY,
  code                VARCHAR(40) UNIQUE NOT NULL,
  name                VARCHAR(140) NOT NULL,
  legal_basis         TEXT NOT NULL,
  is_minerba          BOOLEAN NOT NULL DEFAULT TRUE,
  is_separate_energy  BOOLEAN NOT NULL DEFAULT FALSE,
  display_order       SMALLINT NOT NULL DEFAULT 0,
  description         TEXT
);

CREATE TABLE IF NOT EXISTS commodities (
  id                  SERIAL PRIMARY KEY,
  group_id            SMALLINT NOT NULL REFERENCES commodity_groups(id) ON DELETE RESTRICT,
  code                VARCHAR(60) UNIQUE NOT NULL,
  standard_name       VARCHAR(140) NOT NULL,
  aliases             TEXT[] NOT NULL DEFAULT '{}',
  esdm_reference_code VARCHAR(60),
  data_presence       VARCHAR(40) NOT NULL DEFAULT 'belum_ditemukan'
                      CHECK (data_presence IN ('terverifikasi', 'belum_ditemukan', 'tidak_tersedia', 'perlu_verifikasi')),
  source_name         VARCHAR(180),
  validated_at        TIMESTAMPTZ,
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- C. SUMBER DATA, KONEKTOR & LOG SINKRONISASI
-- =============================================================================
CREATE TABLE IF NOT EXISTS data_sources (
  id                SERIAL PRIMARY KEY,
  code              VARCHAR(60) UNIQUE NOT NULL,
  name              VARCHAR(180) NOT NULL,
  agency            VARCHAR(180) NOT NULL,
  base_url          TEXT NOT NULL,
  access_type       VARCHAR(60) NOT NULL, -- public_rest, public_stac, public_rss, auth_required, manual_upload
  license_notes     TEXT,
  expected_cadence  VARCHAR(80) NOT NULL, -- berkala_instansi, akuisisi_satelit, rss_berkala, dokumen_manual
  is_realtime_feed  BOOLEAN NOT NULL DEFAULT FALSE,
  requires_auth     BOOLEAN NOT NULL DEFAULT FALSE,
  auth_docs         TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS source_connectors (
  id                SERIAL PRIMARY KEY,
  source_id         INTEGER NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  connector_key     VARCHAR(80) UNIQUE NOT NULL,
  endpoint_url      TEXT NOT NULL,
  schedule_cron     VARCHAR(60),
  health_status     connector_health_status NOT NULL DEFAULT 'tertunda',
  source_updated_at TIMESTAMPTZ,
  last_fetched_at   TIMESTAMPTZ,
  last_verified_at  TIMESTAMPTZ,
  next_sync_at      TIMESTAMPTZ,
  last_http_status  INTEGER,
  last_error        TEXT,
  record_count      INTEGER NOT NULL DEFAULT 0,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS data_import_runs (
  id                BIGSERIAL PRIMARY KEY,
  connector_id      INTEGER REFERENCES source_connectors(id) ON DELETE SET NULL,
  trigger_type      VARCHAR(30) NOT NULL CHECK (trigger_type IN ('cron', 'manual_admin', 'upload', 'seed')),
  started_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at       TIMESTAMPTZ,
  status            VARCHAR(30) NOT NULL CHECK (status IN ('running', 'success', 'partial', 'failed', 'skipped')),
  records_fetched   INTEGER NOT NULL DEFAULT 0,
  records_upserted  INTEGER NOT NULL DEFAULT 0,
  records_rejected  INTEGER NOT NULL DEFAULT 0,
  checksum_sha256   VARCHAR(64),
  raw_meta          JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message     TEXT,
  triggered_by      VARCHAR(120)
);

-- =============================================================================
-- D. PERUSAHAAN, PERIZINAN, DOKUMEN & GEOMETRI TERPISAH
-- =============================================================================
CREATE TABLE IF NOT EXISTS companies (
  id                  SERIAL PRIMARY KEY,
  external_key        VARCHAR(100) UNIQUE NOT NULL,
  name                VARCHAR(220) NOT NULL,
  short_name          VARCHAR(40),
  npwp_masked         VARCHAR(40),
  headquarters        TEXT,
  ownership_type      VARCHAR(80), -- publik_bei, swasta_terverifikasi, bumn, tertutup_belum_verifikasi
  ownership_details   JSONB NOT NULL DEFAULT '[]'::jsonb,
  modi_query          VARCHAR(180),
  source_id           INTEGER REFERENCES data_sources(id) ON DELETE SET NULL,
  source_url          TEXT,
  last_verified_at    TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS permits (
  id                  SERIAL PRIMARY KEY,
  external_key        VARCHAR(120) UNIQUE NOT NULL,
  company_id          INTEGER REFERENCES companies(id) ON DELETE SET NULL,
  province_id         SMALLINT NOT NULL REFERENCES provinces(id) ON DELETE RESTRICT,
  regency_id          INTEGER REFERENCES regencies(id) ON DELETE SET NULL,
  commodity_id        INTEGER REFERENCES commodities(id) ON DELETE SET NULL,
  permit_number       VARCHAR(180),
  wiup_code           VARCHAR(80),
  permit_type         VARCHAR(60) NOT NULL, -- IUP, IUPK, KK, IPR, SIPB, IUPP, WK_MIGAS, WKP
  permit_status       permit_legal_status NOT NULL DEFAULT 'tidak_diketahui',
  activity_status     operational_activity_status NOT NULL DEFAULT 'tidak_diketahui',
  issued_date         DATE,
  expiry_date         DATE,
  revoked_date        DATE,
  issuing_authority   VARCHAR(180),
  official_area_ha    NUMERIC(14, 2),
  forest_zone_notes   TEXT,
  source_id           INTEGER REFERENCES data_sources(id) ON DELETE SET NULL,
  source_updated_at   TIMESTAMPTZ,
  fetched_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_verified_at    TIMESTAMPTZ,
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS permit_documents (
  id                  SERIAL PRIMARY KEY,
  permit_id           INTEGER NOT NULL REFERENCES permits(id) ON DELETE CASCADE,
  doc_title           VARCHAR(240) NOT NULL,
  doc_number          VARCHAR(140),
  doc_date            DATE,
  issuing_body        VARCHAR(180),
  doc_url             TEXT,
  checksum_sha256     VARCHAR(64),
  verified            BOOLEAN NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS permit_geometries (
  id                  BIGSERIAL PRIMARY KEY,
  permit_id           INTEGER NOT NULL REFERENCES permits(id) ON DELETE CASCADE,
  version_no          INTEGER NOT NULL DEFAULT 1,
  is_current          BOOLEAN NOT NULL DEFAULT TRUE,
  geom_original       geometry(Geometry, 4326),
  geom_normalized     geometry(MultiPolygon, 4326),
  computed_area_ha    NUMERIC(14, 2),
  crs_code            VARCHAR(20) NOT NULL DEFAULT 'EPSG:4326',
  quality_grade       spatial_quality_grade NOT NULL,
  acquisition_method  VARCHAR(80) NOT NULL, -- api_resmi, unduhan_resmi, digitasi_dokumen, survei, observasi, ilustrasi
  source_id           INTEGER REFERENCES data_sources(id) ON DELETE SET NULL,
  source_doc_ref      TEXT,
  source_doc_date     DATE,
  fetched_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_verified_at    TIMESTAMPTZ,
  verified_by         VARCHAR(120),
  correction_notes    TEXT,
  UNIQUE (permit_id, version_no)
);

-- =============================================================================
-- E. LOKASI TAMBANG / POTENSI ESDM & FASILITAS TERPISAH DARI KONSESI
-- =============================================================================
CREATE TABLE IF NOT EXISTS mine_sites (
  id                  BIGSERIAL PRIMARY KEY,
  external_key        VARCHAR(140) UNIQUE NOT NULL,
  permit_id           INTEGER REFERENCES permits(id) ON DELETE SET NULL,
  company_id          INTEGER REFERENCES companies(id) ON DELETE SET NULL,
  province_id         SMALLINT NOT NULL REFERENCES provinces(id) ON DELETE RESTRICT,
  regency_id          INTEGER REFERENCES regencies(id) ON DELETE SET NULL,
  commodity_id        INTEGER REFERENCES commodities(id) ON DELETE SET NULL,
  site_name           VARCHAR(220) NOT NULL,
  site_kind           VARCHAR(60) NOT NULL, -- potensi_sdm_esdm, lokasi_tambang, pit, bitumen_padat, potensi_panas_bumi
  activity_status     operational_activity_status NOT NULL DEFAULT 'tidak_diketahui',
  resource_stage      VARCHAR(120), -- Survei Tinjau, Prospeksi, Eksplorasi, Operasi Produksi (dari ESDM)
  geom                geometry(Point, 4326) NOT NULL,
  crs_code            VARCHAR(20) NOT NULL DEFAULT 'EPSG:4326',
  quality_grade       spatial_quality_grade NOT NULL,
  acquisition_method  VARCHAR(80) NOT NULL,
  source_id           INTEGER REFERENCES data_sources(id) ON DELETE SET NULL,
  source_updated_at   TIMESTAMPTZ,
  fetched_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_verified_at    TIMESTAMPTZ,
  raw_attributes      JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS facility_points (
  id                  SERIAL PRIMARY KEY,
  external_key        VARCHAR(120) UNIQUE NOT NULL,
  company_id          INTEGER REFERENCES companies(id) ON DELETE SET NULL,
  province_id         SMALLINT NOT NULL REFERENCES provinces(id) ON DELETE RESTRICT,
  regency_id          INTEGER REFERENCES regencies(id) ON DELETE SET NULL,
  name                VARCHAR(200) NOT NULL,
  facility_type       VARCHAR(60) NOT NULL, -- smelter, kawasan_industri, jetty, pelabuhan, stockpile, jalan_angkut, tbbm
  geom                geometry(Point, 4326) NOT NULL,
  crs_code            VARCHAR(20) NOT NULL DEFAULT 'EPSG:4326',
  quality_grade       spatial_quality_grade NOT NULL DEFAULT 'C',
  acquisition_method  VARCHAR(80) NOT NULL,
  source_name         VARCHAR(180) NOT NULL,
  source_url          TEXT,
  last_verified_at    TIMESTAMPTZ,
  notes               TEXT
);

-- =============================================================================
-- F. CITRA SATELIT, OBSERVASI PERUBAHAN LAHAN & PENEGAKAN HUKUM TERPISAH
-- =============================================================================
CREATE TABLE IF NOT EXISTS satellite_scenes (
  id                  BIGSERIAL PRIMARY KEY,
  scene_id            VARCHAR(180) UNIQUE NOT NULL,
  provider            VARCHAR(80) NOT NULL, -- Copernicus Sentinel-2 L2A, NASA GIBS MODIS, EOX S2Cloudless
  sensor              VARCHAR(80) NOT NULL,
  resolution_m        NUMERIC(8, 2),
  acquired_at         TIMESTAMPTZ NOT NULL,
  cloud_cover_pct     NUMERIC(5, 2),
  bbox_geom           geometry(Polygon, 4326),
  province_id         SMALLINT REFERENCES provinces(id) ON DELETE SET NULL,
  regency_id          INTEGER REFERENCES regencies(id) ON DELETE SET NULL,
  catalog_url         TEXT,
  fetched_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS observations (
  id                  BIGSERIAL PRIMARY KEY,
  external_key        VARCHAR(120) UNIQUE NOT NULL,
  province_id         SMALLINT NOT NULL REFERENCES provinces(id) ON DELETE RESTRICT,
  regency_id          INTEGER REFERENCES regencies(id) ON DELETE SET NULL,
  permit_id           INTEGER REFERENCES permits(id) ON DELETE SET NULL,
  title               VARCHAR(220) NOT NULL,
  observation_status  observation_verification_status NOT NULL DEFAULT 'belum_diverifikasi',
  observed_before_dt  DATE,
  observed_after_dt   DATE,
  satellite_source    VARCHAR(140) NOT NULL,
  method_notes        TEXT NOT NULL,
  confidence_level    VARCHAR(30) NOT NULL CHECK (confidence_level IN ('rendah', 'sedang', 'tinggi')),
  geom                geometry(Geometry, 4326),
  crs_code            VARCHAR(20) NOT NULL DEFAULT 'EPSG:4326',
  quality_grade       spatial_quality_grade NOT NULL DEFAULT 'D',
  disclaimer          TEXT NOT NULL DEFAULT 'Observasi citra satelit bukan bukti hukum otomatis atas pelanggaran izin atau aktivitas ilegal.',
  created_by          VARCHAR(120),
  verified_by         VARCHAR(120),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS enforcement_records (
  id                  SERIAL PRIMARY KEY,
  external_key        VARCHAR(120) UNIQUE NOT NULL,
  province_id         SMALLINT NOT NULL REFERENCES provinces(id) ON DELETE RESTRICT,
  regency_id          INTEGER REFERENCES regencies(id) ON DELETE SET NULL,
  company_id          INTEGER REFERENCES companies(id) ON DELETE SET NULL,
  permit_id           INTEGER REFERENCES permits(id) ON DELETE SET NULL,
  case_title          VARCHAR(240) NOT NULL,
  enforcement_agency  VARCHAR(180) NOT NULL, -- Satgas PKH, Gakkum Kemenhut, Kejagung, Kejati, Polda, BKPM
  action_type         VARCHAR(100) NOT NULL, -- penyegelan, pencabutan_iup, penyidikan, denda_administratif, penertiban_peti
  enforcement_status  VARCHAR(100) NOT NULL,
  action_date         DATE,
  source_name         VARCHAR(180) NOT NULL,
  source_url          TEXT,
  geom                geometry(Point, 4326),
  quality_grade       spatial_quality_grade NOT NULL DEFAULT 'D',
  legal_disclaimer    TEXT NOT NULL DEFAULT 'Bersumber dari rilis resmi instansi penegak hukum; status hukum final mengacu putusan berkekuatan hukum tetap.',
  summary             TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- G. KUALITAS DATA GIS, PENGGUNA, PERAN & AUDIT LOG
-- =============================================================================
CREATE TABLE IF NOT EXISTS data_quality_issues (
  id                  BIGSERIAL PRIMARY KEY,
  issue_code          VARCHAR(60) NOT NULL, -- missing_coords, invalid_geometry, out_of_bounds, overlap, duplicate, area_mismatch, missing_doc, stale_data, source_unreachable, unverified_grade_de
  severity            VARCHAR(20) NOT NULL CHECK (severity IN ('kritis', 'tinggi', 'sedang', 'rendah')),
  entity_table        VARCHAR(60) NOT NULL,
  entity_id           VARCHAR(120) NOT NULL,
  province_id         SMALLINT REFERENCES provinces(id) ON DELETE SET NULL,
  regency_id          INTEGER REFERENCES regencies(id) ON DELETE SET NULL,
  description         TEXT NOT NULL,
  review_status       VARCHAR(30) NOT NULL DEFAULT 'belum_diperiksa'
                      CHECK (review_status IN ('belum_diperiksa', 'perlu_koreksi', 'terverifikasi', 'ditolak', 'menunggu_dokumen')),
  detected_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at         TIMESTAMPTZ,
  resolved_by         VARCHAR(120)
);

CREATE TABLE IF NOT EXISTS roles (
  id                  SMALLSERIAL PRIMARY KEY,
  code                VARCHAR(30) UNIQUE NOT NULL CHECK (code IN ('publik', 'operator', 'verifikator', 'admin')),
  name                VARCHAR(80) NOT NULL,
  permissions         JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS users (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email               VARCHAR(180) UNIQUE NOT NULL,
  full_name           VARCHAR(160) NOT NULL,
  role_id             SMALLINT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at       TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id                  BIGSERIAL PRIMARY KEY,
  actor_id            VARCHAR(120) NOT NULL,
  actor_role          VARCHAR(30) NOT NULL,
  action              VARCHAR(80) NOT NULL,
  entity_table        VARCHAR(60),
  entity_id           VARCHAR(120),
  before_snapshot     JSONB,
  after_snapshot      JSONB,
  ip_hash             VARCHAR(64),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- H. INDEKS B-TREE & GiST SPASIAL
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_provinces_geom            ON provinces USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_regencies_geom            ON regencies USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_regencies_province        ON regencies (province_id);
CREATE INDEX IF NOT EXISTS idx_commodities_group         ON commodities (group_id);
CREATE INDEX IF NOT EXISTS idx_permits_prov_reg_comm     ON permits (province_id, regency_id, commodity_id);
CREATE INDEX IF NOT EXISTS idx_permits_status            ON permits (permit_status, activity_status);
CREATE INDEX IF NOT EXISTS idx_permit_geom_norm_gist     ON permit_geometries USING GIST (geom_normalized);
CREATE INDEX IF NOT EXISTS idx_permit_geom_grade         ON permit_geometries (quality_grade, is_current);
CREATE INDEX IF NOT EXISTS idx_mine_sites_geom_gist      ON mine_sites USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_mine_sites_prov_reg_comm  ON mine_sites (province_id, regency_id, commodity_id);
CREATE INDEX IF NOT EXISTS idx_mine_sites_grade          ON mine_sites (quality_grade);
CREATE INDEX IF NOT EXISTS idx_facility_points_gist      ON facility_points USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_satellite_scenes_acquired ON satellite_scenes (acquired_at DESC, regency_id);
CREATE INDEX IF NOT EXISTS idx_observations_gist         ON observations USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_enforcement_prov_reg      ON enforcement_records (province_id, regency_id);
CREATE INDEX IF NOT EXISTS idx_quality_issues_status     ON data_quality_issues (review_status, issue_code);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created        ON audit_logs (created_at DESC);

-- =============================================================================
-- I. VIEW VALIDASI SPASIAL POSTGIS (ST_IsValid, ST_Within, ST_Area, ST_Intersects)
-- =============================================================================
CREATE OR REPLACE VIEW v_invalid_permit_geometries AS
SELECT pg.id, pg.permit_id, p.permit_number, pg.quality_grade,
       ST_IsValidReason(pg.geom_normalized) AS invalid_reason
FROM permit_geometries pg
JOIN permits p ON p.id = pg.permit_id
WHERE pg.is_current = TRUE
  AND pg.geom_normalized IS NOT NULL
  AND NOT ST_IsValid(pg.geom_normalized);

CREATE OR REPLACE VIEW v_out_of_bounds_mine_sites AS
SELECT ms.id, ms.external_key, ms.site_name, r.name AS claimed_regency, ms.quality_grade
FROM mine_sites ms
JOIN regencies r ON r.id = ms.regency_id
WHERE r.geom IS NOT NULL
  AND NOT ST_Within(ms.geom, r.geom);

CREATE OR REPLACE VIEW v_overlapping_permits AS
SELECT a.permit_id AS permit_a, b.permit_id AS permit_b,
       ROUND((ST_Area(ST_Intersection(a.geom_normalized, b.geom_normalized)::geography) / 10000.0)::numeric, 2) AS overlap_ha
FROM permit_geometries a
JOIN permit_geometries b
  ON a.permit_id < b.permit_id
 AND a.is_current = TRUE
 AND b.is_current = TRUE
 AND a.quality_grade IN ('A', 'B')
 AND b.quality_grade IN ('A', 'B')
 AND ST_Intersects(a.geom_normalized, b.geom_normalized);

CREATE OR REPLACE VIEW v_area_discrepancies AS
SELECT p.id AS permit_id, p.permit_number, p.official_area_ha,
       ROUND((ST_Area(pg.geom_normalized::geography) / 10000.0)::numeric, 2) AS geom_area_ha,
       pg.quality_grade
FROM permits p
JOIN permit_geometries pg ON pg.permit_id = p.id AND pg.is_current = TRUE
WHERE p.official_area_ha IS NOT NULL
  AND pg.geom_normalized IS NOT NULL
  AND ABS((ST_Area(pg.geom_normalized::geography) / 10000.0) - p.official_area_ha) > GREATEST(p.official_area_ha * 0.15, 25);

-- =============================================================================
-- J. ROW LEVEL SECURITY (Aktifkan untuk perlindungan publik vs admin)
-- =============================================================================
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY audit_logs_admin_only ON audit_logs
    USING (current_setting('app.current_role', true) = 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY users_admin_only ON users
    USING (current_setting('app.current_role', true) = 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
