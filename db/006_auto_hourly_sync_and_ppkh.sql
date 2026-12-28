-- =============================================================================
-- MIGRATION 006: Sinkronisasi Otomatis 1 Jam ('auto_hourly'),
-- Persistensi Poligon PPKH ke PostGIS, & Pembaruan Statistik Konektor
-- =============================================================================

ALTER TABLE data_import_runs DROP CONSTRAINT IF EXISTS data_import_runs_trigger_type_check;
ALTER TABLE data_import_runs
  ADD CONSTRAINT data_import_runs_trigger_type_check
  CHECK (trigger_type IN ('cron', 'auto_hourly', 'manual_admin', 'upload', 'seed'));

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
  v_wiup      INT;
  v_ppkh      INT;
  v_obs       INT;
  v_runs      INT;
  v_regs      INT;
  v_last_sync TIMESTAMPTZ;
BEGIN
  SELECT version() INTO v_pg;
  SELECT PostGIS_Version() INTO v_pgis;
  SELECT COUNT(*)::int INTO v_tbls
  FROM information_schema.tables
  WHERE table_schema = 'public'
    AND table_name IN ('provinces','regencies','commodities','permits','mine_sites','observations','data_import_runs','audit_logs','official_wiup_polygons','official_ppkh_polygons');
  SELECT COUNT(*)::int INTO v_wiup FROM official_wiup_polygons;
  SELECT COUNT(*)::int INTO v_ppkh FROM official_ppkh_polygons;
  SELECT COUNT(*)::int INTO v_obs  FROM observations;
  SELECT COUNT(*)::int INTO v_runs FROM data_import_runs;
  SELECT COUNT(*)::int INTO v_regs FROM regencies;
  SELECT MAX(finished_at) INTO v_last_sync FROM data_import_runs WHERE status IN ('success', 'partial');

  RETURN jsonb_build_object(
    'pgVersion', v_pg,
    'postgisVersion', v_pgis,
    'tablesCount', v_tbls,
    'wiupCount', v_wiup,
    'ppkhCount', v_ppkh,
    'observationCount', v_obs,
    'importRunCount', v_runs,
    'regencyCount', v_regs,
    'lastSyncAt', v_last_sync
  );
END;
$function$;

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
        area_ha, province_name, crs, geometry_type, data_grade, verification_status,
        source_updated_at, fetched_at, last_verified_at, geom
      ) VALUES (
        v_item->>'id',
        COALESCE(v_item->>'source_id', 'big_onemap_ppkh'),
        COALESCE(v_item->>'source_url', 'https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/KEHUTANAN/MapServer/10'),
        COALESCE(v_item->>'holderName', 'Tidak tercatat'),
        NULLIF(v_item->>'skNumber', ''),
        NULLIF(v_item->>'skDate', '')::date,
        NULLIF(v_item->>'officialAreaHa', '')::numeric,
        COALESCE(v_item->>'province', 'Sulawesi Tengah'),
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

CREATE OR REPLACE FUNCTION public.gis_update_connector_stats(p_secret text, p_updates jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'internal_auth'
AS $function$
DECLARE
  v_u JSONB;
  v_cnt INT := 0;
BEGIN
  IF NOT internal_auth.verify_gateway_secret(p_secret) THEN
    RAISE EXCEPTION 'Unauthorized gateway request';
  END IF;

  FOR v_u IN SELECT * FROM jsonb_array_elements(COALESCE(p_updates, '[]'::jsonb)) LOOP
    UPDATE source_connectors
    SET health_status = COALESCE((v_u->>'healthStatus')::connector_health_status, health_status),
        last_fetched_at = NOW(),
        last_verified_at = NOW(),
        next_sync_at = NOW() + INTERVAL '1 hour',
        record_count = COALESCE((v_u->>'recordCount')::int, record_count),
        last_error = NULLIF(v_u->>'lastError', ''),
        updated_at = NOW()
    WHERE connector_key = v_u->>'connectorKey';
    v_cnt := v_cnt + 1;
  END LOOP;

  RETURN jsonb_build_object('updated', v_cnt);
END;
$function$;
