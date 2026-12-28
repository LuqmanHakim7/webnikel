-- =============================================================================
-- MIGRATION 007: Ekspansi Nasional Seluruh Indonesia (38 Provinsi / 514 Kab/Kota)
-- - Tambah kolom region, kode_provinsi, nama_provinsi pada seluruh tabel spasial
-- - GIST Spatial Index pada semua kolom geom + B-tree Index pada kode_provinsi, region, status_izin
-- - Tabel pelacakan sinkronisasi bertahap per pulau/provinsi (sync_region_status)
-- - PostGIS RPC berbasis bbox layar (ST_Intersects + ST_MakeEnvelope) &
--   ST_SimplifyPreserveTopology untuk zoom < 11 vs geometri penuh untuk zoom >= 11
-- =============================================================================

-- 1. Penambahan kolom wilayah nasional (idempoten)
ALTER TABLE provinces
  ADD COLUMN IF NOT EXISTS region VARCHAR(40),
  ADD COLUMN IF NOT EXISTS kode_provinsi VARCHAR(4),
  ADD COLUMN IF NOT EXISTS nama_provinsi VARCHAR(120),
  ADD COLUMN IF NOT EXISTS short_name VARCHAR(40),
  ADD COLUMN IF NOT EXISTS centroid_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS centroid_lng DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS regency_count INT DEFAULT 0;

ALTER TABLE regencies
  ADD COLUMN IF NOT EXISTS region VARCHAR(40),
  ADD COLUMN IF NOT EXISTS kode_provinsi VARCHAR(4),
  ADD COLUMN IF NOT EXISTS nama_provinsi VARCHAR(120);

ALTER TABLE official_wiup_polygons
  ADD COLUMN IF NOT EXISTS region VARCHAR(40),
  ADD COLUMN IF NOT EXISTS kode_provinsi VARCHAR(4),
  ADD COLUMN IF NOT EXISTS nama_provinsi VARCHAR(120);

ALTER TABLE official_ppkh_polygons
  ADD COLUMN IF NOT EXISTS region VARCHAR(40),
  ADD COLUMN IF NOT EXISTS kode_provinsi VARCHAR(4),
  ADD COLUMN IF NOT EXISTS nama_provinsi VARCHAR(120);

ALTER TABLE mine_sites
  ADD COLUMN IF NOT EXISTS region VARCHAR(40),
  ADD COLUMN IF NOT EXISTS kode_provinsi VARCHAR(4),
  ADD COLUMN IF NOT EXISTS nama_provinsi VARCHAR(120);

ALTER TABLE observations
  ADD COLUMN IF NOT EXISTS region VARCHAR(40),
  ADD COLUMN IF NOT EXISTS kode_provinsi VARCHAR(4),
  ADD COLUMN IF NOT EXISTS nama_provinsi VARCHAR(120);

-- 2. Backfill baris eksisting (Sulawesi Tengah & Sulawesi Tenggara)
UPDATE provinces
SET kode_provinsi = COALESCE(kode_provinsi, bps_code),
    nama_provinsi = COALESCE(nama_provinsi, name),
    region = COALESCE(region, 'Sulawesi')
WHERE kode_provinsi IS NULL OR region IS NULL OR nama_provinsi IS NULL;

UPDATE regencies r
SET kode_provinsi = COALESCE(r.kode_provinsi, split_part(r.bps_code, '.', 1)),
    nama_provinsi = COALESCE(r.nama_provinsi, (SELECT p.name FROM provinces p WHERE p.id = r.province_id)),
    region = COALESCE(r.region, 'Sulawesi')
WHERE r.kode_provinsi IS NULL OR r.region IS NULL OR r.nama_provinsi IS NULL;

UPDATE official_wiup_polygons
SET kode_provinsi = COALESCE(kode_provinsi, CASE
      WHEN bps_code IS NOT NULL AND bps_code <> '' THEN split_part(bps_code, '.', 1)
      WHEN province_name ILIKE '%Sulawesi Tengah%' THEN '72'
      WHEN province_name ILIKE '%Sulawesi Tenggara%' THEN '74'
      ELSE NULL END),
    nama_provinsi = COALESCE(nama_provinsi, province_name),
    region = COALESCE(region, CASE
      WHEN province_name ILIKE '%Sulawesi%' OR province_name ILIKE '%Gorontalo%' THEN 'Sulawesi'
      ELSE region END)
WHERE kode_provinsi IS NULL OR region IS NULL OR nama_provinsi IS NULL;

UPDATE official_ppkh_polygons
SET kode_provinsi = COALESCE(kode_provinsi, CASE
      WHEN province_name ILIKE '%Sulawesi Tengah%' THEN '72'
      WHEN province_name ILIKE '%Sulawesi Tenggara%' THEN '74'
      ELSE NULL END),
    nama_provinsi = COALESCE(nama_provinsi, province_name),
    region = COALESCE(region, 'Sulawesi')
WHERE kode_provinsi IS NULL OR region IS NULL OR nama_provinsi IS NULL;

UPDATE observations
SET kode_provinsi = COALESCE(kode_provinsi, CASE
      WHEN province_name ILIKE '%Sulawesi Tengah%' THEN '72'
      WHEN province_name ILIKE '%Sulawesi Tenggara%' THEN '74'
      ELSE NULL END),
    nama_provinsi = COALESCE(nama_provinsi, province_name),
    region = COALESCE(region, 'Sulawesi')
WHERE kode_provinsi IS NULL OR region IS NULL OR nama_provinsi IS NULL;

-- 3. Tabel pelacakan sinkronisasi bertahap per pulau/provinsi (chunked sync Vercel-safe)
CREATE TABLE IF NOT EXISTS sync_region_status (
  id SERIAL PRIMARY KEY,
  region VARCHAR(40) NOT NULL,
  kode_provinsi VARCHAR(4) NOT NULL UNIQUE,
  nama_provinsi VARCHAR(120) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'syncing', 'success', 'partial', 'failed')),
  wiup_count INT NOT NULL DEFAULT 0,
  ppkh_count INT NOT NULL DEFAULT 0,
  esdm_count INT NOT NULL DEFAULT 0,
  last_synced_at TIMESTAMPTZ,
  last_error TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE sync_region_status ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sync_region_status' AND policyname = 'public_read_sync_region_status'
  ) THEN
    CREATE POLICY public_read_sync_region_status ON sync_region_status FOR SELECT USING (true);
  END IF;
END $$;

-- 4. GIST Spatial Indexes pada seluruh kolom geom + B-tree Indexes pada kode_provinsi, region, status_izin
CREATE INDEX IF NOT EXISTS idx_provinces_geom_gist ON provinces USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_regencies_geom_gist ON regencies USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_wiup_geom_gist ON official_wiup_polygons USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_ppkh_geom_gist ON official_ppkh_polygons USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_mine_sites_geom_gist ON mine_sites USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_observations_geom_gist ON observations USING GIST (geom);

CREATE INDEX IF NOT EXISTS idx_provinces_region ON provinces (region);
CREATE INDEX IF NOT EXISTS idx_provinces_kode_provinsi ON provinces (kode_provinsi);
CREATE INDEX IF NOT EXISTS idx_regencies_region ON regencies (region);
CREATE INDEX IF NOT EXISTS idx_regencies_kode_provinsi ON regencies (kode_provinsi);
CREATE INDEX IF NOT EXISTS idx_wiup_kode_provinsi ON official_wiup_polygons (kode_provinsi);
CREATE INDEX IF NOT EXISTS idx_wiup_region ON official_wiup_polygons (region);
CREATE INDEX IF NOT EXISTS idx_wiup_status_izin ON official_wiup_polygons (status_izin);
CREATE INDEX IF NOT EXISTS idx_ppkh_kode_provinsi ON official_ppkh_polygons (kode_provinsi);
CREATE INDEX IF NOT EXISTS idx_ppkh_region ON official_ppkh_polygons (region);
CREATE INDEX IF NOT EXISTS idx_mine_sites_kode_provinsi ON mine_sites (kode_provinsi);
CREATE INDEX IF NOT EXISTS idx_mine_sites_region ON mine_sites (region);
CREATE INDEX IF NOT EXISTS idx_observations_kode_provinsi ON observations (kode_provinsi);
CREATE INDEX IF NOT EXISTS idx_observations_region ON observations (region);
CREATE INDEX IF NOT EXISTS idx_sync_region_status_region ON sync_region_status (region);

-- 5. Upgrade gis_health() untuk melaporkan cakupan nasional (38 Provinsi / 514 Kab/Kota)
CREATE OR REPLACE FUNCTION public.gis_health()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_pg        TEXT;
  v_pgis      TEXT;
  v_tbls      INT;
  v_provs     INT;
  v_regs      INT;
  v_wiup      INT;
  v_ppkh      INT;
  v_obs       INT;
  v_runs      INT;
  v_synced_p  INT;
  v_last_sync TIMESTAMPTZ;
BEGIN
  SELECT version() INTO v_pg;
  SELECT PostGIS_Version() INTO v_pgis;
  SELECT COUNT(*)::int INTO v_tbls
  FROM information_schema.tables
  WHERE table_schema = 'public'
    AND table_name IN ('provinces','regencies','commodities','permits','mine_sites','observations','data_import_runs','audit_logs','official_wiup_polygons','official_ppkh_polygons','sync_region_status');
  SELECT COUNT(*)::int INTO v_provs FROM provinces;
  SELECT COUNT(*)::int INTO v_regs  FROM regencies;
  SELECT COUNT(*)::int INTO v_wiup  FROM official_wiup_polygons;
  SELECT COUNT(*)::int INTO v_ppkh  FROM official_ppkh_polygons;
  SELECT COUNT(*)::int INTO v_obs   FROM observations;
  SELECT COUNT(*)::int INTO v_runs  FROM data_import_runs;
  SELECT COUNT(*)::int INTO v_synced_p FROM sync_region_status WHERE status IN ('success', 'partial');
  SELECT MAX(finished_at) INTO v_last_sync FROM data_import_runs WHERE status IN ('success', 'partial');

  RETURN jsonb_build_object(
    'scope', 'Indonesia (38 Provinsi / 514 Kab/Kota)',
    'pgVersion', v_pg,
    'postgisVersion', v_pgis,
    'tablesCount', v_tbls,
    'provinceCount', v_provs,
    'regencyCount', v_regs,
    'wiupCount', v_wiup,
    'ppkhCount', v_ppkh,
    'observationCount', v_obs,
    'importRunCount', v_runs,
    'syncedProvincesCount', v_synced_p,
    'lastSyncAt', v_last_sync
  );
END;
$function$;

-- 6. Upgrade gis_upsert_wiup_batch untuk menyimpan region, kode_provinsi, nama_provinsi
CREATE OR REPLACE FUNCTION public.gis_upsert_wiup_batch(p_secret text, p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'internal_auth'
AS $function$
DECLARE
  v_item    JSONB;
  v_geom    geometry(MultiPolygon, 4326);
  v_cnt     INT := 0;
  v_skipped INT := 0;
BEGIN
  IF NOT internal_auth.verify_gateway_secret(p_secret) THEN
    RAISE EXCEPTION 'Unauthorized gateway request';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) LOOP
    BEGIN
      v_geom := ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON((v_item->'geometry')::text), 4326)), 3));
      IF v_geom IS NULL OR ST_IsEmpty(v_geom) THEN
        v_skipped := v_skipped + 1;
        CONTINUE;
      END IF;

      INSERT INTO official_wiup_polygons (
        external_key, source_id, source_url, object_id_src, wiup_code,
        company_name, company_type, permit_number, permit_type, issuer,
        province_name, regency_name, bps_code, location_desc,
        region, kode_provinsi, nama_provinsi,
        commodity_group, commodity_raw, commodity_std,
        official_area_ha, computed_area_ha, valid_from, valid_until,
        status_izin, status_kegiatan, status_pencabutan,
        crs, geometry_type, data_grade, verification_status,
        source_updated_at, fetched_at, last_verified_at, geom
      ) VALUES (
        v_item->>'id',
        COALESCE(v_item->>'source_id', 'big_onemap_wiup'),
        COALESCE(v_item->>'source_url', 'https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/PERIZINAN_DAN_PERTANAHAN/MapServer/4'),
        NULLIF(v_item->>'objectId', '')::int,
        NULLIF(v_item->>'wiupCode', ''),
        COALESCE(v_item->>'companyName', 'Tidak tercatat'),
        NULLIF(v_item->>'companyType', ''),
        COALESCE(v_item->>'permitNumber', 'Tidak tercatat'),
        COALESCE(v_item->>'permitType', 'IUP'),
        NULLIF(v_item->>'issuer', ''),
        COALESCE(v_item->>'province', 'Indonesia'),
        COALESCE(v_item->>'regency', 'Tidak dirinci'),
        NULLIF(v_item->>'bpsCode', ''),
        NULLIF(v_item->>'locationDesc', ''),
        NULLIF(v_item->>'region', ''),
        NULLIF(v_item->>'provinceCode', ''),
        COALESCE(NULLIF(v_item->>'province', ''), 'Indonesia'),
        COALESCE(v_item->>'groupCode', 'mineral_logam'),
        NULLIF(v_item->>'rawCommodity', ''),
        COALESCE(v_item->>'commodity', 'Tidak tercatat'),
        NULLIF(v_item->>'officialAreaHa', '')::numeric,
        NULLIF(v_item->>'computedAreaHa', '')::numeric,
        NULLIF(v_item->>'validFrom', '')::date,
        NULLIF(v_item->>'validUntil', '')::date,
        COALESCE(v_item->>'status_izin', 'tercatat_aktif_pada_snapshot_ksp_2022'),
        COALESCE(v_item->>'status_kegiatan', 'tidak_diketahui'),
        COALESCE(v_item->>'status_pencabutan', 'perlu_verifikasi_modi_esdm'),
        'EPSG:4326',
        'MultiPolygon',
        'A',
        'terverifikasi_ksp_big',
        NULLIF(v_item->>'source_updated_at', '')::timestamptz,
        COALESCE(NULLIF(v_item->>'fetched_at', '')::timestamptz, NOW()),
        NOW(),
        v_geom
      )
      ON CONFLICT (external_key) DO UPDATE SET
        company_name = EXCLUDED.company_name,
        province_name = EXCLUDED.province_name,
        regency_name = EXCLUDED.regency_name,
        region = COALESCE(EXCLUDED.region, official_wiup_polygons.region),
        kode_provinsi = COALESCE(EXCLUDED.kode_provinsi, official_wiup_polygons.kode_provinsi),
        nama_provinsi = COALESCE(EXCLUDED.nama_provinsi, official_wiup_polygons.nama_provinsi),
        official_area_ha = EXCLUDED.official_area_ha,
        computed_area_ha = EXCLUDED.computed_area_ha,
        status_izin = EXCLUDED.status_izin,
        status_kegiatan = EXCLUDED.status_kegiatan,
        fetched_at = EXCLUDED.fetched_at,
        last_verified_at = NOW(),
        geom = EXCLUDED.geom;
      v_cnt := v_cnt + 1;
    EXCEPTION WHEN OTHERS THEN
      v_skipped := v_skipped + 1;
    END;
  END LOOP;

  RETURN jsonb_build_object('persisted', true, 'upserted', v_cnt, 'skipped', v_skipped);
END;
$function$;

-- 7. Upgrade gis_upsert_ppkh_batch untuk menyimpan region, kode_provinsi, nama_provinsi
CREATE OR REPLACE FUNCTION public.gis_upsert_ppkh_batch(p_secret text, p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'internal_auth'
AS $function$
DECLARE
  v_item    JSONB;
  v_geom    geometry(MultiPolygon, 4326);
  v_cnt     INT := 0;
  v_skipped INT := 0;
BEGIN
  IF NOT internal_auth.verify_gateway_secret(p_secret) THEN
    RAISE EXCEPTION 'Unauthorized gateway request';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) LOOP
    BEGIN
      v_geom := ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON((v_item->'geometry')::text), 4326)), 3));
      IF v_geom IS NULL OR ST_IsEmpty(v_geom) THEN
        v_skipped := v_skipped + 1;
        CONTINUE;
      END IF;

      INSERT INTO official_ppkh_polygons (
        external_key, source_id, source_url, holder_name, sk_number, sk_date,
        area_ha, province_name, region, kode_provinsi, nama_provinsi,
        crs, geometry_type, data_grade, verification_status,
        source_updated_at, fetched_at, last_verified_at, geom
      ) VALUES (
        v_item->>'id',
        COALESCE(v_item->>'source_id', 'big_onemap_ppkh'),
        COALESCE(v_item->>'source_url', 'https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/KEHUTANAN/MapServer/10'),
        COALESCE(v_item->>'holderName', 'Tidak tercatat'),
        NULLIF(v_item->>'skNumber', ''),
        NULLIF(v_item->>'skDate', '')::date,
        NULLIF(v_item->>'officialAreaHa', '')::numeric,
        COALESCE(v_item->>'province', 'Indonesia'),
        NULLIF(v_item->>'region', ''),
        NULLIF(v_item->>'provinceCode', ''),
        COALESCE(NULLIF(v_item->>'province', ''), 'Indonesia'),
        'EPSG:4326',
        'MultiPolygon',
        'A',
        'terverifikasi_ksp_big',
        NULLIF(v_item->>'source_updated_at', '')::timestamptz,
        COALESCE(NULLIF(v_item->>'fetched_at', '')::timestamptz, NOW()),
        NOW(),
        v_geom
      )
      ON CONFLICT (external_key) DO UPDATE SET
        holder_name = EXCLUDED.holder_name,
        sk_number = EXCLUDED.sk_number,
        area_ha = EXCLUDED.area_ha,
        province_name = EXCLUDED.province_name,
        region = COALESCE(EXCLUDED.region, official_ppkh_polygons.region),
        kode_provinsi = COALESCE(EXCLUDED.kode_provinsi, official_ppkh_polygons.kode_provinsi),
        nama_provinsi = COALESCE(EXCLUDED.nama_provinsi, official_ppkh_polygons.nama_provinsi),
        fetched_at = EXCLUDED.fetched_at,
        last_verified_at = NOW(),
        geom = EXCLUDED.geom;
      v_cnt := v_cnt + 1;
    EXCEPTION WHEN OTHERS THEN
      v_skipped := v_skipped + 1;
    END;
  END LOOP;

  RETURN jsonb_build_object('persisted', true, 'upserted', v_cnt, 'skipped', v_skipped);
END;
$function$;

-- 8. PostGIS RPC Viewport BBox + Dynamic Simplification (ST_Intersects + ST_MakeEnvelope + ST_SimplifyPreserveTopology)
CREATE OR REPLACE FUNCTION public.gis_query_wiup_bbox(
  p_min_lng DOUBLE PRECISION DEFAULT 94.5,
  p_min_lat DOUBLE PRECISION DEFAULT -11.5,
  p_max_lng DOUBLE PRECISION DEFAULT 141.5,
  p_max_lat DOUBLE PRECISION DEFAULT 6.5,
  p_zoom INT DEFAULT 12,
  p_region TEXT DEFAULT NULL,
  p_kode_provinsi TEXT DEFAULT NULL,
  p_regency TEXT DEFAULT NULL,
  p_group TEXT DEFAULT NULL,
  p_limit INT DEFAULT 600
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_env geometry(Polygon, 4326);
  v_tol DOUBLE PRECISION;
  v_prec INT;
  v_cap INT;
  v_rows jsonb;
BEGIN
  v_env := ST_MakeEnvelope(
    GREATEST(-180, LEAST(180, COALESCE(p_min_lng, 94.5))),
    GREATEST(-90, LEAST(90, COALESCE(p_min_lat, -11.5))),
    GREATEST(-180, LEAST(180, COALESCE(p_max_lng, 141.5))),
    GREATEST(-90, LEAST(90, COALESCE(p_max_lat, 6.5))),
    4326
  );

  -- Zoom < 11: ST_SimplifyPreserveTopology untuk menghemat egress; Zoom >= 11: geometri penuh presisi tinggi
  IF COALESCE(p_zoom, 12) < 11 THEN
    v_tol := CASE
      WHEN p_zoom <= 6 THEN 0.015
      WHEN p_zoom <= 8 THEN 0.006
      ELSE 0.002
    END;
    v_prec := 4;
  ELSE
    v_tol := 0;
    v_prec := 5;
  END IF;

  v_cap := LEAST(1500, GREATEST(50, COALESCE(p_limit, 600)));

  SELECT COALESCE(jsonb_agg(obj), '[]'::jsonb) INTO v_rows
  FROM (
    SELECT jsonb_build_object(
      'id', external_key,
      'objectId', object_id_src,
      'wiupCode', wiup_code,
      'companyName', company_name,
      'companyType', company_type,
      'permitNumber', permit_number,
      'permitType', permit_type,
      'issuer', issuer,
      'region', COALESCE(region, 'Sulawesi'),
      'provinceCode', kode_provinsi,
      'province', COALESCE(nama_provinsi, province_name),
      'regency', regency_name,
      'bpsCode', bps_code,
      'locationDesc', location_desc,
      'groupCode', commodity_group,
      'rawCommodity', commodity_raw,
      'commodity', commodity_std,
      'officialAreaHa', official_area_ha,
      'computedAreaHa', computed_area_ha,
      'validFrom', to_char(valid_from, 'YYYY-MM-DD'),
      'validUntil', to_char(valid_until, 'YYYY-MM-DD'),
      'status_izin', status_izin,
      'status_kegiatan', status_kegiatan,
      'status_pencabutan', status_pencabutan,
      'source_id', source_id,
      'source_url', source_url,
      'source_updated_at', to_char(source_updated_at, 'YYYY-MM-DD'),
      'fetched_at', fetched_at,
      'last_verified_at', last_verified_at,
      'crs', crs,
      'geometry_type', geometry_type,
      'data_grade', data_grade::text,
      'verification_status', verification_status,
      'simplified', (v_tol > 0),
      'center', jsonb_build_array(
        ROUND(ST_Y(ST_PointOnSurface(geom))::numeric, 5),
        ROUND(ST_X(ST_PointOnSurface(geom))::numeric, 5)
      ),
      'geometry', ST_AsGeoJSON(
        CASE WHEN v_tol > 0 THEN ST_SimplifyPreserveTopology(geom, v_tol) ELSE geom END,
        v_prec
      )::jsonb
    ) AS obj
    FROM official_wiup_polygons
    WHERE ST_Intersects(geom, v_env)
      AND (p_region IS NULL OR p_region = '' OR p_region = 'all' OR region = p_region)
      AND (p_kode_provinsi IS NULL OR p_kode_provinsi = '' OR p_kode_provinsi = 'all' OR kode_provinsi = p_kode_provinsi OR nama_provinsi = p_kode_provinsi)
      AND (p_regency IS NULL OR p_regency = '' OR p_regency = 'all' OR regency_name = p_regency)
      AND (p_group IS NULL OR p_group = '' OR p_group = 'all' OR commodity_group = p_group)
    ORDER BY COALESCE(official_area_ha, computed_area_ha, 0) DESC
    LIMIT v_cap
  ) q;

  RETURN jsonb_build_object(
    'simplified', (v_tol > 0),
    'toleranceDeg', v_tol,
    'count', jsonb_array_length(v_rows),
    'records', v_rows
  );
END;
$function$;

-- 9. PostGIS RPC Viewport BBox untuk PPKH Resmi
CREATE OR REPLACE FUNCTION public.gis_query_ppkh_bbox(
  p_min_lng DOUBLE PRECISION DEFAULT 94.5,
  p_min_lat DOUBLE PRECISION DEFAULT -11.5,
  p_max_lng DOUBLE PRECISION DEFAULT 141.5,
  p_max_lat DOUBLE PRECISION DEFAULT 6.5,
  p_zoom INT DEFAULT 12,
  p_region TEXT DEFAULT NULL,
  p_kode_provinsi TEXT DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_env geometry(Polygon, 4326);
  v_tol DOUBLE PRECISION;
  v_rows jsonb;
BEGIN
  v_env := ST_MakeEnvelope(
    GREATEST(-180, LEAST(180, COALESCE(p_min_lng, 94.5))),
    GREATEST(-90, LEAST(90, COALESCE(p_min_lat, -11.5))),
    GREATEST(-180, LEAST(180, COALESCE(p_max_lng, 141.5))),
    GREATEST(-90, LEAST(90, COALESCE(p_max_lat, 6.5))),
    4326
  );
  v_tol := CASE WHEN COALESCE(p_zoom, 12) < 11 THEN 0.005 ELSE 0 END;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', external_key,
    'holderName', holder_name,
    'skNumber', COALESCE(sk_number, 'Tidak tercatat'),
    'skDate', to_char(sk_date, 'YYYY-MM-DD'),
    'officialAreaHa', area_ha,
    'region', COALESCE(region, 'Sulawesi'),
    'provinceCode', kode_provinsi,
    'province', COALESCE(nama_provinsi, province_name),
    'source_id', source_id,
    'source_url', source_url,
    'source_updated_at', to_char(source_updated_at, 'YYYY-MM-DD'),
    'fetched_at', fetched_at,
    'last_verified_at', last_verified_at,
    'crs', crs,
    'geometry_type', geometry_type,
    'data_grade', data_grade::text,
    'verification_status', verification_status,
    'geometry', ST_AsGeoJSON(CASE WHEN v_tol > 0 THEN ST_SimplifyPreserveTopology(geom, v_tol) ELSE geom END, CASE WHEN v_tol > 0 THEN 4 ELSE 5 END)::jsonb
  )), '[]'::jsonb) INTO v_rows
  FROM official_ppkh_polygons
  WHERE ST_Intersects(geom, v_env)
    AND (p_region IS NULL OR p_region = '' OR p_region = 'all' OR region = p_region)
    AND (p_kode_provinsi IS NULL OR p_kode_provinsi = '' OR p_kode_provinsi = 'all' OR kode_provinsi = p_kode_provinsi OR nama_provinsi = p_kode_provinsi);

  RETURN jsonb_build_object('count', jsonb_array_length(v_rows), 'records', v_rows);
END;
$function$;

-- 10. PostGIS RPC Cek Koordinat Nasional (GIST ST_Contains across all Indonesia)
CREATE OR REPLACE FUNCTION public.gis_check_coordinate(p_lat DOUBLE PRECISION, p_lng DOUBLE PRECISION)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_pt geometry(Point, 4326);
  v_wiup jsonb;
  v_ppkh jsonb;
BEGIN
  v_pt := ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326);

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', external_key,
    'companyName', company_name,
    'permitNumber', permit_number,
    'permitType', permit_type,
    'wiupCode', wiup_code,
    'issuer', issuer,
    'region', region,
    'provinceCode', kode_provinsi,
    'province', COALESCE(nama_provinsi, province_name),
    'regency', regency_name,
    'commodity', commodity_std,
    'groupCode', commodity_group,
    'officialAreaHa', official_area_ha,
    'validFrom', to_char(valid_from, 'YYYY-MM-DD'),
    'validUntil', to_char(valid_until, 'YYYY-MM-DD'),
    'status_izin', status_izin,
    'status_kegiatan', status_kegiatan,
    'status_pencabutan', status_pencabutan,
    'source_id', source_id,
    'source_url', source_url,
    'source_updated_at', to_char(source_updated_at, 'YYYY-MM-DD'),
    'data_grade', data_grade::text,
    'verification_status', verification_status
  )), '[]'::jsonb) INTO v_wiup
  FROM official_wiup_polygons
  WHERE ST_Contains(geom, v_pt);

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', external_key,
    'holderName', holder_name,
    'skNumber', COALESCE(sk_number, 'Tidak tercatat'),
    'skDate', to_char(sk_date, 'YYYY-MM-DD'),
    'officialAreaHa', area_ha,
    'province', COALESCE(nama_provinsi, province_name),
    'source_id', source_id,
    'source_url', source_url,
    'source_updated_at', to_char(source_updated_at, 'YYYY-MM-DD'),
    'data_grade', data_grade::text
  )), '[]'::jsonb) INTO v_ppkh
  FROM official_ppkh_polygons
  WHERE ST_Contains(geom, v_pt);

  RETURN jsonb_build_object('wiup', v_wiup, 'ppkh', v_ppkh);
END;
$function$;

-- 11. Ringkasan Statistik Nasional + Status Sinkronisasi Wilayah (hemat egress!)
CREATE OR REPLACE FUNCTION public.gis_national_summary()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_total INT;
  v_distinct_co INT;
  v_by_region jsonb;
  v_by_prov jsonb;
  v_by_reg jsonb;
  v_by_group jsonb;
  v_sync_status jsonb;
BEGIN
  SELECT COUNT(*)::int, COUNT(DISTINCT company_name)::int INTO v_total, v_distinct_co FROM official_wiup_polygons;

  SELECT COALESCE(jsonb_object_agg(region_key, cnt), '{}'::jsonb) INTO v_by_region
  FROM (SELECT COALESCE(region, 'Lainnya') AS region_key, COUNT(*)::int AS cnt FROM official_wiup_polygons GROUP BY 1) t;

  SELECT COALESCE(jsonb_object_agg(prov_key, cnt), '{}'::jsonb) INTO v_by_prov
  FROM (SELECT COALESCE(nama_provinsi, province_name, 'Lainnya') AS prov_key, COUNT(*)::int AS cnt FROM official_wiup_polygons GROUP BY 1) t;

  SELECT COALESCE(jsonb_object_agg(reg_key, cnt), '{}'::jsonb) INTO v_by_reg
  FROM (SELECT COALESCE(regency_name, 'Lainnya') AS reg_key, COUNT(*)::int AS cnt FROM official_wiup_polygons GROUP BY 1) t;

  SELECT COALESCE(jsonb_object_agg(grp_key, cnt), '{}'::jsonb) INTO v_by_group
  FROM (SELECT COALESCE(commodity_group, 'mineral_logam') AS grp_key, COUNT(*)::int AS cnt FROM official_wiup_polygons GROUP BY 1) t;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'region', region,
    'kode_provinsi', kode_provinsi,
    'nama_provinsi', nama_provinsi,
    'status', status,
    'wiup_count', wiup_count,
    'ppkh_count', ppkh_count,
    'esdm_count', esdm_count,
    'last_synced_at', last_synced_at,
    'last_error', last_error
  ) ORDER BY kode_provinsi), '[]'::jsonb) INTO v_sync_status
  FROM sync_region_status;

  RETURN jsonb_build_object(
    'totalPolygons', v_total,
    'distinctCompanies', v_distinct_co,
    'byRegion', v_by_region,
    'byProvince', v_by_prov,
    'byRegency', v_by_reg,
    'byGroup', v_by_group,
    'regionSyncStatus', v_sync_status
  );
END;
$function$;

-- 12. RPC untuk mencatat pelacakan chunked sync per provinsi/pulau & seed 38 Provinsi / 514 Kab/Kota
CREATE OR REPLACE FUNCTION public.gis_upsert_region_sync_status(p_secret text, p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'internal_auth'
AS $function$
DECLARE
  v_it JSONB;
  v_cnt INT := 0;
BEGIN
  IF NOT internal_auth.verify_gateway_secret(p_secret) THEN
    RAISE EXCEPTION 'Unauthorized gateway request';
  END IF;

  FOR v_it IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) LOOP
    INSERT INTO sync_region_status (
      region, kode_provinsi, nama_provinsi, status, wiup_count, ppkh_count, esdm_count, last_synced_at, last_error, updated_at
    ) VALUES (
      COALESCE(v_it->>'region', 'Lainnya'),
      v_it->>'kode_provinsi',
      COALESCE(v_it->>'nama_provinsi', 'Indonesia'),
      COALESCE(v_it->>'status', 'success'),
      COALESCE((v_it->>'wiup_count')::int, 0),
      COALESCE((v_it->>'ppkh_count')::int, 0),
      COALESCE((v_it->>'esdm_count')::int, 0),
      NOW(),
      NULLIF(v_it->>'last_error', ''),
      NOW()
    )
    ON CONFLICT (kode_provinsi) DO UPDATE SET
      region = EXCLUDED.region,
      nama_provinsi = EXCLUDED.nama_provinsi,
      status = EXCLUDED.status,
      wiup_count = EXCLUDED.wiup_count,
      ppkh_count = EXCLUDED.ppkh_count,
      esdm_count = EXCLUDED.esdm_count,
      last_synced_at = NOW(),
      last_error = EXCLUDED.last_error,
      updated_at = NOW();
    v_cnt := v_cnt + 1;
  END LOOP;

  RETURN jsonb_build_object('updated', v_cnt);
END;
$function$;

-- 13. Upgrade gis_insert_observation agar menyimpan region, kode_provinsi, nama_provinsi
CREATE OR REPLACE FUNCTION public.gis_insert_observation(p_secret text, p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'internal_auth'
AS $function$
DECLARE
  v_prov_id SMALLINT;
BEGIN
  IF NOT internal_auth.verify_gateway_secret(p_secret) THEN
    RAISE EXCEPTION 'Unauthorized gateway request';
  END IF;

  SELECT id INTO v_prov_id FROM provinces
  WHERE kode_provinsi = NULLIF(p_payload->>'provinceCode', '')
     OR name = NULLIF(p_payload->>'province', '')
  LIMIT 1;

  INSERT INTO observations (
    external_key, province_id, province_name, regency_name,
    region, kode_provinsi, nama_provinsi, title,
    observation_status, satellite_source, method_notes, confidence_level,
    geom, crs_code, quality_grade, disclaimer, created_by, source_id
  ) VALUES (
    p_payload->>'id',
    COALESCE(v_prov_id, (SELECT id FROM provinces ORDER BY id LIMIT 1)),
    COALESCE(p_payload->>'province', 'Indonesia'),
    COALESCE(p_payload->>'regency', 'Tidak dirinci'),
    NULLIF(p_payload->>'region', ''),
    NULLIF(p_payload->>'provinceCode', ''),
    COALESCE(NULLIF(p_payload->>'province', ''), 'Indonesia'),
    p_payload->>'title',
    'belum_diverifikasi',
    COALESCE(p_payload->>'satelliteSource', 'Esri Wayback / Sentinel-2'),
    COALESCE(p_payload->>'methodNotes', ''),
    COALESCE(p_payload->>'confidenceLevel', 'sedang'),
    ST_SetSRID(ST_MakePoint((p_payload->>'lng')::double precision, (p_payload->>'lat')::double precision), 4326),
    'EPSG:4326',
    'D',
    COALESCE(p_payload->>'disclaimer', 'Observasi citra satelit bukan bukti pelanggaran hukum otomatis.'),
    COALESCE(p_payload->>'createdBy', 'publik'),
    'user_satellite_observation'
  ) ON CONFLICT (external_key) DO NOTHING;

  RETURN jsonb_build_object('persisted', true);
END;
$function$;

-- 14. Hak eksekusi RPC untuk Supabase Gateway (anon/authenticated)
GRANT EXECUTE ON FUNCTION public.gis_health() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gis_query_wiup_bbox(DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, INT, TEXT, TEXT, TEXT, TEXT, INT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gis_query_ppkh_bbox(DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, INT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gis_check_coordinate(DOUBLE PRECISION, DOUBLE PRECISION) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gis_national_summary() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gis_upsert_wiup_batch(TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gis_upsert_ppkh_batch(TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gis_upsert_region_sync_status(TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gis_insert_observation(TEXT, JSONB) TO anon, authenticated;
