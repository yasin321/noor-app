-- PR #12: Full Production RLS Hardening (tasbih_logs, admin_playbook, OTA read-only catalogs, active-only khatm realtime)

CREATE TABLE IF NOT EXISTS public.tasbih_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date date NOT NULL DEFAULT current_date,
  dhikr_id text NOT NULL DEFAULT 'salawat',
  count integer NOT NULL DEFAULT 0 CHECK (count >= 0),
  rounds integer NOT NULL DEFAULT 0 CHECK (rounds >= 0),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, log_date, dhikr_id)
);

ALTER TABLE public.tasbih_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tasbih_logs_select_own" ON public.tasbih_logs;
CREATE POLICY "tasbih_logs_select_own"
  ON public.tasbih_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "tasbih_logs_insert_own" ON public.tasbih_logs;
CREATE POLICY "tasbih_logs_insert_own"
  ON public.tasbih_logs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "tasbih_logs_update_own" ON public.tasbih_logs;
CREATE POLICY "tasbih_logs_update_own"
  ON public.tasbih_logs FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "tasbih_logs_delete_own" ON public.tasbih_logs;
CREATE POLICY "tasbih_logs_delete_own"
  ON public.tasbih_logs FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Lock down internal admin_playbook completely from client roles
DO $$
BEGIN
  IF to_regclass('public.admin_playbook') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.admin_playbook ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE ALL ON TABLE public.admin_playbook FROM anon, authenticated';
  END IF;
END $$;

-- Read-only public access (active rows only) for OTA tables; zero client writes
DO $$
BEGIN
  IF to_regclass('public.media_catalog') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.media_catalog ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON TABLE public.media_catalog FROM anon, authenticated';
    EXECUTE 'DROP POLICY IF EXISTS "media_catalog_public_read" ON public.media_catalog';
    EXECUTE 'CREATE POLICY "media_catalog_public_read" ON public.media_catalog FOR SELECT TO anon, authenticated USING (is_active = true)';
  END IF;

  IF to_regclass('public.app_releases') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.app_releases ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON TABLE public.app_releases FROM anon, authenticated';
    EXECUTE 'DROP POLICY IF EXISTS "app_releases_public_read" ON public.app_releases';
    EXECUTE 'CREATE POLICY "app_releases_public_read" ON public.app_releases FOR SELECT TO anon, authenticated USING (is_active = true)';
  END IF;

  IF to_regclass('public.global_sync_meta') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.global_sync_meta ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON TABLE public.global_sync_meta FROM anon, authenticated';
    EXECUTE 'DROP POLICY IF EXISTS "global_sync_meta_public_read" ON public.global_sync_meta';
    EXECUTE 'CREATE POLICY "global_sync_meta_public_read" ON public.global_sync_meta FOR SELECT TO anon, authenticated USING (id = 1)';
  END IF;

  IF to_regclass('public.remote_wallpapers') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.remote_wallpapers ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON TABLE public.remote_wallpapers FROM anon, authenticated';
    EXECUTE 'DROP POLICY IF EXISTS "remote_wallpapers_public_read" ON public.remote_wallpapers';
    EXECUTE 'CREATE POLICY "remote_wallpapers_public_read" ON public.remote_wallpapers FOR SELECT TO anon, authenticated USING (is_active = true)';
  END IF;

  IF to_regclass('public.remote_themes') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.remote_themes ENABLE ROW LEVEL SECURITY';
    EXECUTE 'REVOKE INSERT, UPDATE, DELETE ON TABLE public.remote_themes FROM anon, authenticated';
    EXECUTE 'DROP POLICY IF EXISTS "remote_themes_public_read" ON public.remote_themes';
    EXECUTE 'CREATE POLICY "remote_themes_public_read" ON public.remote_themes FOR SELECT TO anon, authenticated USING (is_active = true)';
  END IF;
END $$;

-- Tighten Khatm realtime SELECT policies to active, non-expired circles only
DO $$
BEGIN
  IF to_regclass('public.khatms') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "khatms_select_realtime" ON public.khatms';
    EXECUTE 'CREATE POLICY "khatms_select_realtime" ON public.khatms FOR SELECT TO anon, authenticated USING (status = ''active'' AND (ends_at IS NULL OR ends_at > now()))';
  END IF;

  IF to_regclass('public.khatm_notes') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "khatm_notes_select_realtime" ON public.khatm_notes';
    EXECUTE 'CREATE POLICY "khatm_notes_select_realtime" ON public.khatm_notes FOR SELECT TO anon, authenticated USING (EXISTS (SELECT 1 FROM public.khatms k WHERE k.id = khatm_notes.khatm_id AND k.status = ''active'' AND (k.ends_at IS NULL OR k.ends_at > now())))';
  END IF;
END $$;